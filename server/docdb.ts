/**
 * A small Firestore-compatible document store on top of SQL (Cloudflare D1).
 *
 * It implements only the parts of the Firestore Admin API that server/storage.ts uses:
 *   db.collection(name).doc(id?).get() / set(data, { merge }) / update(data) / delete()
 *   db.collection(name).where(field, op, value).orderBy(field, dir).limit(n).get()
 *   db.batch().set/update/delete(...).commit()
 *   FieldValue.increment(n)
 *
 * Every document is a row in one table: documents(collection, id, data JSON).
 * See cloudflare/schema.sql.
 */
import crypto from "crypto";

export type SqlStatement = { sql: string; params: string[] };
/** Runs statements in order as one transaction and returns the rows of each. */
export type SqlExecutor = (statements: SqlStatement[]) => Promise<Record<string, any>[][]>;

// ---------- FieldValue ----------

class IncrementValue {
  constructor(readonly amount: number) {}
}
class DeleteValue {}

export const FieldValue = {
  increment: (n: number) => new IncrementValue(n),
  delete: () => new DeleteValue(),
  serverTimestamp: () => new Date().toISOString(),
};

// ---------- helpers ----------

/** JSON path for a top-level field, quoted so any field name is safe. */
function path(field: string) {
  return `$."${field.replace(/"/g, '""')}"`;
}

/** Values are always sent as JSON text and decoded in SQL, so numbers stay numbers. */
function param(value: unknown) {
  return JSON.stringify(value instanceof Date ? value.toISOString() : value ?? null);
}

function autoId() {
  return crypto.randomBytes(15).toString("base64url").slice(0, 20);
}

function normalize(value: any): any {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(normalize);
  if (value && typeof value === "object" && !(value instanceof IncrementValue) && !(value instanceof DeleteValue)) {
    // Firestore Timestamp-like objects
    if (typeof value.toDate === "function") return value.toDate().toISOString();
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) if (v !== undefined) out[k] = normalize(v);
    return out;
  }
  return value;
}

/** Splits a write into plain fields, increments and deletes. */
function splitWrite(data: Record<string, any>) {
  const plain: Record<string, any> = {};
  const increments: [string, number][] = [];
  const deletes: string[] = [];
  for (const [k, v] of Object.entries(data || {})) {
    if (v === undefined) continue;
    if (v instanceof IncrementValue) increments.push([k, v.amount]);
    else if (v instanceof DeleteValue) deletes.push(k);
    else plain[k] = normalize(v);
  }
  return { plain, increments, deletes };
}

/**
 * SQL expression that merges `plain` into the existing `data`, applies increments and deletes.
 * json_patch removes keys whose value is null, so nulls are re-applied with json_set.
 */
function mergeExpression(base: string, plain: Record<string, any>, increments: [string, number][], deletes: string[]) {
  const params: string[] = [];
  const nonNull: Record<string, any> = {};
  const nulls: string[] = [];
  for (const [k, v] of Object.entries(plain)) (v === null ? nulls.push(k) : (nonNull[k] = v));

  let expr = `json_patch(${base}, json(?))`;
  params.push(JSON.stringify(nonNull));
  for (const k of nulls) {
    expr = `json_set(${expr}, '${path(k)}', json('null'))`;
  }
  for (const [k, n] of increments) {
    expr = `json_set(${expr}, '${path(k)}', coalesce(json_extract(${base}, '${path(k)}'), 0) + json_extract(?, '$'))`;
    params.push(param(n));
  }
  if (deletes.length) {
    expr = `json_remove(${expr}, ${deletes.map((k) => `'${path(k)}'`).join(", ")})`;
  }
  return { expr, params };
}

// ---------- snapshots ----------

export class DocumentSnapshot {
  constructor(
    readonly ref: DocumentReference,
    private readonly raw: Record<string, any> | undefined,
  ) {}
  get id() {
    return this.ref.id;
  }
  get exists() {
    return this.raw !== undefined;
  }
  data(): any {
    return this.raw === undefined ? undefined : { ...this.raw };
  }
}

export class QuerySnapshot {
  constructor(readonly docs: DocumentSnapshot[]) {}
  get size() {
    return this.docs.length;
  }
  get empty() {
    return this.docs.length === 0;
  }
  forEach(cb: (doc: DocumentSnapshot) => void) {
    this.docs.forEach(cb);
  }
}

// ---------- references ----------

export class DocumentReference {
  constructor(
    private readonly db: DocDB,
    readonly collection: string,
    readonly id: string,
  ) {}

  async get() {
    const [rows] = await this.db.exec([
      { sql: "SELECT data FROM documents WHERE collection = ? AND id = ?", params: [this.collection, this.id] },
    ]);
    return new DocumentSnapshot(this, rows[0] ? JSON.parse(rows[0].data) : undefined);
  }

  async set(data: Record<string, any>, options?: { merge?: boolean }) {
    await this.db.exec([this.setStatement(data, options)]);
  }

  async update(data: Record<string, any>) {
    await this.db.exec([this.updateStatement(data)]);
  }

  async delete() {
    await this.db.exec([this.deleteStatement()]);
  }

  setStatement(data: Record<string, any>, options?: { merge?: boolean }): SqlStatement {
    const { plain, increments, deletes } = splitWrite(data);
    // A new document starts from the plain fields plus each increment's amount.
    const initial: Record<string, any> = { ...plain };
    for (const [k, n] of increments) initial[k] = n;

    if (!options?.merge) {
      return {
        sql:
          "INSERT INTO documents (collection, id, data) VALUES (?, ?, json(?)) " +
          "ON CONFLICT (collection, id) DO UPDATE SET data = excluded.data",
        params: [this.collection, this.id, JSON.stringify(initial)],
      };
    }

    const merge = mergeExpression("documents.data", plain, increments, deletes);
    return {
      sql:
        "INSERT INTO documents (collection, id, data) VALUES (?, ?, json(?)) " +
        `ON CONFLICT (collection, id) DO UPDATE SET data = ${merge.expr}`,
      params: [this.collection, this.id, JSON.stringify(initial), ...merge.params],
    };
  }

  updateStatement(data: Record<string, any>): SqlStatement {
    const { plain, increments, deletes } = splitWrite(data);
    const merge = mergeExpression("data", plain, increments, deletes);
    return {
      sql: `UPDATE documents SET data = ${merge.expr} WHERE collection = ? AND id = ?`,
      params: [...merge.params, this.collection, this.id],
    };
  }

  deleteStatement(): SqlStatement {
    return { sql: "DELETE FROM documents WHERE collection = ? AND id = ?", params: [this.collection, this.id] };
  }
}

type WhereOp = "==" | "!=" | ">" | ">=" | "<" | "<=";
const SQL_OPS: Record<WhereOp, string> = { "==": "=", "!=": "!=", ">": ">", ">=": ">=", "<": "<", "<=": "<=" };

export class Query {
  constructor(
    protected readonly db: DocDB,
    readonly name: string,
    protected readonly filters: [string, WhereOp, unknown][] = [],
    protected readonly orders: [string, "asc" | "desc"][] = [],
    protected readonly max?: number,
  ) {}

  where(field: string, op: WhereOp, value: unknown) {
    if (!SQL_OPS[op]) throw new Error(`Unsupported where operator: ${op}`);
    return new Query(this.db, this.name, [...this.filters, [field, op, value]], this.orders, this.max);
  }

  orderBy(field: string, direction: "asc" | "desc" = "asc") {
    return new Query(this.db, this.name, this.filters, [...this.orders, [field, direction]], this.max);
  }

  limit(n: number) {
    return new Query(this.db, this.name, this.filters, this.orders, Math.max(0, Math.floor(n)));
  }

  async get() {
    const params: string[] = [this.name];
    let sql = "SELECT id, data FROM documents WHERE collection = ?";
    for (const [field, op, value] of this.filters) {
      sql += ` AND json_extract(data, '${path(field)}') ${SQL_OPS[op]} json_extract(?, '$')`;
      params.push(param(normalize(value)));
    }
    if (this.orders.length) {
      // Like Firestore, documents missing an ordered field are left out.
      for (const [field] of this.orders) sql += ` AND json_extract(data, '${path(field)}') IS NOT NULL`;
      sql +=
        " ORDER BY " +
        this.orders.map(([field, dir]) => `json_extract(data, '${path(field)}') ${dir === "desc" ? "DESC" : "ASC"}`).join(", ");
    }
    if (this.max !== undefined) sql += ` LIMIT ${this.max}`;

    const [rows] = await this.db.exec([{ sql, params }]);
    return new QuerySnapshot(
      rows.map((r) => new DocumentSnapshot(new DocumentReference(this.db, this.name, String(r.id)), JSON.parse(r.data))),
    );
  }
}

export class CollectionReference extends Query {
  doc(id?: string) {
    return new DocumentReference(this.db, this.name, id ? String(id) : autoId());
  }

  async add(data: Record<string, any>) {
    const ref = this.doc();
    await ref.set(data);
    return ref;
  }
}

export class WriteBatch {
  private statements: SqlStatement[] = [];
  constructor(private readonly db: DocDB) {}

  set(ref: DocumentReference, data: Record<string, any>, options?: { merge?: boolean }) {
    this.statements.push(ref.setStatement(data, options));
    return this;
  }
  update(ref: DocumentReference, data: Record<string, any>) {
    this.statements.push(ref.updateStatement(data));
    return this;
  }
  delete(ref: DocumentReference) {
    this.statements.push(ref.deleteStatement());
    return this;
  }
  async commit() {
    // D1 caps statements per batch; send large batches in chunks.
    for (let i = 0; i < this.statements.length; i += 100) {
      await this.db.exec(this.statements.slice(i, i + 100));
    }
    this.statements = [];
  }
}

export class DocDB {
  constructor(readonly exec: SqlExecutor) {}
  collection(name: string) {
    return new CollectionReference(this, name);
  }
  batch() {
    return new WriteBatch(this);
  }
  settings(_: unknown) {}
}
