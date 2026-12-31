import { relations, sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import type { CrewCategory } from "@/src/features/crew/crew-categories";
import { user } from "@/src/lib/db/auth-schema";
import { idCheck, primaryId } from "@/src/lib/db/id";

export const inventoryStock = sqliteTable(
  "inventory_stock",
  {
    productId: text("product_id").notNull(),
    size: text("size").notNull(),
    baseQuantity: integer("base_quantity").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [uniqueIndex("inventory_stock_product_size_idx").on(table.productId, table.size)],
);

export const inventoryAdjustments = sqliteTable(
  "inventory_adjustments",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    productId: text("product_id").notNull(),
    size: text("size").notNull(),
    delta: integer("delta").notNull(),
    reason: text("reason").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("inventory_adjustments_product_size_idx").on(table.productId, table.size)],
);

export const inPersonSales = sqliteTable(
  "in_person_sales",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    productId: text("product_id").notNull(),
    size: text("size").notNull(),
    quantity: integer("quantity").notNull(),
    note: text("note"),
    createdAt: text("created_at").notNull(),
  },
  (table) => [index("in_person_sales_product_size_idx").on(table.productId, table.size)],
);

export const orders = sqliteTable(
  "orders",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    stripeSessionId: text("stripe_session_id").notNull(),
    stripePaymentIntentId: text("stripe_payment_intent_id"),
    customerEmail: text("customer_email").notNull(),
    customerName: text("customer_name"),
    fulfilled: integer("fulfilled", { mode: "boolean" }).notNull().default(false),
    paidAt: text("paid_at").notNull(),
    createdAt: text("created_at").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => [
    uniqueIndex("orders_stripe_session_id_idx").on(table.stripeSessionId),
    index("orders_customer_email_idx").on(table.customerEmail),
    index("orders_fulfilled_paid_at_idx").on(table.fulfilled, table.paidAt),
  ],
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: text("product_id").notNull(),
    productName: text("product_name").notNull(),
    size: text("size").notNull(),
    quantity: integer("quantity").notNull(),
    unitAmount: integer("unit_amount").notNull(),
    currency: text("currency").notNull(),
  },
  (table) => [
    index("order_items_product_size_idx").on(table.productId, table.size),
    uniqueIndex("order_items_order_product_size_idx").on(
      table.orderId,
      table.productId,
      table.size,
    ),
  ],
);

export const ordersRelations = relations(orders, ({ many }) => ({
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
}));

export const crew = sqliteTable(
  "crew",
  {
    id: primaryId(),
    photoUpdatedAt: integer("photo_updated_at"),
    photoLockUntil: integer("photo_lock_until"),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    city: text("city"),
    country: text("country"),
    instagram: text("instagram"),
    bio: text("bio"),
    status: text("status", { enum: ["draft", "submitted"] })
      .notNull()
      .default("draft"),
    categories: text("categories", { mode: "json" }).$type<CrewCategory[]>().notNull().default([]),
    managerId: text("manager_id")
      .notNull()
      .references(() => user.id),
  },
  (table) => [
    index("crew_manager_id_idx").on(table.managerId),
    check("crew_status_check", sql`${table.status} in ('draft', 'submitted')`),
    idCheck("crew", table.id),
  ],
);

export const crewMember = sqliteTable(
  "crew_member",
  {
    id: primaryId(),
    photoUpdatedAt: integer("photo_updated_at"),
    photoLockUntil: integer("photo_lock_until"),
    crewId: text("crew_id")
      .notNull()
      .references(() => crew.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    alias: text("alias"),
    instagram: text("instagram"),
    under16: integer("under_16", { mode: "boolean" }).notNull().default(false),
  },
  (table) => [index("crew_member_crew_id_idx").on(table.crewId), idCheck("crew_member", table.id)],
);

export const pendingPhotoDeletion = sqliteTable("pending_photo_deletion", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  crewId: text("crew_id").notNull(),
  memberId: text("member_id"),
});
