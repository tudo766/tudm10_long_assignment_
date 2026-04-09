import {
  getCollection,
  replaceCollection,
  type JsonCollection,
  type JsonRecord,
} from "./db-json.service.js";
import { loadSchema } from "./schema.service.js";
import type { TableDef } from "../types/table.types.js";
import { HttpError } from "../utils/http-error.js";

export type ResourceQuery = {
  _fields?: string;
  _page?: string;
  _limit?: string;
  _sort?: string;
  _order?: string;
  _expand?: string;
  _embed?: string;
  q?: string;
  [key: string]: string | undefined;
};

export type ResourceListResult = {
  data: JsonCollection;
  totalCount: number;
};

function pickFields(row: Record<string, unknown>, fields: string[]) {
  const selected: Record<string, unknown> = {};
  for (const field of fields) {
    selected[field] = row[field];
  }
  return selected;
}

function buildSchemaLookup(schemaTables: TableDef[]) {
  return new Map(schemaTables.map((table) => [table.name, table] as const));
}

function getTableOrThrow(resource: string, tables: Map<string, TableDef>) {
  const table = tables.get(resource);
  if (!table) {
    throw new HttpError(404, `Resource "${resource}" is not defined in schema.json`);
  }
  return table;
}

function toPositiveInt(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed <= 0 ? fallback : parsed;
}

function toNumberIfNumeric(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const n = Number(value);
  return Number.isNaN(n) ? value : n;
}

function applyFilter(rows: JsonCollection, query: ResourceQuery, table: TableDef): JsonCollection {
  const allowedFields = new Set(table.columns.map((c) => c.name));
  const reserved = new Set(["_fields", "_page", "_limit", "_sort", "_order", "_expand", "_embed", "q"]);

  return rows.filter((row) => {
    for (const [rawKey, rawValue] of Object.entries(query)) {
      if (!rawValue || reserved.has(rawKey)) continue;
      const matched = rawKey.match(/^(.*)_(gte|lte|ne|like)$/);
      const field = matched?.[1] ?? rawKey;
      const operator = matched?.[2] ?? "eq";

      if (!allowedFields.has(field)) continue;

      const left = row[field];
      const right = toNumberIfNumeric(rawValue);

      if (operator === "eq" && left !== right) return false;
      if (operator === "ne" && left === right) return false;
      if (operator === "gte" && !(Number(left) >= Number(right))) return false;
      if (operator === "lte" && !(Number(left) <= Number(right))) return false;
      if (operator === "like") {
        const l = String(left ?? "").toLowerCase();
        const r = String(rawValue).toLowerCase();
        if (!l.includes(r)) return false;
      }
    }
    return true;
  });
}

function applySearch(rows: JsonCollection, q: string | undefined, table: TableDef): JsonCollection {
  if (!q) return rows;
  const keyword = q.toLowerCase();
  const searchable = new Set(
    table.columns
      .filter((c) => c.type === "string" || c.type === "text")
      .map((c) => c.name),
  );
  return rows.filter((row) =>
    Object.entries(row).some(
      ([k, v]) => searchable.has(k) && String(v ?? "").toLowerCase().includes(keyword),
    ),
  );
}

function applySort(rows: JsonCollection, sortField: string | undefined, order: string | undefined, table: TableDef) {
  if (!sortField) return rows;
  const allowed = new Set(table.columns.map((c) => c.name));
  if (!allowed.has(sortField)) {
    throw new HttpError(400, `Field "${sortField}" is not defined in resource "${table.name}"`);
  }
  const direction = order?.toLowerCase() === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const va = a[sortField];
    const vb = b[sortField];
    if (va === vb) return 0;
    if (va == null) return -1 * direction;
    if (vb == null) return 1 * direction;
    return va > vb ? 1 * direction : -1 * direction;
  });
}

async function applyExpandEmbed(
  rows: JsonCollection,
  table: TableDef,
  query: ResourceQuery,
  tables: Map<string, TableDef>,
): Promise<JsonCollection> {
  let result = rows.map((r) => ({ ...r }));

  if (query._expand) {
    const requested = query._expand.split(",").map((s) => s.trim()).filter(Boolean);
    for (const parentResource of requested) {
      const relation = table.relations?.find((r) => r.references.table === parentResource);
      if (!relation) continue;
      const parentRows = await getCollection(parentResource);
      const parentById = new Map(parentRows.map((p) => [p[relation.references.column], p]));
      result = result.map((row) => ({
        ...row,
        [parentResource]: parentById.get(row[relation.column]) ?? null,
      }));
    }
  }

  if (query._embed) {
    const requested = query._embed.split(",").map((s) => s.trim()).filter(Boolean);
    for (const childResource of requested) {
      const childTable = tables.get(childResource);
      if (!childTable) continue;
      const backRef = childTable.relations?.find((r) => r.references.table === table.name);
      if (!backRef) continue;
      const childRows = await getCollection(childResource);
      result = result.map((row) => ({
        ...row,
        [childResource]: childRows.filter((child) => child[backRef.column] === row[backRef.references.column]),
      }));
    }
  }

  return result;
}

function parseId(id: string): number {
  const parsed = Number.parseInt(id, 10);
  if (Number.isNaN(parsed)) {
    throw new HttpError(400, "Invalid id");
  }
  return parsed;
}

function validatePayload(table: TableDef, payload: JsonRecord, mode: "create" | "put" | "patch") {
  const columnMap = new Map(table.columns.map((c) => [c.name, c]));
  const writableColumns = table.columns.filter((c) => !c.primary && !c.autoIncrement);
  const writableSet = new Set(writableColumns.map((c) => c.name));

  for (const key of Object.keys(payload)) {
    if (!writableSet.has(key)) {
      throw new HttpError(400, `Field "${key}" is not writable`);
    }
  }

  if (mode === "put") {
    const required = writableColumns.filter((c) => c.nullable !== true && c.default === undefined);
    const missed = required.find((c) => payload[c.name] === undefined);
    if (missed) {
      throw new HttpError(400, `Field "${missed.name}" is required for PUT`);
    }
  }

  if (mode !== "patch") {
    const required = writableColumns.filter((c) => c.nullable !== true && c.default === undefined);
    const missed = required.find((c) => payload[c.name] === undefined);
    if (missed) {
      throw new HttpError(400, `Field "${missed.name}" is required`);
    }
  }

  for (const [key, value] of Object.entries(payload)) {
    const col = columnMap.get(key);
    if (!col || value == null) continue;
    if (col.type === "integer" && typeof value !== "number") throw new HttpError(400, `Field "${key}" must be number`);
    if ((col.type === "string" || col.type === "text") && typeof value !== "string") throw new HttpError(400, `Field "${key}" must be string`);
    if (col.type === "boolean" && typeof value !== "boolean") throw new HttpError(400, `Field "${key}" must be boolean`);
  }
}

export async function getResourceList(
  resource: string,
  query: ResourceQuery = {},
): Promise<ResourceListResult> {
  const schema = await loadSchema();
  const tables = buildSchemaLookup(schema.tables);
  const table = getTableOrThrow(resource, tables);

  const allowedFields = new Set(table.columns.map((column) => column.name));
  const rows = await getCollection(resource);

  let data: JsonCollection = rows;
  data = applyFilter(data, query, table);
  data = applySearch(data, query.q, table);
  data = applySort(data, query._sort, query._order, table);
  const totalCount = data.length;

  if (query._fields) {
    const requestedFields = query._fields
      .split(",")
      .map((field) => field.trim())
      .filter(Boolean);

    const invalidField = requestedFields.find((field) => !allowedFields.has(field));
    if (invalidField) {
      throw new HttpError(400, `Field "${invalidField}" is not defined in resource "${resource}"`);
    }

    if (requestedFields.length > 0) {
      data = data.map((row) => pickFields(row, requestedFields));
    }
  }

  const page = toPositiveInt(query._page, 1);
  const limit = toPositiveInt(query._limit, data.length || 1);
  const startIndex = (page - 1) * limit;
  const endIndex = startIndex + limit;
  data = data.slice(startIndex, endIndex);
  data = await applyExpandEmbed(data, table, query, tables);

  return { data, totalCount };
}

export async function getResourceById(resource: string, id: string): Promise<JsonRecord> {
  const parsedId = parseId(id);
  const schema = await loadSchema();
  const tables = buildSchemaLookup(schema.tables);
  getTableOrThrow(resource, tables);
  const rows = await getCollection(resource);
  const row = rows.find((item) => Number(item.id) === parsedId);
  if (!row) throw new HttpError(404, "Record not found");
  return row;
}

export async function createResource(resource: string, payload: JsonRecord): Promise<JsonRecord> {
  const schema = await loadSchema();
  const tables = buildSchemaLookup(schema.tables);
  const table = getTableOrThrow(resource, tables);
  validatePayload(table, payload, "create");

  const rows = await getCollection(resource);
  const now = new Date().toISOString();
  const nextId = rows.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
  const record: JsonRecord = { id: nextId, ...payload, updated_at: now };
  if (!("created_at" in record)) record.created_at = now;
  await replaceCollection(resource, [...rows, record]);
  return record;
}

export async function replaceResource(resource: string, id: string, payload: JsonRecord): Promise<JsonRecord> {
  const parsedId = parseId(id);
  const schema = await loadSchema();
  const tables = buildSchemaLookup(schema.tables);
  const table = getTableOrThrow(resource, tables);
  validatePayload(table, payload, "put");

  const rows = await getCollection(resource);
  const idx = rows.findIndex((item) => Number(item.id) === parsedId);
  if (idx < 0) throw new HttpError(404, "Record not found");
  const current = rows[idx];
  if (!current) throw new HttpError(404, "Record not found");
  const now = new Date().toISOString();
  const replaced: JsonRecord = {
    id: parsedId,
    created_at: current.created_at ?? now,
    ...payload,
    updated_at: now,
  };
  const next = [...rows];
  next[idx] = replaced;
  await replaceCollection(resource, next);
  return replaced;
}

export async function patchResource(resource: string, id: string, payload: JsonRecord): Promise<JsonRecord> {
  const parsedId = parseId(id);
  const schema = await loadSchema();
  const tables = buildSchemaLookup(schema.tables);
  const table = getTableOrThrow(resource, tables);
  validatePayload(table, payload, "patch");

  const rows = await getCollection(resource);
  const idx = rows.findIndex((item) => Number(item.id) === parsedId);
  if (idx < 0) throw new HttpError(404, "Record not found");
  const nextRow: JsonRecord = { ...rows[idx], ...payload, updated_at: new Date().toISOString() };
  const next = [...rows];
  next[idx] = nextRow;
  await replaceCollection(resource, next);
  return nextRow;
}

export async function deleteResource(resource: string, id: string): Promise<void> {
  const parsedId = parseId(id);
  const schema = await loadSchema();
  const tables = buildSchemaLookup(schema.tables);
  getTableOrThrow(resource, tables);

  const rows = await getCollection(resource);
  const next = rows.filter((item) => Number(item.id) !== parsedId);
  if (next.length === rows.length) throw new HttpError(404, "Record not found");
  await replaceCollection(resource, next);
}
