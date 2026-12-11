// Chatea con el agente desde la terminal, como si fueras un candidato.
// Uso: npm run chat            (número de prueba por defecto)
//      npm run chat -- 3001234567   (simula otro candidato)
//
// Comandos: /nueva  → cierra la conversación y empieza otra
//           /salir  → termina
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { responder } from "./agente/agente.js";
import * as repo from "./db/repositorio.js";
import { pool } from "./db/pool.js";

const telefono = process.argv[2] ?? "cli-demo";
const rl = readline.createInterface({ input, output });

const candidato = await repo.obtenerOCrearCandidato(telefono);
let conversacion = await repo.obtenerConversacionAbierta(candidato.id, "cli");
console.log(`\n💬 Chat con Sofía (candidato ${telefono}, conversación #${conversacion.id})`);
console.log("   Escribe /nueva para empezar de cero o /salir para terminar.\n");

while (true) {
  const texto = (await rl.question("Tú: ")).trim();
  if (!texto) continue;
  if (texto === "/salir") break;
  if (texto === "/nueva") {
    await repo.cerrarConversacion(conversacion.id);
    conversacion = await repo.obtenerConversacionAbierta(candidato.id, "cli");
    console.log(`(nueva conversación #${conversacion.id})\n`);
    continue;
  }

  try {
    const { respuesta } = await responder(conversacion.id, texto);
    console.log(`Sofía: ${respuesta}\n`);
  } catch (error) {
    console.error("❌ Error:", error instanceof Error ? error.message : error, "\n");
  }
}

rl.close();
await pool.end();
