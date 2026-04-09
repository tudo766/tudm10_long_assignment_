import { z } from "zod";

export const columnSchema = z.object({
  name: z.string().min(1, "Column name is required"),
  type: z.enum(["integer", "string", "text", "boolean", "timestamp"]),
  primary: z.boolean().optional(),
  autoIncrement: z.boolean().optional(),
  unique: z.boolean().optional(),
  nullable: z.boolean().optional(),
  default: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
});

export const relationSchema = z.object({
  column: z.string().min(1, "Relation column is required"),
  references: z.object({
    table: z.string().min(1, "Reference table is required"),
    column: z.string().min(1, "Reference column is required"),
  }),
  onDelete: z.string().optional(),
});

export const tableSchema = z.object({
  name: z.string().min(1, "Table name is required"),
  columns: z.array(columnSchema).min(1, "Table must have at least one column"),
  relations: z.array(relationSchema).optional(),
});

export const appSchema = z.object({
  tables: z.array(tableSchema).min(1, "At least one table is required"),
});
