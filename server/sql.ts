import { readdir, readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const migrationsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../migrations");

let pool: pg.Pool | undefined;
let local: Promise<PGlite> | undefined;
let ready: Promise<void> | undefined;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  await ensureDb();
  if (databaseUrl !== "") {
    pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await pool.query(text, params)).rows as T[];
  }
  const db = await (local as Promise<PGlite>);
  return (await db.query<T>(text, params)).rows;
}

export async function sqlOne<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T | undefined> {
  const rows = await sql<T>(text, params);
  return rows[0];
}

export async function ensureDb(): Promise<void> {
  ready ??= (async () => {
    if (databaseUrl !== "") {
      console.log("[db] using Postgres DATABASE_URL");
      pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
      await applyPostgresMigrations(pool);
      return;
    }
    local ??= startLocal().catch((error: unknown) => {
      local = undefined;
      throw error;
    });
    await local;
  })().catch((error: unknown) => {
    ready = undefined;
    throw error;
  });
  await ready;
}

/** Apply SQL migrations on hosted Postgres (same tracking as scripts/migrate.mjs). */
async function applyPostgresMigrations(dbPool: pg.Pool): Promise<void> {
  const files = (await readdir(migrationsDir).catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  if (files.length === 0) {
    console.log("[db] no migrations to apply");
    return;
  }

  const client = await dbPool.connect();
  try {
    await client.query("set lock_timeout = '60s'");
    await client.query("select pg_advisory_lock(7272741)");
    await client.query(
      "create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())",
    );
    const done = new Set(
      (await client.query("select name from schema_migrations")).rows.map(
        (r: { name: string }) => r.name,
      ),
    );
    let applied = 0;
    for (const file of files.filter((f) => !done.has(f))) {
      await client.query("begin");
      try {
        await client.query(await readFile(path.join(migrationsDir, file), "utf8"));
        await client.query("insert into schema_migrations (name) values ($1)", [file]);
        await client.query("commit");
        console.log(`[db] migrate: applied ${file}`);
        applied += 1;
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
    }
    console.log(`[db] migrations ready (${files.length} files, ${applied} newly applied)`);
  } finally {
    client.release();
  }
}

async function startLocal(): Promise<PGlite> {
  const dataRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
  await mkdir(dataRoot, { recursive: true });
  const dbPath = path.join(dataRoot, "pglite");
  console.log(`[db] starting PGlite at ${dbPath}`);
  // On small Fly VMs, filesystem-backed PGlite can hang — fall back to memory.
  let db: PGlite;
  try {
    db = new PGlite(dbPath);
    await Promise.race([
      db.waitReady,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("PGlite disk init timeout")), 12_000),
      ),
    ]);
    console.log("[db] PGlite disk ready");
  } catch (err) {
    console.warn("[db] disk PGlite failed, using in-memory:", err);
    db = new PGlite();
    await db.waitReady;
    console.log("[db] PGlite memory ready");
  }

  const files = (await readdir(migrationsDir).catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), "utf8"));
  }
  console.log(`[db] migrations applied (${files.length})`);
  return db;
}
