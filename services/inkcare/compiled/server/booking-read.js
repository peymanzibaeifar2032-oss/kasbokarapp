import pg from "pg";
let pool = null;
export function bookingReadConfigured() {
    return Boolean(process.env.BOOKING_DATABASE_URL?.trim());
}
function getPool() {
    const url = process.env.BOOKING_DATABASE_URL?.trim();
    if (!url)
        return null;
    if (!pool) {
        pool = new pg.Pool({
            connectionString: url,
            max: 3,
            options: "-c default_transaction_read_only=on",
        });
    }
    return pool;
}
/** Read-only appointment list. Never writes to the booking database. */
export async function readBookingAppointments() {
    const db = getPool();
    if (!db)
        return [];
    const client = await db.connect();
    try {
        await client.query("BEGIN READ ONLY");
        const res = await client.query(`SELECT id,
              COALESCE(customer_name, '') AS customer_name,
              COALESCE(customer_phone, '') AS customer_phone,
              slot_start,
              COALESCE(note, '') AS note,
              COALESCE(status, '') AS status,
              COALESCE(service_title, '') AS service_title,
              COALESCE(kind, 'booking') AS kind
         FROM bookings
        WHERE COALESCE(kind, 'booking') = 'booking'
        ORDER BY slot_start ASC`);
        await client.query("COMMIT");
        return res.rows.map((row) => ({
            id: String(row.id),
            customer_name: String(row.customer_name || ""),
            customer_phone: String(row.customer_phone || ""),
            slot_start: row.slot_start instanceof Date ? row.slot_start.toISOString() : String(row.slot_start),
            note: String(row.note || ""),
            status: String(row.status || ""),
            service_title: String(row.service_title || ""),
            kind: String(row.kind || "booking"),
        }));
    }
    catch (err) {
        try {
            await client.query("ROLLBACK");
        }
        catch { /* ignore */ }
        throw err;
    }
    finally {
        client.release();
    }
}
