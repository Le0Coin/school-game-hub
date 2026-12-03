import { readdir, readFile } from "node:fs/promises";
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
      pool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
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

async function startLocal(): Promise<PGlite> {
  // Persist under ./data when a volume/disk is mounted (e.g. Fly.io /app/data).
  const dataRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
  await import("node:fs/promises").then((fs) => fs.mkdir(dataRoot, { recursive: true }));
  const db = new PGlite(path.join(dataRoot, "pglite"));
  const files = (await readdir(migrationsDir).catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  // PGlite reloads existing data from disk; still ensure schema exists on first boot.
  for (const file of files) {
    await db.exec(await readFile(path.join(migrationsDir, file), "utf8"));
  }
  return db;
}
