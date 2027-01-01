import { createDb, runMigrations } from "./db.js";
import { seedInitialData } from "./seed-content.js";
import { createApp } from "./app.js";
const PORT = Number(process.env.PORT || 4100);
const DATABASE_URL = process.env.DATABASE_URL;
const PGLITE_DIR = process.env.PGLITE_DIR || ".pgdata";
const SESSION_SECRET = process.env.SESSION_SECRET || "inkcare-dev-only-secret-change-in-production-32chars";
async function main() {
    const db = await createDb(DATABASE_URL, DATABASE_URL ? undefined : PGLITE_DIR);
    await runMigrations(db);
    await seedInitialData(db);
    const app = createApp({ db, sessionSecret: SESSION_SECRET });
    app.listen(PORT, "0.0.0.0", () => {
        console.log(`[INKCARE] Running on http://127.0.0.1:${PORT}/inkcare/ (db=${db.backend})`);
    });
}
main().catch((err) => {
    console.error("[INKCARE] Fatal startup error:", err);
    process.exit(1);
});
