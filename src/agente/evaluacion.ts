// Lógica de decisión DETERMINISTA: el puntaje lo calcula el código, no el modelo.
// ¿Por qué? Porque así es igual para todos los candidatos, se puede probar con
// tests y se puede explicar. El modelo conversa; el código decide.
import { vacante } from "../vacante.js";
import type { Candidato } from "../db/repositorio.js";

export interface ResultadoEvaluacion {
  puntaje: number; // 0 a 100
  apto: boolean;
  faltantes: string[]; // datos que aún no tenemos
  detalle: string[]; // explicación legible del puntaje
}

const normalizar = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

// Acepta variantes comunes: "node", "nodejs" y "node.js" son lo mismo.
const SINONIMOS: Record<string, string> = {
  node: "node.js",
  nodejs: "node.js",
  ts: "typescript",
  js: "javascript",
  postgres: "postgresql",
  "whatsapp business api": "whatsapp api",
  whatsapp: "whatsapp api",
  llms: "llm",
  ia: "llm",
  "inteligencia artificial": "llm",
  "api de openai": "llm",
  openai: "llm",
  langchain: "llm",
  langgraph: "llm",
  "react.js": "react",
  reactjs: "react",
};

// Habilidades que IMPLICAN otras: quien sabe TypeScript sabe JavaScript
// (TypeScript es JavaScript con tipos), y quien usa PostgreSQL o MySQL sabe SQL.
// Sin esto, el agente descartaba a candidatos buenos por cómo lo dijeron.
const IMPLICA: Record<string, string[]> = {
  typescript: ["javascript"],
  "node.js": ["javascript"],
  react: ["javascript"],
  "next.js": ["javascript", "react"],
  postgresql: ["sql"],
  mysql: ["sql"],
  sqlite: ["sql"],
  "sql server": ["sql"],
};

export function evaluarCandidato(c: Candidato): ResultadoEvaluacion {
  const faltantes: string[] = [];
  if (!c.nombre) faltantes.push("nombre");
  if (!c.email) faltantes.push("email");
  if (c.anos_experiencia === null) faltantes.push("años de experiencia");
  if (c.habilidades.length === 0) faltantes.push("habilidades");
  if (c.expectativa_salarial === null) faltantes.push("expectativa salarial");

  const habilidades = new Set(
    c.habilidades.map(normalizar).map((h) => SINONIMOS[h] ?? h),
  );
  for (const h of [...habilidades]) for (const extra of IMPLICA[h] ?? []) habilidades.add(extra);
  const detalle: string[] = [];
  let puntaje = 0;

  // 1) Habilidades obligatorias: hasta 50 puntos.
  const { obligatorias, deseables } = vacante.habilidades;
  const tieneObligatorias = obligatorias.filter((h) => habilidades.has(h));
  puntaje += Math.round((tieneObligatorias.length / obligatorias.length) * 50);
  detalle.push(`Obligatorias: ${tieneObligatorias.length}/${obligatorias.length}`);

  // 2) Habilidades deseables: hasta 20 puntos.
  const tieneDeseables = deseables.filter((h) => habilidades.has(h));
  puntaje += Math.round((tieneDeseables.length / deseables.length) * 20);
  detalle.push(`Deseables: ${tieneDeseables.length}/${deseables.length}`);

  // 3) Experiencia: 20 puntos si cumple el mínimo, 10 si está cerca.
  const anos = c.anos_experiencia ?? 0;
  if (anos >= vacante.experienciaMinimaAnos) puntaje += 20;
  else if (anos > 0) puntaje += 10;
  detalle.push(`Experiencia: ${anos} año(s), mínimo ${vacante.experienciaMinimaAnos}`);

  // 4) Salario dentro del rango: 10 puntos.
  const salario = c.expectativa_salarial;
  const salarioEnRango = salario !== null && salario <= vacante.salario.maximo;
  if (salarioEnRango) puntaje += 10;
  detalle.push(`Salario en rango: ${salario === null ? "sin dato" : salarioEnRango ? "sí" : "no"}`);

  // Regla de corte: 60 puntos o más, con al menos la mitad de las obligatorias.
  // Sin todos los datos no se decide: primero hay que completarlos.
  const apto =
    faltantes.length === 0 &&
    puntaje >= 60 &&
    tieneObligatorias.length >= obligatorias.length / 2;

  return { puntaje, apto, faltantes, detalle };
}
