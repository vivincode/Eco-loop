/// <reference types="jest" />

import {
  canTransitionListing,
  canTransitionTransaction,
} from "@/utils/stateMachines";
import { ListingStatus, TransactionStatus } from "@/types/domain";

describe("stateMachines", () => {
  describe("canTransitionListing", () => {
    it("allows valid listing transitions", () => {
      const validPairs: Array<[ListingStatus, ListingStatus]> = [
        ["AVAILABLE", "CLAIMED"],
        ["AVAILABLE", "RESERVED"],
        ["AVAILABLE", "CANCELLED"],
        ["AVAILABLE", "EXPIRED"],
        ["CLAIMED", "AVAILABLE"],
        ["CLAIMED", "RESERVED"],
        ["CLAIMED", "COMPLETED"],
        ["CLAIMED", "CANCELLED"],
        ["RESERVED", "AVAILABLE"],
        ["RESERVED", "COMPLETED"],
        ["RESERVED", "CANCELLED"],
        ["EXPIRED", "AVAILABLE"],
      ];

      for (const [from, to] of validPairs) {
        expect(canTransitionListing(from, to)).toBe(true);
      }
    });

    it("rejects terminal-state regressions and invalid shortcuts", () => {
      const invalidPairs: Array<[ListingStatus, ListingStatus]> = [
        ["COMPLETED", "AVAILABLE"],
        ["COMPLETED", "CLAIMED"],
        ["COMPLETED", "CANCELLED"],
        ["CANCELLED", "AVAILABLE"],
        ["CANCELLED", "COMPLETED"],
        ["AVAILABLE", "COMPLETED"],
        ["EXPIRED", "COMPLETED"],
        ["COMPLETED", "COMPLETED"],
        ["CANCELLED", "CANCELLED"],
      ];

      for (const [from, to] of invalidPairs) {
        expect(canTransitionListing(from, to)).toBe(false);
      }
    });
  });

  describe("canTransitionTransaction", () => {
    it("allows valid pickup transaction state transitions", () => {
      const validPairs: Array<[TransactionStatus, TransactionStatus]> = [
        ["AVAILABLE", "CLAIMED"],
        ["AVAILABLE", "CANCELLED"],
        ["CLAIMED", "PICKUP_SCHEDULED"],
        ["CLAIMED", "HANDED_OVER"],
        ["CLAIMED", "CANCELLED"],
        ["CLAIMED", "DISPUTED"],
        ["PICKUP_SCHEDULED", "HANDED_OVER"],
        ["PICKUP_SCHEDULED", "CANCELLED"],
        ["PICKUP_SCHEDULED", "DISPUTED"],
        ["HANDED_OVER", "COMPLETED"],
        ["HANDED_OVER", "DISPUTED"],
        ["DISPUTED", "COMPLETED"],
        ["DISPUTED", "CANCELLED"],
      ];

      for (const [from, to] of validPairs) {
        expect(canTransitionTransaction(from, to)).toBe(true);
      }
    });

    it("rejects invalid transaction transitions including COMPLETED/CANCELLED reversals and unconfirmed completions", () => {
      const invalidPairs: Array<[TransactionStatus, TransactionStatus]> = [
        ["COMPLETED", "AVAILABLE"],
        ["COMPLETED", "HANDED_OVER"],
        ["COMPLETED", "CANCELLED"],
        ["COMPLETED", "DISPUTED"],
        ["CANCELLED", "COMPLETED"],
        ["CANCELLED", "CLAIMED"],
        ["CANCELLED", "AVAILABLE"],
        ["AVAILABLE", "COMPLETED"],
        ["CLAIMED", "COMPLETED"],
        ["PICKUP_SCHEDULED", "COMPLETED"],
        ["HANDED_OVER", "CANCELLED"],
      ];

      for (const [from, to] of invalidPairs) {
        expect(canTransitionTransaction(from, to)).toBe(false);
      }
    });
  });
});
