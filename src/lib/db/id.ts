import { sql } from "drizzle-orm";
import { check, text } from "drizzle-orm/sqlite-core";
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { customAlphabet } from "nanoid";
import { z } from "zod";

const nanoid = customAlphabet("0123456789abcdefghijklmnopqrstuvwxyz", 16);
export const idInput = z.string().regex(/^[a-z0-9]{16}$/);

export function createId() {
  return nanoid();
}

export function primaryId() {
  return text("id").primaryKey().$defaultFn(createId);
}

export function idCheck(tableName: string, id: AnySQLiteColumn) {
  return check(`${tableName}_id_check`, sql`length(${id}) = 16 and ${id} not glob '*[^a-z0-9]*'`);
}
