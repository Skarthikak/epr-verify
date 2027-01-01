/**
 * Shared EPR evidence contract.
 *
 * This module is deliberately deterministic and does not fetch or invent
 * regulatory evidence. Adapters must supply provenance-backed observations.
 */

export const EPR_STREAMS = [
  "plastic",
  "e_waste",
  "battery",
  "tyres",
  "used_oil",
] as const;

export type EprStream = (typeof EPR_STREAMS)[number];
export type EvidenceState =
  | "verified"
  | "failed"
  | "pending"
  | "unavailable"
  | "not_applicable";
export type EvidenceAuthority =
  | "official_portal"
  | "regulator_document"
  | "authorized_partner"
  | "operator_submission"
  | "derived_signal";

export type EvidenceItem = {
  key: string;
  state: EvidenceState;
  authority: EvidenceAuthority;
  sourceName: string;
  sourceUrl?: string;
  observedAt: string;
  validUntil?: string;
  contentSha256?: string;
  reviewerId?: string;
  notes?: string;
};

export type EvidenceVerdict =
  | "VERIFIED"
  | "FLAGGED"
  | "PENDING"
  | "UNAVAILABLE";

export type EvidenceEvaluation = {
  verdict: EvidenceVerdict;
  reasonCodes: string[];
  requiredEvidence: string[];
  satisfiedEvidence: string[];
  unresolvedEvidence: string[];
};

const REQUIRED_EVIDENCE: Record<EprStream, readonly string[]> = {
  plastic: [
    "processor_registration",
    "stream_category",
    "registration_capacity",
    "consent_cto",
    "certificate_record",
    "transfer_reconciliation",
  ],
  e_waste: [
    "processor_registration",
    "authorized_activity",
    "certificate_record",
    "transfer_reconciliation",
  ],
  battery: [
    "processor_registration",
    "authorized_activity",
    "certificate_record",
  ],
  tyres: [
    "processor_registration",
    "authorized_activity",
    "certificate_record",
  ],
  used_oil: [
    "processor_registration",
    "authorized_activity",
    "certificate_record",
  ],
};

export function requiredEvidenceFor(stream: EprStream): readonly string[] {
  return REQUIRED_EVIDENCE[stream];
}

export function evaluateEvidence(
  stream: EprStream,
  evidence: readonly EvidenceItem[],
  now = new Date(),
): EvidenceEvaluation {
  const required = REQUIRED_EVIDENCE[stream];
  const byKey = new Map(evidence.map((item) => [item.key, item]));
  const satisfied: string[] = [];
  const unresolved: string[] = [];
  const reasonCodes: string[] = [];
  let failed = false;
  let unavailable = false;

  for (const key of required) {
    const item = byKey.get(key);
    if (!item || item.state === "pending") {
      unresolved.push(key);
      reasonCodes.push(`EVIDENCE_PENDING_${key.toUpperCase()}`);
      continue;
    }
    if (item.state === "unavailable") {
      unavailable = true;
      unresolved.push(key);
      reasonCodes.push(`EVIDENCE_UNAVAILABLE_${key.toUpperCase()}`);
      continue;
    }
    if (item.state === "failed") {
      failed = true;
      reasonCodes.push(`EVIDENCE_FAILED_${key.toUpperCase()}`);
      continue;
    }
    if (item.state === "not_applicable") {
      failed = true;
      reasonCodes.push(`REQUIRED_EVIDENCE_NOT_APPLICABLE_${key.toUpperCase()}`);
      continue;
    }
    if (
      item.authority === "derived_signal" ||
      item.authority === "operator_submission"
    ) {
      unresolved.push(key);
      reasonCodes.push(`AUTHORITATIVE_CORROBORATION_REQUIRED_${key.toUpperCase()}`);
      continue;
    }
    const observedAt = Date.parse(item.observedAt);
    const validUntil = item.validUntil ? Date.parse(item.validUntil) : undefined;
    if (!Number.isFinite(observedAt) || (validUntil !== undefined && !Number.isFinite(validUntil))) {
      failed = true;
      reasonCodes.push(`INVALID_EVIDENCE_TIMESTAMP_${key.toUpperCase()}`);
      continue;
    }
    if (validUntil !== undefined && validUntil < now.getTime()) {
      failed = true;
      reasonCodes.push(`EVIDENCE_EXPIRED_${key.toUpperCase()}`);
      continue;
    }
    satisfied.push(key);
  }

  const verdict: EvidenceVerdict = failed
    ? "FLAGGED"
    : unavailable
      ? "UNAVAILABLE"
      : unresolved.length > 0
        ? "PENDING"
        : "VERIFIED";

  return {
    verdict,
    reasonCodes,
    requiredEvidence: [...required],
    satisfiedEvidence: satisfied,
    unresolvedEvidence: unresolved,
  };
}

/**
 * A platform ledger is not an official portal transfer receipt.
 * This predicate intentionally requires an official reference and source.
 */
export function isOfficialTransferEvidence(input: {
  source: EvidenceAuthority;
  officialReference?: string | null;
  sourceUrl?: string | null;
}): boolean {
  return (
    input.source === "official_portal" &&
    Boolean(input.officialReference?.trim()) &&
    Boolean(input.sourceUrl?.trim())
  );
}

export type OfflineEventEnvelope = {
  eventId: string;
  tenantId: string;
  deviceId: string;
  eventType: "weighbridge.capture" | "custody.handover" | "processing.complete";
  capturedAt: string;
  receivedAt: string;
  payload: Record<string, unknown>;
  payloadSha256: string;
  keyId: string;
  signatureBase64Url: string;
};

export type DeviceVerificationKey = {
  keyId: string;
  rawPublicKeyBase64Url: string;
  enabled: boolean;
};

/** Canonical JSON for signed payloads: recursively sorted object keys. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const record = value as Record<string, unknown>;
  return `{${Object.keys(record)
    .sort()
    .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
    .join(",")}}`;
}

function decodeBase64Url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function toArrayBuffer(value: Uint8Array): ArrayBuffer {
  return value.buffer.slice(
    value.byteOffset,
    value.byteOffset + value.byteLength,
  ) as ArrayBuffer;
}

export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/**
 * Verify an offline event before persistence. The database must additionally
 * enforce UNIQUE(event_id), tenant/device authorization and transactional
 * idempotency; this function is not a replacement for those controls.
 */
export async function verifyOfflineEvent(
  event: OfflineEventEnvelope,
  key: DeviceVerificationKey,
  options: { now?: Date; maxClockSkewMs?: number } = {},
): Promise<{ valid: boolean; reasonCode?: string }> {
  const now = (options.now ?? new Date()).getTime();
  const maxClockSkewMs = options.maxClockSkewMs ?? 15 * 60 * 1000;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(event.eventId)) {
    return { valid: false, reasonCode: "INVALID_EVENT_ID" };
  }
  if (!key.enabled || key.keyId !== event.keyId) {
    return { valid: false, reasonCode: "DEVICE_KEY_NOT_AUTHORIZED" };
  }
  const captured = Date.parse(event.capturedAt);
  const received = Date.parse(event.receivedAt);
  if (!Number.isFinite(captured) || !Number.isFinite(received)) {
    return { valid: false, reasonCode: "INVALID_EVENT_TIMESTAMP" };
  }
  if (Math.abs(now - captured) > maxClockSkewMs || received > now + maxClockSkewMs) {
    return { valid: false, reasonCode: "EVENT_CLOCK_SKEW" };
  }

  const payloadDigest = await sha256Hex(canonicalJson(event.payload));
  if (payloadDigest !== event.payloadSha256.toLowerCase()) {
    return { valid: false, reasonCode: "PAYLOAD_HASH_MISMATCH" };
  }

  try {
    const publicKey = await crypto.subtle.importKey(
      "raw",
      toArrayBuffer(decodeBase64Url(key.rawPublicKeyBase64Url)),
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    const signedMessage = new TextEncoder().encode(
      canonicalJson({
        eventId: event.eventId,
        tenantId: event.tenantId,
        deviceId: event.deviceId,
        eventType: event.eventType,
        capturedAt: event.capturedAt,
        receivedAt: event.receivedAt,
        payloadSha256: event.payloadSha256,
        keyId: event.keyId,
      }),
    );
    const verified = await crypto.subtle.verify(
      { name: "Ed25519" },
      publicKey,
      toArrayBuffer(decodeBase64Url(event.signatureBase64Url)),
      toArrayBuffer(signedMessage),
    );
    return verified
      ? { valid: true }
      : { valid: false, reasonCode: "EVENT_SIGNATURE_INVALID" };
  } catch {
    return { valid: false, reasonCode: "EVENT_SIGNATURE_INVALID" };
  }
}
