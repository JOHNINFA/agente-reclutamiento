// Las herramientas (tools) que el modelo puede pedir usar.
//
// Cómo funciona el tool calling:
//   1. Le mandamos al modelo la lista de herramientas: nombre, descripción y
//      esquema JSON de los parámetros.
//   2. Si el modelo decide usar una, responde con "tool_calls": el nombre y
//      los parámetros (como texto JSON).
//   3. NUESTRO código la ejecuta (el modelo nunca toca la base de datos) y le
//      devolvemos el resultado en un mensaje con rol "tool".
//   4. El modelo lee el resultado y sigue la conversación.
//
// Regla de seguridad: los parámetros vienen del modelo, así que se VALIDAN con
// Zod antes de ejecutar. Y los IDs (candidato, conversación) nunca los pone el
// modelo: los pone el código desde el contexto, para que un candidato no pueda
// pedirle al agente que modifique los datos de otra persona.
import { z } from "zod";
import type { ChatCompletionFunctionTool } from "openai/resources/chat/completions";
import { horariosEntrevista } from "../vacante.js";
import * as repo from "../db/repositorio.js";
import { evaluarCandidato } from "./evaluacion.js";

export interface ContextoHerramienta {
  candidatoId: number;
  conversacionId: number;
}

interface Herramienta<T extends z.ZodType> {
  nombre: string;
  descripcion: string;
  esquema: T;
  ejecutar: (input: z.infer<T>, ctx: ContextoHerramienta) => Promise<unknown>;
}

// Ayudante para que TypeScript infiera el tipo del input de cada herramienta.
const herramienta = <T extends z.ZodType>(h: Herramienta<T>) => h;

const formatoFecha = (d: Date) =>
  d.toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "full", timeStyle: "short" });

// ---------------------------------------------------------------------------

const guardarDatos = herramienta({
  nombre: "guardar_datos_candidato",
  descripcion:
    "Guarda los datos que el candidato acaba de dar y devuelve la evaluación actualizada " +
    "(puntaje, si es apto y qué datos faltan). Úsala cada vez que el candidato dé un dato nuevo. " +
    "Envía solo los campos nuevos; los demás se conservan.",
  esquema: z.object({
    nombre: z.string().min(2).optional().describe("Nombre completo"),
    email: z.email().optional(),
    anos_experiencia: z.number().int().min(0).max(50).optional()
      .describe("Años de experiencia como desarrollador"),
    habilidades: z.array(z.string().min(1)).optional()
      .describe("Tecnologías que domina, en minúscula. Se suman a las ya guardadas"),
    expectativa_salarial_cop: z.number().int().min(0).optional()
      .describe("Aspiración salarial mensual en pesos colombianos, sin puntos"),
  }),
  async ejecutar(input, { candidatoId }) {
    const actual = await repo.obtenerCandidato(candidatoId);
    // Unimos las habilidades nuevas con las anteriores, sin repetir.
    const habilidades = input.habilidades
      ? [...new Set([...actual.habilidades, ...input.habilidades.map((h) => h.toLowerCase())])]
      : undefined;

    const candidato = await repo.actualizarCandidato(candidatoId, {
      nombre: input.nombre,
      email: input.email,
      anos_experiencia: input.anos_experiencia,
      habilidades,
      expectativa_salarial: input.expectativa_salarial_cop,
    });

    const evaluacion = evaluarCandidato(candidato);
    const estado = evaluacion.faltantes.length > 0 ? "en_proceso" : evaluacion.apto ? "apto" : "no_apto";
    // No retrocedemos a alguien que ya tiene entrevista.
    if (candidato.estado !== "entrevista_agendada") {
      await repo.actualizarCandidato(candidatoId, { puntaje: evaluacion.puntaje, estado });
    }
    return { guardado: true, ...evaluacion };
  },
});

const consultarHorarios = herramienta({
  nombre: "consultar_horarios_entrevista",
  descripcion:
    "Lista los horarios libres para la entrevista con el equipo. Solo funciona si el candidato ya es apto.",
  esquema: z.object({}),
  async ejecutar(_input, { candidatoId }) {
    const evaluacion = evaluarCandidato(await repo.obtenerCandidato(candidatoId));
    if (!evaluacion.apto) {
      return { error: "El candidato aún no es apto o faltan datos", faltantes: evaluacion.faltantes };
    }
    const ocupados = new Set((await repo.horariosOcupados()).map((d) => d.getTime()));
    const libres = horariosEntrevista().filter((d) => !ocupados.has(d.getTime()));
    return {
      horarios: libres.map((d) => ({ fecha_hora: d.toISOString(), texto: formatoFecha(d) })),
    };
  },
});

const agendarEntrevista = herramienta({
  nombre: "agendar_entrevista",
  descripcion:
    "Agenda la entrevista en uno de los horarios que devolvió consultar_horarios_entrevista. " +
    "Úsala solo después de que el candidato elija un horario.",
  esquema: z.object({
    fecha_hora: z.iso.datetime({ offset: true })
      .describe("El valor fecha_hora exacto que devolvió consultar_horarios_entrevista"),
  }),
  async ejecutar({ fecha_hora }, { candidatoId }) {
    // Doble control en el código: aunque el modelo se equivoque, no se agenda
    // a alguien no apto ni en un horario que no existe.
    const evaluacion = evaluarCandidato(await repo.obtenerCandidato(candidatoId));
    if (!evaluacion.apto) return { error: "El candidato no es apto para agendar entrevista" };

    const fecha = new Date(fecha_hora);
    const valido = horariosEntrevista().some((d) => d.getTime() === fecha.getTime());
    if (!valido) return { error: "Ese horario no está en la lista de horarios disponibles" };

    const ok = await repo.agendarEntrevista(candidatoId, fecha);
    if (!ok) return { error: "Ese horario lo acaba de tomar otra persona; consulta los horarios de nuevo" };
    return { agendada: true, texto: formatoFecha(fecha) };
  },
});

const escalarAHumano = herramienta({
  nombre: "escalar_a_humano",
  descripcion:
    "Pasa la conversación a una persona del equipo de reclutamiento. Úsala si el candidato lo pide, " +
    "si pregunta algo que no está en la información de la vacante, o si está molesto. " +
    "Después de usarla, despídete diciendo que una persona le escribirá pronto.",
  esquema: z.object({
    motivo: z.string().min(3).describe("Por qué se escala, en una frase"),
  }),
  async ejecutar({ motivo }, { conversacionId }) {
    await repo.escalarConversacion(conversacionId, motivo);
    return { escalado: true };
  },
});

// ---------------------------------------------------------------------------

const TODAS = [guardarDatos, consultarHorarios, agendarEntrevista, escalarAHumano];

/** Las definiciones en el formato de la API de OpenAI, que también usa DeepSeek. */
export const definicionesHerramientas: ChatCompletionFunctionTool[] = TODAS.map((h) => {
  // Zod 4 convierte el esquema a JSON Schema; quitamos la clave "$schema",
  // que la API no necesita.
  const { $schema: _omitido, ...parametros } = z.toJSONSchema(h.esquema) as Record<string, unknown>;
  return {
    type: "function",
    function: { name: h.nombre, description: h.descripcion, parameters: parametros },
  };
});

/**
 * Valida y ejecuta la herramienta que pidió el modelo.
 * Nunca lanza errores: los devuelve como texto para que el modelo los lea y
 * pueda corregirse (por ejemplo, pedir de nuevo un email que vino mal escrito).
 */
export async function ejecutarHerramienta(
  nombre: string,
  input: unknown,
  ctx: ContextoHerramienta,
): Promise<{ contenido: string; esError: boolean }> {
  const h = TODAS.find((t) => t.nombre === nombre);
  if (!h) return { contenido: `Herramienta desconocida: ${nombre}`, esError: true };

  const parseado = h.esquema.safeParse(input);
  if (!parseado.success) {
    return { contenido: `Parámetros inválidos: ${z.prettifyError(parseado.error)}`, esError: true };
  }
  try {
    // El cast es seguro: Zod ya validó que el input tiene la forma correcta.
    const resultado = await (h.ejecutar as (i: unknown, c: ContextoHerramienta) => Promise<unknown>)(
      parseado.data,
      ctx,
    );
    return { contenido: JSON.stringify(resultado), esError: false };
  } catch (error) {
    console.error(`[herramienta ${nombre}]`, error);
    return { contenido: "Error interno al ejecutar la herramienta", esError: true };
  }
}
