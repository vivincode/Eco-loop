import { ListingStatus, TransactionStatus } from "@/types/domain";

const VALID_LISTING_TRANSITIONS: Record<ListingStatus, ListingStatus[]> = {
  AVAILABLE: ["CLAIMED", "RESERVED", "CANCELLED", "EXPIRED"],
  CLAIMED: ["AVAILABLE", "RESERVED", "COMPLETED", "CANCELLED"],
  RESERVED: ["AVAILABLE", "COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: ["AVAILABLE"],
};

const VALID_TRANSACTION_TRANSITIONS: Record<TransactionStatus, TransactionStatus[]> = {
  AVAILABLE: ["CLAIMED", "CANCELLED"],
  CLAIMED: ["PICKUP_SCHEDULED", "HANDED_OVER", "CANCELLED", "DISPUTED"],
  PICKUP_SCHEDULED: ["HANDED_OVER", "CANCELLED", "DISPUTED"],
  HANDED_OVER: ["COMPLETED", "DISPUTED"],
  COMPLETED: [],
  CANCELLED: [],
  DISPUTED: ["COMPLETED", "CANCELLED"],
};

export function canTransitionListing(
  from: ListingStatus,
  to: ListingStatus
): boolean {
  return VALID_LISTING_TRANSITIONS[from]?.includes(to) ?? false;
}

export function canTransitionTransaction(
  from: TransactionStatus,
  to: TransactionStatus
): boolean {
  return VALID_TRANSACTION_TRANSITIONS[from]?.includes(to) ?? false;
}
