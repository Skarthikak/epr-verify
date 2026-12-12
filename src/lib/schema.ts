import {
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
});

export const pibos = pgTable("pibos", {
  id: uuid("id").defaultRandom().primaryKey(),
  ownerId: uuid("owner_id"),
  name: text("name").notNull(),
  gstin: text("gstin").notNull(),
  annualTarget: numeric("annual_target", { precision: 14, scale: 3 }).notNull(),
  creditsHeld: numeric("credits_held", { precision: 14, scale: 3 }).notNull(),
  status: text("status").notNull(),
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
  },
  (table) => [uniqueIndex("pwp_records_pwp_id_idx").on(table.pwpId)],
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
