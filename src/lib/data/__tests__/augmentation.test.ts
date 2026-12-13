import { describe, expect, it } from "vitest";
import {
  DATA_AUGMENTATION_STRETCH_LIMIT,
  augmentEvidenceFromExistingFields,
} from "../augmentation";
import { INDIA_STATES_28, normalizeIndianState } from "../india-states";

describe("India state coverage", () => {
  it("covers all 28 Indian states", () => {
    expect(INDIA_STATES_28).toHaveLength(28);
    expect(normalizeIndianState(" tamil nadu ")).toBe("Tamil Nadu");
    expect(normalizeIndianState("Unknown")).toBeNull();
  });
});

describe("bounded evidence augmentation", () => {
  it("derives fields only from existing evidence and records the stretch limit", () => {
    const result = augmentEvidenceFromExistingFields({
      state: "Tamil Nadu",
      address: "Melapalayam, Tirunelveli",
    });

    expect(result.augmentation.stretchLimit).toBe(
      DATA_AUGMENTATION_STRETCH_LIMIT,
    );
    expect(result.data.normalizedState).toBe("Tamil Nadu");
  });
});
