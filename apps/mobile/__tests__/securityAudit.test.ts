/// <reference types="jest" />
/// <reference types="node" />

import fs from "fs";
import path from "path";

const REPO_ROOT = path.resolve(__dirname, "../../..");
const MIGRATIONS_DIR = path.join(REPO_ROOT, "supabase", "migrations");
const FUNCTIONS_DIR = path.join(REPO_ROOT, "supabase", "functions");
const MOBILE_SRC_DIR = path.join(REPO_ROOT, "apps", "mobile", "src");
const MOBILE_APP_DIR = path.join(REPO_ROOT, "apps", "mobile", "app");

function readMigration(filename: string): string {
  return fs.readFileSync(path.join(MIGRATIONS_DIR, filename), "utf8");
}

function readEdgeFunction(name: string): string {
  return fs.readFileSync(path.join(FUNCTIONS_DIR, name, "index.ts"), "utf8");
}

function collectSourceFiles(dir: string): string[] {
  const results: string[] = [];
  if (!fs.existsSync(dir)) return results;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

describe("EcoLoop static security & RLS audit", () => {
  const coreTablesSql = readMigration("202612170002_core_tables.sql");
  const rlsSql = readMigration("202612170003_rls_policies.sql");
  const functionsSql = readMigration("202612170004_functions_and_triggers.sql");

  it("enables ROW LEVEL SECURITY on all 19 domain tables (plus api_rate_limits)", () => {
    const domainTables = [
      "profiles",
      "waste_categories",
      "municipal_rules",
      "scan_history",
      "listings",
      "listing_images",
      "claims",
      "pickup_transactions",
      "requests",
      "request_matches",
      "conversations",
      "messages",
      "notifications",
      "eco_transactions",
      "achievements",
      "user_achievements",
      "reward_catalog",
      "reward_redemptions",
      "reports",
    ];

    expect(domainTables).toHaveLength(19);

    for (const table of [...domainTables, "api_rate_limits"]) {
      const pattern = new RegExp(
        `ALTER\\s+TABLE\\s+public\\.${table}\\s+ENABLE\\s+ROW\\s+LEVEL\\s+SECURITY\\s*;`,
        "i"
      );
      expect(rlsSql).toMatch(pattern);
    }
  });

  it("enforces append-only idempotency on eco_transactions and denies client INSERT/UPDATE/DELETE", () => {
    const ecoTableBlockMatch = coreTablesSql.match(
      /CREATE TABLE IF NOT EXISTS public\.eco_transactions\s*\(([\s\S]*?)\);/i
    );
    expect(ecoTableBlockMatch).not.toBeNull();
    const ecoTableBlock = ecoTableBlockMatch![1];
    expect(ecoTableBlock).toMatch(
      /idempotency_key\s+text\s+NOT\s+NULL\s+UNIQUE/i
    );

    expect(rlsSql).toMatch(
      /REVOKE\s+INSERT,\s*UPDATE,\s*DELETE\s+ON\s+TABLE\s+public\.eco_transactions\s+FROM\s+authenticated,\s*anon\s*;/i
    );

    const ecoPolicies =
      rlsSql.match(
        /CREATE\s+POLICY\s+\w+\s+ON\s+public\.eco_transactions[\s\S]*?;/gi
      ) ?? [];
    expect(ecoPolicies.length).toBeGreaterThanOrEqual(1);
    for (const policy of ecoPolicies) {
      expect(policy).toMatch(/FOR\s+SELECT/i);
      expect(policy).not.toMatch(/FOR\s+(INSERT|UPDATE|DELETE|ALL)/i);
    }

    // Verify server-side duplicate-reward guard in complete_handover_atomic
    expect(functionsSql).toMatch(/ON\s+CONFLICT\s*\(\s*idempotency_key\s*\)\s+DO\s+NOTHING/i);
    expect(functionsSql).toMatch(
      /REVOKE\s+ALL\s+ON\s+FUNCTION\s+public\.complete_handover_atomic\(uuid,\s*uuid\)\s+FROM\s+PUBLIC,\s*authenticated,\s*anon\s*;/i
    );
  });

  it("audits nearby-listings Edge Function for JWT auth, nearby_listings_geo RPC usage, and coordinate stripping", () => {
    const nearbySrc = readEdgeFunction("nearby-listings");

    expect(nearbySrc).toContain('userClient.auth.getUser()');
    expect(nearbySrc).toContain('"nearby_listings_geo"');
    expect(nearbySrc).toContain("roundDistanceMeters(row.approx_distance_meters)");

    // Ensure the projected response object never includes raw coordinates or approx_location
    const projectionMatch = nearbySrc.match(
      /const listings = rows\.map\(\(row\) => \(\{([\s\S]*?)\}\)\);/
    );
    expect(projectionMatch).not.toBeNull();
    const projectedBody = projectionMatch![1];
    expect(projectedBody).not.toContain("approx_location");
    expect(projectedBody).not.toMatch(/\blatitude\s*:/);
    expect(projectedBody).not.toMatch(/\blongitude\s*:/);
  });

  it("audits classify-waste Edge Function for 503 SERVICE_UNCONFIGURED guard and deterministic RED/low-confidence safety overrides", () => {
    const classifySrc = readEdgeFunction("classify-waste");

    expect(classifySrc).toContain('Deno.env.get("AI_API_KEY")');
    expect(classifySrc).toContain('"SERVICE_UNCONFIGURED"');
    expect(classifySrc).toContain("503");

    // Deterministic overrides independent of AI output
    expect(classifySrc).toMatch(
      /if\s*\(\s*confidence\s*<\s*LOW_CONFIDENCE_THRESHOLD\s*\|\|\s*wasteCategory\s*===\s*"RED"\s*\)\s*\{\s*requiresUserConfirmation\s*=\s*true;/
    );
    expect(classifySrc).toMatch(
      /if\s*\(\s*wasteCategory\s*===\s*"RED"\s*\)\s*\{\s*reusePotential\s*=\s*"LOW";/
    );

    // Storage path ownership check
    expect(classifySrc).toContain("!imagePath.startsWith(`${user.id}/`)");
  });

  it("verifies apps/mobile/src and apps/mobile/app contain zero leaked secrets, secret env reads, or demo/mock classifier code", () => {
    const files = [
      ...collectSourceFiles(MOBILE_SRC_DIR),
      ...collectSourceFiles(MOBILE_APP_DIR),
    ];
    expect(files.length).toBeGreaterThan(20);

    const forbiddenPatterns: Array<{ name: string; regex: RegExp }> = [
      {
        name: "service-role env read or EXPO_PUBLIC exposure",
        regex:
          /(process\.env|EXPO_PUBLIC)[._A-Z0-9]*SERVICE_ROLE|SUPABASE_SERVICE_ROLE_KEY\s*[:=]/,
      },
      {
        name: "AI_API_KEY env read or EXPO_PUBLIC exposure",
        regex:
          /(process\.env|EXPO_PUBLIC)[._A-Z0-9]*AI_API_KEY|AI_API_KEY\s*[:=]/,
      },
      {
        name: "hardcoded JWT/OpenAI/Google secret tokens",
        regex: /\b(eyJ[A-Za-z0-9_-]{20,}|AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9]{20,}|sb_secret_[A-Za-z0-9_-]+)\b/,
      },
      {
        name: "mockClassifier / demoChecklist / fake seed artifacts",
        regex: /\b(mockClassifier|demoChecklist|fakeSeed|mockListingSeed|mockWasteData)\b/i,
      },
    ];

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, "utf8");
      for (const { name, regex } of forbiddenPatterns) {
        const match = content.match(regex);
        if (match) {
          throw new Error(
            `Security audit failed (${name}) in ${path.relative(REPO_ROOT, filePath)}: matched "${match[0]}"`
          );
        }
      }
    }
  });
});
