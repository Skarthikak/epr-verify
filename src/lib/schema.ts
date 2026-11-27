import {
  date,
  index,
  numeric,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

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

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    externalId: text("external_id").notNull(),
    pwpId: uuid("pwp_id")
      .notNull()
      .references(() => pwps.id),
    piboId: uuid("pibo_id")
      .notNull()
      .references(() => pibos.id),
    quantity: numeric("quantity", { precision: 14, scale: 3 }).notNull(),
    recycledContent: numeric("recycled_content", {
      precision: 5,
      scale: 2,
    }).notNull(),
    issueDate: timestamp("issue_date", { withTimezone: true }).notNull(),
    expiryDate: timestamp("expiry_date", { withTimezone: true }).notNull(),
    status: text("status").notNull(),
  },
  (table) => [
    index("certificates_external_id_idx").on(table.externalId),
    index("certificates_pwp_issue_date_idx").on(table.pwpId, table.issueDate),
  ],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    entityId: uuid("entity_id"),
    entityTable: text("entity_table").notNull(),
    action: text("action").notNull(),
    user: text("user"),
    timestamp: timestamp("timestamp", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("audit_log_entity_idx").on(table.entityTable, table.entityId)],
);
