import fs from "node:fs/promises";
import path from "node:path";
import {
  INITIAL_IN_NEED_REQUESTS,
  INITIAL_KARMA_TRANSACTIONS,
  INITIAL_LISTINGS,
  INITIAL_REWARDS,
  INITIAL_USER,
} from "@/data/mockData";
import {
  InNeedRequest,
  KarmaTransaction,
  MarketplaceListing,
  RewardPerk,
  ScanResult,
  UserProfile,
} from "@/types/ecoloop";

export interface StoredUser extends UserProfile {
  passwordHash?: string;
}

export interface ServerDatabase {
  users: StoredUser[];
  sessions: Record<string, string>;
  scans: ScanResult[];
  activeScanId: string | null;
  draftListingFromScanId: string | null;
  demoModeBannerOpen: boolean;
  listings: MarketplaceListing[];
  inNeedRequests: InNeedRequest[];
  karmaTransactions: KarmaTransaction[];
  rewards: RewardPerk[];
}

const DATA_DIR = path.join(process.cwd(), ".ecoloop-data");
const DB_PATH = path.join(DATA_DIR, "db.json");

let writeQueue: Promise<unknown> = Promise.resolve();

export function createSeedDatabase(): ServerDatabase {
  return {
    users: [{ ...INITIAL_USER }],
    sessions: {},
    scans: [],
    activeScanId: null,
    draftListingFromScanId: null,
    demoModeBannerOpen: true,
    listings: INITIAL_LISTINGS.map((l) => ({ ...l })),
    inNeedRequests: INITIAL_IN_NEED_REQUESTS.map((r) => ({
      ...r,
      pledgedListingIds: [...r.pledgedListingIds],
      keywords: [...r.keywords],
    })),
    karmaTransactions: INITIAL_KARMA_TRANSACTIONS.map((t) => ({ ...t })),
    rewards: INITIAL_REWARDS.map((r) => ({ ...r })),
  };
}

async function ensureDbFile(): Promise<ServerDatabase> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(DB_PATH, "utf-8");
    const parsed = JSON.parse(raw) as ServerDatabase;
    if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.listings)) {
      return parsed;
    }
  } catch {
    // Initialize fresh DB if missing or unreadable.
  }
  const seed = createSeedDatabase();
  await writeDbAtomic(seed);
  return seed;
}

async function writeDbAtomic(db: ServerDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpPath = `${DB_PATH}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), "utf-8");
  await fs.rename(tmpPath, DB_PATH);
}

export async function readDb(): Promise<ServerDatabase> {
  return writeQueue.then(() => ensureDbFile());
}

export async function mutateDb<
  R extends { db: ServerDatabase; result: unknown }
>(mutator: (db: ServerDatabase) => R | Promise<R>): Promise<R["result"]> {
  const task = writeQueue.then(async () => {
    const current = await ensureDbFile();
    const { db: next, result } = await mutator(current);
    await writeDbAtomic(next);
    return result;
  });

  // Keep queue healthy even if one mutation rejects.
  writeQueue = task.then(
    () => undefined,
    () => undefined
  );

  return task;
}

export async function resetServerDb(): Promise<ServerDatabase> {
  return mutateDb(() => {
    const seed = createSeedDatabase();
    return { db: seed, result: seed };
  });
}

export function sanitizeUser(user: StoredUser): UserProfile {
  const { passwordHash: _ignored, ...safe } = user;
  return safe;
}
