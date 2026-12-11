// El corazón del proyecto: el ciclo del agente (agent loop).
//
//   candidato escribe
//        │
//        ▼
//   ┌─────────────────┐   pide herramienta   ┌──────────────────────┐
//   │  El modelo      │ ───────────────────▶ │ nuestro código la    │
//   │  decide qué     │ ◀─────────────────── │ valida y la ejecuta  │
//   │  hacer          │   resultado          └──────────────────────┘
//   └─────────────────┘
//        │ (cuando ya no necesita herramientas)
//        ▼
//   respuesta al candidato
//
// Usamos DeepSeek con el SDK de OpenAI: DeepSeek habla el mismo "idioma" que
// la API de OpenAI, así que solo cambiamos la URL base (ver config.ts).
//
// Todo lo que pasa (mensajes, llamadas y resultados) se guarda en PostgreSQL,
// así la conversación sobrevive a un reinicio del servidor y se puede revisar
// después para mejorar el agente.
import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { config } from "../config.js";
import * as repo from "../db/repositorio.js";
import { definicionesHerramientas, ejecutarHerramienta } from "./herramientas.js";
import { systemPrompt } from "./prompt.js";

const client = new OpenAI({ apiKey: config.apiKey, baseURL: config.baseURL });

const MENSAJE_ESCALADO = "Una persona de nuestro equipo te escribirá pronto. ¡Gracias por tu paciencia!";

export interface Turno {
  respuesta: string;
  herramientasUsadas: string[]; // útil para los logs y para las evaluaciones
}

export async function responder(conversacionId: number, textoCandidato: string): Promise<Turno> {
  const conversacion = await repo.obtenerConversacionPorId(conversacionId);
  // Si ya se pasó a un humano, el agente no vuelve a contestar.
  if (conversacion.estado === "escalada") {
    return { respuesta: MENSAJE_ESCALADO, herramientasUsadas: [] };
  }
  const ctx = { candidatoId: conversacion.candidato_id, conversacionId };

  const mensajes = await repo.cargarHistorial(conversacionId);
  const mensajeCandidato: ChatCompletionMessageParam = { role: "user", content: textoCandidato };
  mensajes.push(mensajeCandidato);
  // El mensaje del candidato se guarda DESPUÉS de la primera respuesta del modelo:
  // si la API falla (clave mala, sin saldo, caída), no queda un mensaje huérfano
  // que se repita cuando el candidato lo vuelva a enviar.
  let candidatoGuardado = false;

  const herramientasUsadas: string[] = [];

  for (let vuelta = 0; vuelta < config.maxVueltas; vuelta++) {
    const respuesta = await client.chat.completions.create({
      model: config.modelo,
      max_tokens: 1024,
      // El prompt del sistema va primero en cada llamada; no se guarda en la BD
      // porque es igual para todas las conversaciones. DeepSeek guarda en caché
      // automáticamente el inicio repetido (prompt + herramientas), y eso abarata
      // las llamadas.
      messages: [{ role: "system", content: systemPrompt }, ...mensajes],
      tools: definicionesHerramientas,
      // Poca aleatoriedad: queremos un reclutador consistente, no creativo.
      temperature: 0.3,
    });

    if (!candidatoGuardado) {
      await repo.guardarMensaje(conversacionId, mensajeCandidato);
      candidatoGuardado = true;
    }

    const eleccion = respuesta.choices[0];
    if (!eleccion) break;
    const llamadas = eleccion.message.tool_calls ?? [];

    // Guardamos solo lo que la API necesita en el siguiente turno: el texto
    // y las llamadas a herramientas.
    const mensajeAgente: ChatCompletionMessageParam = {
      role: "assistant",
      content: eleccion.message.content ?? "",
      ...(llamadas.length > 0 ? { tool_calls: llamadas } : {}),
    };
    mensajes.push(mensajeAgente);
    await repo.guardarMensaje(conversacionId, mensajeAgente);

    if (eleccion.finish_reason === "content_filter") {
      await repo.escalarConversacion(conversacionId, "El filtro de contenido del modelo bloqueó la respuesta");
      return { respuesta: MENSAJE_ESCALADO, herramientasUsadas };
    }

    // Sin herramientas pendientes: el modelo terminó y esto es lo que se envía.
    if (llamadas.length === 0) {
      const texto = (eleccion.message.content ?? "").trim();
      return { respuesta: texto || MENSAJE_ESCALADO, herramientasUsadas };
    }

    // Una respuesta cortada por límite de tokens puede traer parámetros
    // incompletos: mejor no ejecutar nada y escalar.
    if (eleccion.finish_reason === "length") break;

    // Cada llamada necesita su propia respuesta con rol "tool" y el mismo id.
    for (const llamada of llamadas) {
      let contenido: string;
      if (llamada.type !== "function") {
        contenido = "ERROR: tipo de herramienta no soportado";
      } else {
        herramientasUsadas.push(llamada.function.name);
        contenido = await ejecutarLlamada(llamada.function.name, llamada.function.arguments, ctx);
        console.log(`  🔧 ${llamada.function.name}(${llamada.function.arguments}) → ${contenido}`);
      }
      const mensajeHerramienta: ChatCompletionMessageParam = {
        role: "tool",
        tool_call_id: llamada.id,
        content: contenido,
      };
      mensajes.push(mensajeHerramienta);
      await repo.guardarMensaje(conversacionId, mensajeHerramienta);
    }
  }

  // Si llegamos aquí, el agente no logró terminar: mejor que lo vea una persona.
  await repo.escalarConversacion(conversacionId, "El agente no terminó en el límite de vueltas");
  return { respuesta: MENSAJE_ESCALADO, herramientasUsadas };
}

/**
 * Los parámetros llegan como TEXTO JSON escrito por el modelo, que puede venir
 * mal formado. Si no se puede leer, le devolvemos el error para que lo corrija.
 */
async function ejecutarLlamada(
  nombre: string,
  argumentos: string,
  ctx: { candidatoId: number; conversacionId: number },
): Promise<string> {
  let input: unknown;
  try {
    input = JSON.parse(argumentos || "{}");
  } catch {
    return "ERROR: los parámetros no son un JSON válido";
  }
  const { contenido, esError } = await ejecutarHerramienta(nombre, input, ctx);
  // Este formato no tiene un campo "es error", así que lo marcamos en el texto.
  return esError ? `ERROR: ${contenido}` : contenido;
}
