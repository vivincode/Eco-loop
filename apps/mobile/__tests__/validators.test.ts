/// <reference types="jest" />

import {
  createListingSchema,
  createRequestSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  reportDisputeSchema,
} from "@/utils/validators";

describe("validators", () => {
  describe("loginSchema", () => {
    it("accepts valid email and password and trims email", () => {
      const parsed = loginSchema.safeParse({
        email: "  user@ecoloop.org  ",
        password: "Password1",
      });
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        expect(parsed.data.email).toBe("user@ecoloop.org");
      }
    });

    it("rejects invalid email and short password", () => {
      expect(
        loginSchema.safeParse({ email: "not-an-email", password: "Password1" })
          .success
      ).toBe(false);
      expect(
        loginSchema.safeParse({ email: "user@ecoloop.org", password: "short" })
          .success
      ).toBe(false);
    });
  });

  describe("registerSchema", () => {
    const validPayload = {
      fullName: "Asha Verma",
      email: "asha@ecoloop.org",
      password: "Password1",
      accountType: "household" as const,
      neighborhoodLabel: "Indiranagar Sector 2",
    };

    it("accepts all supported account types with strong password", () => {
      const accountTypes = [
        "household",
        "gardener",
        "artisan",
        "ngo_school",
        "recycler",
      ] as const;

      for (const accountType of accountTypes) {
        const res = registerSchema.safeParse({ ...validPayload, accountType });
        expect(res.success).toBe(true);
      }
    });

    it("rejects weak passwords missing uppercase, number, or length", () => {
      expect(
        registerSchema.safeParse({ ...validPayload, password: "password1" })
          .success
      ).toBe(false);
      expect(
        registerSchema.safeParse({ ...validPayload, password: "Password" })
          .success
      ).toBe(false);
      expect(
        registerSchema.safeParse({ ...validPayload, password: "Pass1" }).success
      ).toBe(false);
    });

    it("rejects invalid accountType or short name/neighborhood", () => {
      expect(
        registerSchema.safeParse({ ...validPayload, accountType: "admin" })
          .success
      ).toBe(false);
      expect(
        registerSchema.safeParse({ ...validPayload, fullName: "A" }).success
      ).toBe(false);
      expect(
        registerSchema.safeParse({ ...validPayload, neighborhoodLabel: "X" })
          .success
      ).toBe(false);
    });
  });

  describe("forgotPasswordSchema", () => {
    it("validates email format and trims whitespace", () => {
      const ok = forgotPasswordSchema.safeParse({
        email: "  reset@ecoloop.org ",
      });
      expect(ok.success).toBe(true);
      if (ok.success) {
        expect(ok.data.email).toBe("reset@ecoloop.org");
      }
      expect(
        forgotPasswordSchema.safeParse({ email: "invalid@" }).success
      ).toBe(false);
    });
  });

  describe("createListingSchema", () => {
    const validListing = {
      title: "Clean Glass Mason Jars (Set of 6)",
      description: "Six washed 500ml glass mason jars with intact metal lids.",
      category: "Glass",
      material: "Glass",
      quantity: "6 jars",
      condition: "Like New",
      listingType: "FREE_GIVEAWAY" as const,
      publicAreaLabel: "Greenwood Gate #2",
      pickupPreference: "APARTMENT_GATE" as const,
      availabilityNotes: "Evenings 5-7 PM",
      estimatedWeightKg: 1.8,
      expiresInDays: 14,
    };

    it("accepts a valid listing payload with and without optional fields", () => {
      expect(createListingSchema.safeParse(validListing).success).toBe(true);

      const withoutOptionals = { ...validListing };
      delete (withoutOptionals as Partial<typeof validListing>).availabilityNotes;
      delete (withoutOptionals as Partial<typeof validListing>).estimatedWeightKg;
      expect(createListingSchema.safeParse(withoutOptionals).success).toBe(
        true
      );
    });

    it("rejects invalid weight, expiry, title, description, or enums", () => {
      expect(
        createListingSchema.safeParse({ ...validListing, title: "Ab" }).success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({ ...validListing, description: "Too short" })
          .success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({
          ...validListing,
          estimatedWeightKg: 0.01,
        }).success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({
          ...validListing,
          estimatedWeightKg: 501,
        }).success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({ ...validListing, expiresInDays: 0 })
          .success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({ ...validListing, expiresInDays: 31 })
          .success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({ ...validListing, expiresInDays: 7.5 })
          .success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({ ...validListing, listingType: "SALE" })
          .success
      ).toBe(false);
      expect(
        createListingSchema.safeParse({
          ...validListing,
          pickupPreference: "DOORSTEP",
        }).success
      ).toBe(false);
    });
  });

  describe("createRequestSchema", () => {
    const validRequest = {
      title: "Cardboard moving boxes for school art project",
      description:
        "Need sturdy medium or large corrugated boxes for a classroom recycling craft drive.",
      category: "Cardboard & Paper",
      requiredQuantity: 10,
      neighborhoodLabel: "Koramangala 4th Block",
      searchRadiusM: 2000 as const,
      expiresInDays: 14,
    };

    it("accepts allowed search radii (500, 1000, 2000, 5000)", () => {
      for (const searchRadiusM of [500, 1000, 2000, 5000] as const) {
        expect(
          createRequestSchema.safeParse({ ...validRequest, searchRadiusM })
            .success
        ).toBe(true);
      }
    });

    it("rejects unsupported searchRadiusM, invalid quantity, and out-of-range expiry", () => {
      expect(
        createRequestSchema.safeParse({ ...validRequest, searchRadiusM: 1500 })
          .success
      ).toBe(false);
      expect(
        createRequestSchema.safeParse({ ...validRequest, requiredQuantity: 0 })
          .success
      ).toBe(false);
      expect(
        createRequestSchema.safeParse({
          ...validRequest,
          requiredQuantity: 1001,
        }).success
      ).toBe(false);
      expect(
        createRequestSchema.safeParse({ ...validRequest, expiresInDays: 61 })
          .success
      ).toBe(false);
    });
  });

  describe("reportDisputeSchema", () => {
    it("accepts valid reason and details", () => {
      const res = reportDisputeSchema.safeParse({
        reason: "No-show at scheduled pickup",
        details: "Waited at the apartment gate for 25 minutes with no response.",
      });
      expect(res.success).toBe(true);
    });

    it("rejects short reason or details exceeding bounds", () => {
      expect(
        reportDisputeSchema.safeParse({
          reason: "No",
          details: "Sufficiently detailed explanation here.",
        }).success
      ).toBe(false);
      expect(
        reportDisputeSchema.safeParse({
          reason: "Damaged item",
          details: "Too short",
        }).success
      ).toBe(false);
      expect(
        reportDisputeSchema.safeParse({
          reason: "Damaged item",
          details: "x".repeat(1001),
        }).success
      ).toBe(false);
    });
  });
});
