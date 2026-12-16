import {
  boolean,
  bigserial,
  date,
  index,
  numeric,
  pgEnum,
  pgTable,
  text,
  uniqueIndex,
  integer,
  jsonb,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const profileRole = pgEnum("profile_role", [
  "pibo",
  "pwp",
  "spcb",
  "cpcb",
  "ngt",
]);

export const certificateStatus = pgEnum("certificate_status", [
  "active",
  "expired",
  "revoked",
]);

export const verificationVerdict = pgEnum("verification_verdict", [
  "verified",
  "flagged",
  "unavailable",
]);

export const networkAnomalySeverity = pgEnum("network_anomaly_severity", [
  "low",
  "medium",
  "high",
]);

export const profiles = pgTable("profiles", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  role: profileRole("role").notNull(),
  companyName: text("company_name"),
  gstin: text("gstin"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const pwps = pgTable("pwps", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: uuid("owner_id"),
  name: text("name").notNull(),
  gstin: text("gstin").notNull(),
  registeredCapacity: numeric("registered_capacity", {
    precision: 14,
    scale: 3,
  }).notNull(),
  status: text("status").notNull(),
  ctoExpiry: date("cto_expiry"),
  address: text("address"),
  registeredAt: timestamp("registered_at", { withTimezone: true }),
});

export const pibos = pgTable("pibos", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: uuid("owner_id"),
  name: text("name").notNull(),
  gstin: text("gstin").notNull(),
  annualTarget: numeric("annual_target", { precision: 14, scale: 3 }).notNull(),
  creditsHeld: numeric("credits_held", { precision: 14, scale: 3 }).notNull(),
  status: text("status").notNull(),
  annualPlasticUsageKg: numeric("annual_plastic_usage_kg", {
    precision: 14,
    scale: 3,
  }),
});

export const ctos = pgTable(
  "ctos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pwpId: uuid("pwp_id")
      .notNull()
      .references(() => pwps.id),
    number: text("number").notNull(),
    issueDate: date("issue_date").notNull(),
    expiryDate: date("expiry_date").notNull(),
    status: text("status").notNull(),
    totalIntakeKg: numeric("total_intake_kg", { precision: 14, scale: 3 }),
    sourceState: text("source_state"),
    issuingBody: text("issuing_body"),
  },
  (table) => [index("ctos_pwp_id_idx").on(table.pwpId)],
);

export const pwpRecords = pgTable(
  "pwp_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    pwpId: uuid("pwp_id")
      .notNull()
      .references(() => pwps.id),
    registeredCapacityKg: numeric("registered_capacity_kg", {
      precision: 14,
      scale: 3,
    }).notNull(),
    state: text("state").notNull(),
    spcbCertNo: text("spcb_cert_no"),
    validUntil: date("valid_until"),
    inspectionDate: date("inspection_date"),
  },
  (table) => [uniqueIndex("pwp_records_pwp_id_idx").on(table.pwpId)],
);

export const realPwpRecords = pgTable(
  "real_pwp_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    unitName: text("unit_name").notNull(),
    address: text("address"),
    stateCode: text("state_code").notNull(),
    registrationType: text("registration_type"),
    sourceUrl: text("source_url").notNull(),
    sourceName: text("source_name").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    factCheckStatus: text("fact_check_status").notNull().default("pending"),
    factCheckNotes: text("fact_check_notes"),
    ctoName: text("cto_name"),
    ctoExpiry: date("cto_expiry"),
    gstin: text("gstin"),
    registeredCapacityMt: numeric("registered_capacity_mt"),
    issuedLast12MonthsMt: numeric("issued_last_12_months_mt"),
    validFrom: date("valid_from"),
    validUntil: date("valid_until"),
    eprCategory: text("epr_category"),
    lastEnrichedAt: timestamp("last_enriched_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("real_pwp_records_sample_idx").on(
      table.factCheckStatus,
      table.stateCode,
      table.fetchedAt,
    ),
    index("real_pwp_records_last_enriched_idx").on(table.lastEnrichedAt),
  ],
);

export const realSourceSummaries = pgTable(
  "real_source_summaries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    category: text("category").notNull(),
    totalReceived: integer("total_received").notNull(),
    totalDisposed: integer("total_disposed").notNull(),
    compliancePct: numeric("compliance_pct", {
      precision: 6,
      scale: 2,
    }).notNull(),
    sourceUrl: text("source_url").notNull(),
    sourceName: text("source_name").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("real_source_summaries_fetched_idx").on(
      table.sourceName,
      table.fetchedAt,
    ),
  ],
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    certId: text("cert_id").notNull().unique(),
    pwpId: uuid("pwp_id")
      .notNull()
      .references(() => pwps.id),
    piboId: uuid("pibo_id")
      .notNull()
      .references(() => pibos.id),
    status: certificateStatus("status").notNull(),
    issueDate: timestamp("issue_date", { withTimezone: true }).notNull(),
    expiryDate: timestamp("expiry_date", { withTimezone: true }).notNull(),
    quantityKg: numeric("quantity_kg", {
      precision: 14,
      scale: 3,
    }).notNull(),
    category: text("category").notNull(),
    recycledContent: numeric("recycled_content", {
      precision: 5,
      scale: 2,
    }).notNull(),
    invoiceIrn: text("invoice_irn"),
    certificateAddress: text("certificate_address"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("certificates_pwp_issue_date_idx").on(table.pwpId, table.issueDate),
  ],
);

export const verificationRuns = pgTable(
  "verification_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    certId: text("cert_id").notNull(),
    initiatedBy: uuid("initiated_by").references(() => profiles.id),
    checkResults: jsonb("check_results").$type<Record<string, unknown>>().notNull(),
    verdict: verificationVerdict("verdict").notNull(),
    timestamp: timestamp("timestamp", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("verification_runs_cert_id_idx").on(table.certId)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorId: uuid("actor_id").references(() => profiles.id),
    action: text("action").notNull(),
    targetTable: text("target_table").notNull(),
    targetId: text("target_id").notNull(),
    oldValues: jsonb("old_values"),
    newValues: jsonb("new_values"),
    prevHash: text("prev_hash"),
    currentHash: text("current_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("audit_log_target_idx").on(table.targetTable, table.targetId),
    uniqueIndex("audit_log_current_hash_idx").on(table.currentHash),
  ],
);

export const apiRateLimits = pgTable("api_rate_limits", {
  key: varchar("key", { length: 64 }).primaryKey(),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true })
    .notNull(),
  count: integer("count").notNull().default(1),
});

export const gstnIrnCache = pgTable("gstn_irn_cache", {
  irn: text("irn").primaryKey(),
  sellerGstin: text("seller_gstin").notNull(),
  buyerGstin: text("buyer_gstin").notNull(),
  valid: boolean("valid").notNull(),
  verifiedAt: timestamp("verified_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const networkAnomalies = pgTable("network_anomalies", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  communityId: text("community_id").notNull(),
  pwpIds: jsonb("pwp_ids").$type<string[]>().notNull(),
  piboIds: jsonb("pibo_ids").$type<string[]>().notNull(),
  totalCertsKg: numeric("total_certs_kg", { precision: 16, scale: 3 }).notNull(),
  totalCapacityKg: numeric("total_capacity_kg", {
    precision: 16,
    scale: 3,
  }).notNull(),
  ratio: numeric("ratio", { precision: 10, scale: 4 }).notNull(),
  detectedAt: timestamp("detected_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  severity: networkAnomalySeverity("severity").notNull(),
});

export const anomalyScores = pgTable(
  "anomaly_scores",
  {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    pwpId: uuid("pwp_id")
      .notNull()
      .references(() => pwps.id, { onDelete: "cascade" }),
    score: numeric("score", { precision: 8, scale: 6 }).notNull(),
    features: jsonb("features").$type<Record<string, number>>().notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("anomaly_scores_pwp_computed_idx").on(table.pwpId, table.computedAt)],
);

export const transferRecords = pgTable("transfer_records", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  certId: text("cert_id").notNull(),
  fromPibo: uuid("from_pibo").references(() => pibos.id, { onDelete: "set null" }),
  toPibo: uuid("to_pibo").references(() => pibos.id, { onDelete: "set null" }),
  quantityKg: numeric("quantity_kg", { precision: 14, scale: 3 }).notNull(),
  transferredAt: timestamp("transferred_at", { withTimezone: true }).notNull(),
  source: text("source").notNull(),
});
