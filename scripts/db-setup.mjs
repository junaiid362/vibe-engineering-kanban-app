import { readFile } from "node:fs/promises";
import postgres from "postgres";

const sql = postgres(process.env.SUPABASE_DB_URL, { ssl: "require", max: 1, onnotice: () => {} });
await sql.unsafe(await readFile(new URL("../supabase/schema.sql", import.meta.url), "utf8"));
await sql.end();
console.log("Supabase schema applied.");
