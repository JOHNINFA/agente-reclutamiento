// Las formas de los datos que devuelve la API (src/servidor.ts del backend).

export interface Candidato {
  id: number;
  telefono: string;
  nombre: string | null;
  email: string | null;
  anos_experiencia: number | null;
  habilidades: string[];
  expectativa_salarial: number | null;
  puntaje: number | null;
  estado: "nuevo" | "en_proceso" | "apto" | "no_apto" | "entrevista_agendada";
}

export interface Evaluacion {
  puntaje: number;
  apto: boolean;
  faltantes: string[];
  detalle: string[];
}

export interface MensajeChat {
  de: "candidato" | "sofia";
  texto: string;
  herramientas?: string[]; // solo en la pantalla: qué usó Sofía para responder
}

export interface Estado {
  candidato: Candidato;
  evaluacion: Evaluacion;
  conversacion: { id: number; estado: "activa" | "escalada" | "cerrada" };
  entrevista: string | null;
  mensajes: MensajeChat[];
}

// Una fila de la lista del reclutador (GET /api/candidatos).
export interface ResumenCandidato extends Candidato {
  entrevista: string | null;
  conversacion_estado: "activa" | "escalada" | "cerrada" | null;
  ultimo_mensaje: string | null;
  total_mensajes: number;
}
