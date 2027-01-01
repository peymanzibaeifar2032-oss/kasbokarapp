import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
const __dirname = dirname(fileURLToPath(import.meta.url));
function normalizeRow(row) {
    const out = {};
    for (const [k, v] of Object.entries(row)) {
        if (typeof v === "bigint")
            out[k] = Number(v);
        else if (v instanceof Date)
            out[k] = v.toISOString();
        else
            out[k] = v;
    }
    return out;
}
export async function createDb(databaseUrl, pglitePath) {
    const url = databaseUrl?.trim();
    if (url) {
        pg.types.setTypeParser(20, Number); // int8 -> number
        pg.types.setTypeParser(1082, (v) => v); // date -> YYYY-MM-DD
        const pool = new pg.Pool({ connectionString: url, max: 10 });
        const wrapRunner = (runner, isPool) => ({
            backend: "postgres",
            async query(text, params = []) {
                const res = await runner.query(text, params);
                return { rows: res.rows.map((r) => normalizeRow(r)), rowCount: res.rowCount ?? res.rows.length };
            },
            async exec(sql) {
                await runner.query(sql);
            },
            async transaction(fn) {
                if (isPool) {
                    const client = await runner.connect();
                    try {
                        await client.query("BEGIN");
                        const result = await fn(wrapRunner(client, false));
                        await client.query("COMMIT");
                        return result;
                    }
                    catch (err) {
                        await client.query("ROLLBACK");
                        throw err;
                    }
                    finally {
                        client.release();
                    }
                }
                return fn(wrapRunner(runner, false));
            },
            async close() {
                if (isPool)
                    await runner.end();
            },
        });
        return wrapRunner(pool, true);
    }
    const { PGlite } = await import("@electric-sql/pglite");
    const pglite = pglitePath ? new PGlite(pglitePath) : new PGlite();
    await pglite.waitReady;
    const client = {
        backend: "pglite",
        async query(text, params = []) {
            const res = await pglite.query(text, params);
            return {
                rows: res.rows.map((r) => normalizeRow(r)),
                rowCount: res.affectedRows ?? res.rows.length,
            };
        },
        async exec(sql) {
            await pglite.exec(sql);
        },
        async transaction(fn) {
            return pglite.transaction(async (pgTx) => {
                const txClient = {
                    backend: "pglite",
                    async query(text, params = []) {
                        const res = await pgTx.query(text, params);
                        return {
                            rows: res.rows.map((r) => normalizeRow(r)),
                            rowCount: res.affectedRows ?? res.rows.length,
                        };
                    },
                    async exec(sql) {
                        await pgTx.exec(sql);
                    },
                    async transaction(inner) {
                        return inner(txClient);
                    },
                    async close() { },
                };
                return fn(txClient);
            });
        },
        async close() {
            await pglite.close();
        },
    };
    return client;
}
export async function runMigrations(db) {
    const migrationPath = join(__dirname, "../../db/migrations/001_initial_schema.sql");
    const sql = readFileSync(migrationPath, "utf8");
    await db.exec(sql);
    await db.query("INSERT INTO _inkcare_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", ["001_initial_schema.sql"]);
}
