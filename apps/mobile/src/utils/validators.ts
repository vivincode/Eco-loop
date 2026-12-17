import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required"),
  email: z.string().trim().email("Enter a valid email address"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Include at least one uppercase letter")
    .regex(/[0-9]/, "Include at least one number"),
  accountType: z.enum([
    "household",
    "gardener",
    "artisan",
    "ngo_school",
    "recycler",
  ]),
  neighborhoodLabel: z.string().trim().min(2, "Neighborhood or sector is required"),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

export const createListingSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z.string().trim().min(10, "Describe item condition and dimensions").max(1000),
  category: z.string().trim().min(2, "Select a category"),
  material: z.string().trim().min(2, "Material is required"),
  quantity: z.string().trim().min(1, "Quantity is required"),
  condition: z.string().trim().min(2, "Condition is required"),
  listingType: z.enum(["FREE_GIVEAWAY", "LENDING", "EXCHANGE"]),
  publicAreaLabel: z
    .string()
    .trim()
    .min(3, "Specify a safe public gate/landmark (not exact house number)"),
  pickupPreference: z.enum([
    "APARTMENT_GATE",
    "COMMON_AREA",
    "PUBLIC_LANDMARK",
  ]),
  availabilityNotes: z.string().trim().max(300).optional(),
  estimatedWeightKg: z.number().min(0.05).max(500).optional(),
  expiresInDays: z.number().int().min(1).max(30),
});

export const createRequestSchema = z.object({
  title: z.string().trim().min(4, "Request title is required").max(120),
  description: z.string().trim().min(10, "Describe what you need and why").max(1000),
  category: z.string().trim().min(2, "Category is required"),
  requiredQuantity: z.number().int().min(1).max(1000),
  neighborhoodLabel: z.string().trim().min(2, "Neighborhood label is required"),
  searchRadiusM: z.union([
    z.literal(500),
    z.literal(1000),
    z.literal(2000),
    z.literal(5000),
  ]),
  expiresInDays: z.number().int().min(1).max(60),
});

export const reportDisputeSchema = z.object({
  reason: z.string().trim().min(3, "Select or enter a reason"),
  details: z.string().trim().min(10, "Provide clear details").max(1000),
});
