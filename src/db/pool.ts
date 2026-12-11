// Un solo "pool" de conexiones para toda la app: reutiliza conexiones en vez
// de abrir una nueva por cada consulta.
import pg from "pg";
import { config } from "../config.js";

export const pool = new pg.Pool({ connectionString: config.databaseUrl });
