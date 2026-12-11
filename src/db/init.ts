// Crea las tablas. Uso: npm run db:init
import { readFile } from "node:fs/promises";
import { pool } from "./pool.js";

const sql = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
await pool.query(sql);
console.log("✅ Tablas creadas (o ya existían).");
await pool.end();
