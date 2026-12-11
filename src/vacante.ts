// Datos de la vacante de ejemplo. En un sistema real vendrían del ATS del cliente
// (el software donde la empresa gestiona sus procesos de selección).
// El agente SOLO puede hablar de lo que está aquí: así no inventa beneficios ni salarios.

export const vacante = {
  empresa: "TalentLab (empresa de demostración)",
  cargo: "Desarrollador/a Junior de Agentes de IA",
  modalidad: "100% remoto, desde Colombia",
  contrato: "Término indefinido con prestaciones de ley",
  salario: { minimo: 3_500_000, maximo: 5_000_000, moneda: "COP" },
  experienciaMinimaAnos: 1,
  // Habilidades con su peso: las más importantes suman más al puntaje.
  habilidades: {
    obligatorias: ["typescript", "javascript", "node.js", "sql"],
    deseables: ["react", "postgresql", "python", "llm", "whatsapp api"],
  },
  funciones: [
    "Desarrollar agentes conversacionales con LLM (prompts, tool calling)",
    "Construir funcionalidades web con TypeScript, Node.js y React",
    "Integrar WhatsApp Business API y otros servicios",
  ],
};

// Horarios para la primera entrevista: los próximos 3 días hábiles a las 9:00,
// 11:00 y 15:00, hora de Colombia (UTC-5, sin horario de verano).
// Se calculan a partir de hoy para que la demo nunca ofrezca fechas pasadas.
export function horariosEntrevista(ahora = new Date()): Date[] {
  const horarios: Date[] = [];
  // "Hoy" en Colombia, como año/mes/día.
  const col = new Date(ahora.getTime() - 5 * 3600_000);
  let dia = Date.UTC(col.getUTCFullYear(), col.getUTCMonth(), col.getUTCDate());
  while (horarios.length < 9) {
    dia += 24 * 3600_000;
    const semana = new Date(dia).getUTCDay(); // 0 domingo, 6 sábado
    if (semana === 0 || semana === 6) continue;
    for (const hora of [9, 11, 15]) horarios.push(new Date(dia + (hora + 5) * 3600_000));
  }
  return horarios;
}
