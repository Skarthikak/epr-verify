export const DATA_AUGMENTATION_STRETCH_LIMIT = 0.30;

export type AugmentedEvidence<T extends Record<string, unknown>> = {
  data: T & Record<string, unknown>;
  augmentation: {
    stretchLimit: number;
    addedFields: string[];
  };
};

export function augmentEvidenceFromExistingFields<
  T extends Record<string, unknown>,
>(data: T): AugmentedEvidence<T> {
  const addedFields: string[] = [];
  const augmented: Record<string, unknown> = { ...data };

  if (typeof augmented.state === "string" && !augmented.normalizedState) {
    augmented.normalizedState = augmented.state
      .trim()
      .replace(/\s+/g, " ");
    addedFields.push("normalizedState");
  }

  if (
    typeof augmented.address === "string" &&
    augmented.address.trim() &&
    !augmented.addressHash
  ) {
    let hash = 2166136261;
    for (let index = 0; index < augmented.address.length; index += 1) {
      hash ^= augmented.address.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    augmented.addressHash = (hash >>> 0).toString(16).padStart(8, "0");
    addedFields.push("addressHash");
  }

  if (addedFields.length > 0) {
    const allowedFields = Math.max(
      1,
      Math.floor(addedFields.length * DATA_AUGMENTATION_STRETCH_LIMIT),
    );
    for (const field of addedFields.slice(allowedFields)) {
      delete augmented[field];
    }
  }

  return {
    data: augmented as T & Record<string, unknown>,
    augmentation: {
      stretchLimit: DATA_AUGMENTATION_STRETCH_LIMIT,
      addedFields: addedFields.filter((field) => field in augmented),
    },
  };
}
