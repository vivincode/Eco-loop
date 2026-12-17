/// <reference types="jest" />
/// <reference types="node" />

jest.mock("react-native-url-polyfill/auto", () => ({}));

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} }, easConfig: {} },
}));

jest.mock("expo-notifications", () => ({
  AndroidImportance: { DEFAULT: 3 },
  setNotificationChannelAsync: jest.fn(async () => undefined),
  getPermissionsAsync: jest.fn(async () => ({ status: "undetermined" })),
  requestPermissionsAsync: jest.fn(async () => ({ status: "denied" })),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: "" })),
}));

jest.mock("react-native", () => ({
  Platform: { OS: "android" },
}));

describe("service contracts when Supabase is unconfigured", () => {
  const originalUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const originalKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

  beforeEach(() => {
    jest.resetModules();
    delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  });

  afterAll(() => {
    if (originalUrl !== undefined) {
      process.env.EXPO_PUBLIC_SUPABASE_URL = originalUrl;
    } else {
      delete process.env.EXPO_PUBLIC_SUPABASE_URL;
    }
    if (originalKey !== undefined) {
      process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = originalKey;
    } else {
      delete process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
    }
  });

  it("reports unconfigured state and throws ServiceUnconfiguredError on requireSupabase()", () => {
    const supabaseMod = require("@/services/supabase");
    const { ServiceUnconfiguredError } = require("@/services/errors");

    expect(supabaseMod.isSupabaseConfigured).toBe(false);
    expect(supabaseMod.getSupabaseClient()).toBeNull();

    let caught: unknown;
    try {
      supabaseMod.requireSupabase();
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ServiceUnconfiguredError);
    expect((caught as Error & { code?: string }).code).toBe(
      "SERVICE_UNCONFIGURED"
    );
    expect((caught as Error).message).toContain("EXPO_PUBLIC_SUPABASE_URL");
    expect((caught as Error).message).toContain(
      "EXPO_PUBLIC_SUPABASE_ANON_KEY"
    );
  });

  it("rejects non-HTTPS Supabase URLs as unconfigured", () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = "http://insecure.supabase.co";
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    const supabaseMod = require("@/services/supabase");
    const { ServiceUnconfiguredError } = require("@/services/errors");

    expect(supabaseMod.isSupabaseConfigured).toBe(false);
    expect(() => supabaseMod.requireSupabase()).toThrow(
      ServiceUnconfiguredError
    );
  });

  it("throws ServiceUnconfiguredError cleanly across auth, marketplace, scanner, and community services without fabricating data", async () => {
    const { ServiceUnconfiguredError } = require("@/services/errors");
    const { signInWithEmail } = require("@/services/authService");
    const { fetchNearbyListings } = require("@/services/marketplaceService");
    const { classifyWasteImage } = require("@/services/scannerService");
    const {
      fetchEcoTransactions,
      fetchImpactSummary,
    } = require("@/services/communityService");

    await expect(
      signInWithEmail("neighbor@ecoloop.org", "Password1")
    ).rejects.toThrow(ServiceUnconfiguredError);

    await expect(
      fetchNearbyListings({
        latitude: 12.9716,
        longitude: 77.5946,
        radiusMeters: 2000,
      })
    ).rejects.toThrow(ServiceUnconfiguredError);

    await expect(
      classifyWasteImage({
        imagePath: "user-1/scan.jpg",
        municipalityCode: "DEFAULT_URBAN",
      })
    ).rejects.toThrow(ServiceUnconfiguredError);

    await expect(fetchEcoTransactions()).rejects.toThrow(
      ServiceUnconfiguredError
    );

    await expect(fetchImpactSummary()).rejects.toThrow(
      ServiceUnconfiguredError
    );
  });
});
