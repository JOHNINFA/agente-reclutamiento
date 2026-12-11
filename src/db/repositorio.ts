// Todas las consultas SQL en un solo lugar. El agente y las herramientas
// llaman estas funciones; nunca escriben SQL directamente.
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import { pool } from "./pool.js";

export interface Candidato {
  id: number;
  telefono: string;
  nombre: string | null;
  email: string | null;
  anos_experiencia: number | null;
  habilidades: string[];
  expectativa_salarial: number | null;
  puntaje: number | null;
  estado: string;
}

export interface Conversacion {
  id: number;
  candidato_id: number;
  canal: "cli" | "whatsapp";
  estado: "activa" | "escalada" | "cerrada";
}

/** Busca al candidato por teléfono; si no existe, lo crea. */
export async function obtenerOCrearCandidato(telefono: string): Promise<Candidato> {
  // ON CONFLICT evita un error si dos mensajes del mismo número llegan a la vez.
  const { rows } = await pool.query<Candidato>(
    `INSERT INTO candidatos (telefono) VALUES ($1)
     ON CONFLICT (telefono) DO UPDATE SET telefono = EXCLUDED.telefono
     RETURNING *`,
    [telefono],
  );
  return rows[0];
}

export async function obtenerCandidato(id: number): Promise<Candidato> {
  const { rows } = await pool.query<Candidato>("SELECT * FROM candidatos WHERE id = $1", [id]);
  return rows[0];
}

/** Devuelve la conversación abierta del candidato en ese canal, o crea una nueva. */
export async function obtenerConversacionAbierta(
  candidatoId: number,
  canal: Conversacion["canal"],
): Promise<Conversacion> {
  const existente = await pool.query<Conversacion>(
    `SELECT * FROM conversaciones
     WHERE candidato_id = $1 AND canal = $2 AND estado <> 'cerrada'
     ORDER BY id DESC LIMIT 1`,
    [candidatoId, canal],
  );
  if (existente.rows[0]) return existente.rows[0];

  const nueva = await pool.query<Conversacion>(
    "INSERT INTO conversaciones (candidato_id, canal) VALUES ($1, $2) RETURNING *",
    [candidatoId, canal],
  );
  return nueva.rows[0];
}

export async function obtenerConversacionPorId(id: number): Promise<Conversacion> {
  const { rows } = await pool.query<Conversacion>("SELECT * FROM conversaciones WHERE id = $1", [id]);
  if (!rows[0]) throw new Error(`No existe la conversación ${id}`);
  return rows[0];
}

export async function cerrarConversacion(conversacionId: number): Promise<void> {
  await pool.query("UPDATE conversaciones SET estado = 'cerrada' WHERE id = $1", [conversacionId]);
}

export async function escalarConversacion(conversacionId: number, motivo: string): Promise<void> {
  await pool.query(
    "UPDATE conversaciones SET estado = 'escalada', motivo_escalado = $2 WHERE id = $1",
    [conversacionId, motivo],
  );
}

/** Carga el historial en el mismo formato que espera la API. */
export async function cargarHistorial(conversacionId: number): Promise<ChatCompletionMessageParam[]> {
  // pg convierte el JSONB en objeto. Lo guardamos nosotros mismos con
  // guardarMensaje, así que sabemos que tiene la forma de un mensaje de la API.
  const { rows } = await pool.query<{ contenido: ChatCompletionMessageParam }>(
    "SELECT contenido FROM mensajes WHERE conversacion_id = $1 ORDER BY id",
    [conversacionId],
  );
  return rows.map((r) => r.contenido);
}

/**
 * TODOS los mensajes del candidato, de todas sus conversaciones, en orden.
 * Es para que el reclutador vea el historial completo; el agente, en cambio,
 * solo usa la conversación abierta (cargarHistorial).
 */
export async function historialDeCandidato(candidatoId: number): Promise<ChatCompletionMessageParam[]> {
  const { rows } = await pool.query<{ contenido: ChatCompletionMessageParam }>(
    `SELECT m.contenido FROM mensajes m
     JOIN conversaciones c ON c.id = m.conversacion_id
     WHERE c.candidato_id = $1 ORDER BY m.id`,
    [candidatoId],
  );
  return rows.map((r) => r.contenido);
}

/** Guarda el mensaje completo (rol, texto, tool_calls o tool_call_id). */
export async function guardarMensaje(
  conversacionId: number,
  mensaje: ChatCompletionMessageParam,
): Promise<void> {
  await pool.query(
    "INSERT INTO mensajes (conversacion_id, rol, contenido) VALUES ($1, $2, $3)",
    [conversacionId, mensaje.role, JSON.stringify(mensaje)],
  );
}

/** Actualiza solo los campos que vienen definidos. */
export async function actualizarCandidato(
  id: number,
  campos: Partial<Omit<Candidato, "id" | "telefono">>,
): Promise<Candidato> {
  const entradas = Object.entries(campos).filter(([, v]) => v !== undefined);
  if (entradas.length === 0) return obtenerCandidato(id);

  // Arma "nombre = $2, email = $3, ..." con parámetros: nunca concatenar valores
  // en el SQL (eso abre la puerta a inyección SQL). Las columnas vienen del tipo,
  // no del usuario.
  const sets = entradas.map(([columna], i) => `${columna} = $${i + 2}`);
  const { rows } = await pool.query<Candidato>(
    `UPDATE candidatos SET ${sets.join(", ")}, actualizado_en = now() WHERE id = $1 RETURNING *`,
    [id, ...entradas.map(([, v]) => v)],
  );
  return rows[0];
}

/** Fila de la lista del reclutador: el candidato y un resumen de su proceso. */
export interface ResumenCandidato extends Candidato {
  entrevista: Date | null;
  conversacion_estado: Conversacion["estado"] | null;
  ultimo_mensaje: Date | null;
  total_mensajes: number;
}

/**
 * Todos los candidatos que han escrito al menos un mensaje, del más reciente al
 * más antiguo. Una sola consulta con LEFT JOIN y subconsultas LATERAL (en vez de
 * una consulta por candidato) para que la lista cargue rápido aunque crezca.
 */
export async function listarCandidatos(): Promise<ResumenCandidato[]> {
  const { rows } = await pool.query<ResumenCandidato>(
    `SELECT c.*, e.fecha_hora AS entrevista, conv.estado AS conversacion_estado,
            m.ultimo AS ultimo_mensaje, COALESCE(m.total, 0)::int AS total_mensajes
     FROM candidatos c
     LEFT JOIN entrevistas e ON e.candidato_id = c.id
     LEFT JOIN LATERAL (
       SELECT id, estado FROM conversaciones
       WHERE candidato_id = c.id ORDER BY id DESC LIMIT 1
     ) conv ON true
     LEFT JOIN LATERAL (
       SELECT max(creado_en) AS ultimo, count(*) AS total
       FROM mensajes WHERE conversacion_id IN (SELECT id FROM conversaciones WHERE candidato_id = c.id)
         AND rol = 'user'
     ) m ON true
     WHERE m.total > 0
     ORDER BY m.ultimo DESC NULLS LAST`,
  );
  return rows;
}

export async function horariosOcupados(): Promise<Date[]> {
  const { rows } = await pool.query<{ fecha_hora: Date }>("SELECT fecha_hora FROM entrevistas");
  return rows.map((r) => r.fecha_hora);
}

export async function entrevistaDe(candidatoId: number): Promise<Date | null> {
  const { rows } = await pool.query<{ fecha_hora: Date }>(
    "SELECT fecha_hora FROM entrevistas WHERE candidato_id = $1",
    [candidatoId],
  );
  return rows[0]?.fecha_hora ?? null;
}

/**
 * Guarda la entrevista y cambia el estado del candidato en una sola transacción:
 * o se hacen las dos cosas, o ninguna.
 * Devuelve false si el horario ya lo tomó otra persona.
 */
export async function agendarEntrevista(candidatoId: number, fechaHora: Date): Promise<boolean> {
  const cliente = await pool.connect();
  try {
    await cliente.query("BEGIN");
    await cliente.query(
      `INSERT INTO entrevistas (candidato_id, fecha_hora) VALUES ($1, $2)
       ON CONFLICT (candidato_id) DO UPDATE SET fecha_hora = EXCLUDED.fecha_hora`,
      [candidatoId, fechaHora],
    );
    await cliente.query(
      "UPDATE candidatos SET estado = 'entrevista_agendada', actualizado_en = now() WHERE id = $1",
      [candidatoId],
    );
    await cliente.query("COMMIT");
    return true;
  } catch (error) {
    await cliente.query("ROLLBACK");
    // 23505 = violación de UNIQUE: el horario ya estaba ocupado.
    if ((error as { code?: string }).code === "23505") return false;
    throw error;
  } finally {
    cliente.release();
  }
}
