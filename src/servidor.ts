// API HTTP del agente. La usa la interfaz web (carpeta web/, React + Vite) y,
// en el Día 2, aquí mismo llegará el webhook de WhatsApp: los dos canales usan
// el MISMO agente.
//
//   React ──POST /api/mensaje──▶ esta API ──▶ responder() (el agente)
//         ◀── respuesta + estado del candidato ──┘
//
// Usamos el módulo http que ya trae Node: para tres rutas no hace falta Express.
// Uso: npm run api  →  escucha en http://localhost:3000
import http from "node:http";
import { z } from "zod";
import { responder } from "./agente/agente.js";
import * as repo from "./db/repositorio.js";
import { evaluarCandidato } from "./agente/evaluacion.js";

const PUERTO = Number(process.env.PORT ?? 3000);

// El teléfono identifica al candidato (en WhatsApp será su número real).
// Solo dígitos, guiones o letras: así nadie mete texto raro en la base de datos.
const telefono = z.string().trim().regex(/^[\w-]{3,30}$/, "Teléfono inválido");
const esquemaMensaje = z.object({ telefono, texto: z.string().trim().min(1).max(2000) });
const esquemaNueva = z.object({ telefono });

/** Todo lo que el panel lateral necesita mostrar. */
async function estadoDe(tel: string) {
  const candidato = await repo.obtenerOCrearCandidato(tel);
  const conversacion = await repo.obtenerConversacionAbierta(candidato.id, "cli");
  const entrevista = await repo.entrevistaDe(candidato.id);
  // Historial completo del candidato (todas sus conversaciones), para que el
  // reclutador no pierda nada aunque la conversación se haya reiniciado.
  const historial = await repo.historialDeCandidato(candidato.id);

  // Para la pantalla solo interesan los textos del candidato y de Sofía; los
  // mensajes de herramientas se quedan en la base de datos.
  const mensajes = historial.flatMap((m) => {
    if (m.role === "user" && typeof m.content === "string") return [{ de: "candidato", texto: m.content }];
    if (m.role === "assistant" && typeof m.content === "string" && m.content.trim()) {
      return [{ de: "sofia", texto: m.content }];
    }
    return [];
  });

  return {
    candidato,
    evaluacion: evaluarCandidato(candidato),
    conversacion: { id: conversacion.id, estado: conversacion.estado },
    entrevista,
    mensajes,
  };
}

async function leerJson(req: http.IncomingMessage): Promise<unknown> {
  let cuerpo = "";
  for await (const parte of req) {
    cuerpo += parte;
    if (cuerpo.length > 10_000) throw new Error("Cuerpo demasiado grande");
  }
  return JSON.parse(cuerpo || "{}");
}

function enviarJson(res: http.ServerResponse, estado: number, datos: unknown) {
  res.writeHead(estado, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(datos));
}

const servidor = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  try {
    if (req.method === "GET" && url.pathname === "/api/estado") {
      const tel = telefono.safeParse(url.searchParams.get("telefono"));
      if (!tel.success) return enviarJson(res, 400, { error: "Teléfono inválido" });
      return enviarJson(res, 200, await estadoDe(tel.data));
    }

    // Vista del reclutador: la lista de candidatos con su puntaje calculado.
    if (req.method === "GET" && url.pathname === "/api/candidatos") {
      const lista = await repo.listarCandidatos();
      return enviarJson(
        res,
        200,
        lista.map((c) => ({ ...c, puntaje: evaluarCandidato(c).puntaje })),
      );
    }

    if (req.method === "POST" && url.pathname === "/api/mensaje") {
      const datos = esquemaMensaje.safeParse(await leerJson(req));
      if (!datos.success) return enviarJson(res, 400, { error: z.prettifyError(datos.error) });

      const candidato = await repo.obtenerOCrearCandidato(datos.data.telefono);
      const conversacion = await repo.obtenerConversacionAbierta(candidato.id, "cli");
      const turno = await responder(conversacion.id, datos.data.texto);
      return enviarJson(res, 200, {
        respuesta: turno.respuesta,
        herramientas: turno.herramientasUsadas,
        estado: await estadoDe(datos.data.telefono),
      });
    }

    if (req.method === "POST" && url.pathname === "/api/nueva") {
      const datos = esquemaNueva.safeParse(await leerJson(req));
      if (!datos.success) return enviarJson(res, 400, { error: "Teléfono inválido" });
      const candidato = await repo.obtenerOCrearCandidato(datos.data.telefono);
      const conversacion = await repo.obtenerConversacionAbierta(candidato.id, "cli");
      await repo.cerrarConversacion(conversacion.id);
      return enviarJson(res, 200, await estadoDe(datos.data.telefono));
    }

    enviarJson(res, 404, { error: "No encontrado" });
  } catch (error) {
    console.error("❌", error);
    enviarJson(res, 500, { error: "Error interno. Revisa la terminal del servidor." });
  }
});

// Solo escucha en este computador (127.0.0.1), no en la red.
servidor.listen(PUERTO, "127.0.0.1", () => {
  console.log(`\n🔌 API del agente en http://localhost:${PUERTO}  (abre la interfaz con: npm run web)\n`);
});
