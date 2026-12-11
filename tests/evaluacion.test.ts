// Pruebas de la lógica de decisión. Uso: npm test
// No necesitan base de datos ni API: por eso la evaluación vive separada del agente.
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluarCandidato } from "../src/agente/evaluacion.js";
import { horariosEntrevista } from "../src/vacante.js";
import type { Candidato } from "../src/db/repositorio.js";

const candidato = (datos: Partial<Candidato>): Candidato => ({
  id: 1,
  telefono: "3000000000",
  nombre: "Prueba",
  email: "prueba@correo.co",
  anos_experiencia: 2,
  habilidades: [],
  expectativa_salarial: 4_000_000,
  puntaje: null,
  estado: "nuevo",
  ...datos,
});

test("perfil fuerte es apto", () => {
  const r = evaluarCandidato(candidato({
    habilidades: ["TypeScript", "javascript", "node", "SQL", "react", "postgres"],
  }));
  assert.equal(r.apto, true);
  assert.ok(r.puntaje >= 80, `puntaje ${r.puntaje}`);
});

test("reconoce sinónimos: node, nodejs y node.js son lo mismo", () => {
  const a = evaluarCandidato(candidato({ habilidades: ["node"] }));
  const b = evaluarCandidato(candidato({ habilidades: ["Node.js"] }));
  assert.equal(a.puntaje, b.puntaje);
});

test("perfil sin las habilidades obligatorias no es apto", () => {
  const r = evaluarCandidato(candidato({ habilidades: ["excel", "word"], anos_experiencia: 0 }));
  assert.equal(r.apto, false);
});

test("salario por encima del rango resta puntos", () => {
  const habilidades = ["typescript", "javascript", "node.js", "sql"];
  const enRango = evaluarCandidato(candidato({ habilidades }));
  const caro = evaluarCandidato(candidato({ habilidades, expectativa_salarial: 9_000_000 }));
  assert.equal(enRango.puntaje - caro.puntaje, 10);
});

test("con datos faltantes no se decide y dice qué falta", () => {
  const r = evaluarCandidato(candidato({ email: null, expectativa_salarial: null, habilidades: ["typescript", "javascript", "node.js", "sql"] }));
  assert.equal(r.apto, false);
  assert.deepEqual(r.faltantes, ["email", "expectativa salarial"]);
});

test("TypeScript implica JavaScript y PostgreSQL implica SQL", () => {
  // Caso real de la prueba manual: "Python, TypeScript, PostgreSQL y un bot con OpenAI".
  const r = evaluarCandidato(candidato({ habilidades: ["python", "typescript", "postgresql", "openai"] }));
  assert.equal(r.detalle[0], "Obligatorias: 3/4");
  assert.equal(r.apto, true);
});

test("los horarios de entrevista son futuros y en días hábiles", () => {
  const viernes = new Date("2026-12-11T20:00:00-05:00");
  const h = horariosEntrevista(viernes);
  assert.equal(h.length, 9);
  assert.ok(h.every((d) => d > viernes));
  // El primero es el lunes 14 a las 9:00 de Colombia (14:00 UTC).
  assert.equal(h[0].toISOString(), "2026-12-14T14:00:00.000Z");
  assert.ok(h.every((d) => ![0, 6].includes(new Date(d.getTime() - 5 * 3600_000).getUTCDay())));
});
