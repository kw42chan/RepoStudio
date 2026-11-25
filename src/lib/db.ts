import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const globalDb = globalThis as typeof globalThis & {
  __repostudioPgPools?: Map<string, pg.Pool>;
  __repostudioPglite?: Map<string, Promise<PGlite>>;
  __repostudioPgliteTxQueue?: Promise<unknown>;
};

function pgPools(): Map<string, pg.Pool> {
  globalDb.__repostudioPgPools ??= new Map<string, pg.Pool>();
  return globalDb.__repostudioPgPools;
}

function localDbs(): Map<string, Promise<PGlite>> {
  globalDb.__repostudioPglite ??= new Map<string, Promise<PGlite>>();
  return globalDb.__repostudioPglite;
}

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (databaseUrl !== "") {
    const pools = pgPools();
    let pool = pools.get(databaseUrl);
    if (!pool) {
      pool = new pg.Pool({ connectionString: databaseUrl, max: 5 });
      pools.set(databaseUrl, pool);
    }
    return (await pool.query(text, params)).rows as T[];
  }
  const key = localFileDir();
  const dbs = localDbs();
  let local = dbs.get(key);
  if (!local) {
    local = startLocal(key).catch((error: unknown) => {
      dbs.delete(key);
      throw error;
    });
    dbs.set(key, local);
  }
  return (await (await local).query<T>(text, params)).rows;
}

export async function withTransaction<T>(
  fn: (
    query: <R = Record<string, unknown>>(
      text: string,
      params?: unknown[]
    ) => Promise<R[]>
  ) => Promise<T>
): Promise<T> {
  const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (databaseUrl !== "") {
    const pools = pgPools();
    let pool = pools.get(databaseUrl);
    if (!pool) {
      pool = new pg.Pool({ connectionString: databaseUrl, max: 5 });
      pools.set(databaseUrl, pool);
    }
    const client = await pool.connect();
    try {
      await client.query("begin");
      const result = await fn(async <R = Record<string, unknown>>(
        text: string,
        params: unknown[] = []
      ) => (await client.query(text, params)).rows as R[]);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }
  }

  const key = localFileDir();
  const dbs = localDbs();
  let local = dbs.get(key);
  if (!local) {
    local = startLocal(key).catch((error: unknown) => {
      dbs.delete(key);
      throw error;
    });
    dbs.set(key, local);
  }
  const db = await local;
  const previous = globalDb.__repostudioPgliteTxQueue ?? Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalDb.__repostudioPgliteTxQueue = previous.then(() => gate, () => gate);
  await previous;
  try {
    await db.query("begin");
    const result = await fn(async <R = Record<string, unknown>>(
      text: string,
      params: unknown[] = []
    ) => (await db.query<R>(text, params)).rows);
    await db.query("commit");
    return result;
  } catch (error) {
    await db.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    release();
  }
}

function localFileDir(): string {
  const custom = process.env.REPOSTUDIO_DATA_DIR?.trim();
  return custom
    ? path.join(custom, "pglite")
    : path.join(process.cwd(), ".data", "pglite");
}

async function canWriteDirectory(dir: string): Promise<boolean> {
  const probe = path.join(dir, ".write-probe");
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(probe, "ok");
    await rm(probe, { force: true });
    return true;
  } catch {
    return false;
  }
}

async function startLocal(fileDir: string): Promise<PGlite> {
  if (await canWriteDirectory(fileDir)) {
    try {
      return await openLocal(fileDir);
    } catch (error) {
      console.error("Local database file could not be opened:", error);
    }
  }
  return openLocal();
}

async function openLocal(dataDir?: string): Promise<PGlite> {
  const db = dataDir ? new PGlite(dataDir) : new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  await db.query("select 1");
  return db;
}
