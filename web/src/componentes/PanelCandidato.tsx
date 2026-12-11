// La ficha del candidato: lo que el reclutador vería en tiempo real.
// Sirve para mostrar que el puntaje lo calcula el CÓDIGO, no el modelo.
import type { ReactNode } from "react";
import type { Estado } from "../tipos";
import { IconoCalendario, IconoCorreo, IconoDinero, IconoMaletin, IconoUsuario } from "./Iconos";

const ETIQUETAS_ESTADO: Record<string, { texto: string; clase: string }> = {
  nuevo: { texto: "Nuevo", clase: "neutro" },
  en_proceso: { texto: "En evaluación", clase: "azul" },
  apto: { texto: "Apto", clase: "verde" },
  no_apto: { texto: "No cumple", clase: "rojo" },
  entrevista_agendada: { texto: "Entrevista agendada", clase: "verde" },
};

const pesos = (n: number) =>
  n.toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

const fecha = (iso: string) =>
  new Date(iso).toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "full", timeStyle: "short" });

// Iniciales para el avatar: "Mariana Torres" → "MT".
const iniciales = (nombre: string | null) =>
  (nombre ?? "?").split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

// Color según el puntaje (60 es el corte para ser apto).
const tono = (p: number) => (p >= 60 ? "verde" : p >= 35 ? "ambar" : "rojo");

// "Obligatorias: 3/4" → { nombre: "Obligatorias", valor: "3/4", fraccion: 0.75 }
function leerDetalle(d: string) {
  const [nombre, resto = ""] = d.split(/:\s*/, 2);
  const m = resto.match(/^(\d+)\/(\d+)$/);
  return { nombre, valor: resto, fraccion: m ? Number(m[1]) / Number(m[2]) : null };
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="seccion">
      <h3>{titulo}</h3>
      {children}
    </section>
  );
}

interface Props {
  estado: Estado | null;
}

export function PanelCandidato({ estado }: Props) {
  if (!estado) {
    return (
      <aside className="panel">
        <p className="panel__cargando">Selecciona un candidato de la lista.</p>
      </aside>
    );
  }

  const { candidato: c, evaluacion: ev, entrevista, conversacion } = estado;
  const etiqueta = ETIQUETAS_ESTADO[c.estado] ?? ETIQUETAS_ESTADO.nuevo;

  const datos: { icono: ReactNode; nombre: string; valor: string | null }[] = [
    { icono: <IconoUsuario />, nombre: "Nombre", valor: c.nombre },
    { icono: <IconoCorreo />, nombre: "Correo", valor: c.email },
    { icono: <IconoMaletin />, nombre: "Experiencia", valor: c.anos_experiencia === null ? null : `${c.anos_experiencia} año(s)` },
    { icono: <IconoDinero />, nombre: "Aspiración", valor: c.expectativa_salarial === null ? null : pesos(c.expectativa_salarial) },
  ];

  return (
    <aside className="panel" aria-label="Ficha del candidato">
      <div className="ficha">
        <div className="ficha__avatar">{iniciales(c.nombre)}</div>
        <div className="ficha__nombre">
          <strong>{c.nombre ?? "Candidato sin nombre"}</strong>
          <span>ID #{c.id} · {c.telefono}</span>
        </div>
      </div>
      <div className="panel__etiquetas">
        <span className={`estado estado--${etiqueta.clase}`}>{etiqueta.texto}</span>
        {conversacion.estado === "escalada" && <span className="estado estado--ambar">Con reclutador</span>}
      </div>

      <Seccion titulo="Evaluación">
        <div className="puntaje">
          <div className="puntaje__cifra">
            <strong className={`texto--${tono(ev.puntaje)}`}>{ev.puntaje}</strong>
            <span>/ 100</span>
          </div>
          <div className="barra" role="progressbar" aria-valuenow={ev.puntaje} aria-valuemin={0} aria-valuemax={100}>
            <div className={`barra__relleno fondo--${tono(ev.puntaje)}`} style={{ width: `${ev.puntaje}%` }} />
            <div className="barra__corte" style={{ left: "60%" }} title="Puntaje mínimo: 60" />
          </div>
          <span className="puntaje__leyenda">Mínimo para avanzar: 60</span>
        </div>
        <table className="criterios">
          <tbody>
            {ev.detalle.map((d) => {
              const { nombre, valor, fraccion } = leerDetalle(d);
              return (
                <tr key={d}>
                  <th scope="row">{nombre}</th>
                  <td>
                    {fraccion !== null && (
                      <span className="mini-barra"><span style={{ width: `${fraccion * 100}%` }} /></span>
                    )}
                  </td>
                  <td className="criterios__valor">{valor}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="nota">Calculado con reglas fijas en el código (evaluacion.ts). El modelo de IA no asigna el puntaje.</p>
      </Seccion>

      {entrevista && (
        <div className="entrevista">
          <IconoCalendario width={18} height={18} />
          <div>
            <span>Entrevista programada</span>
            <strong>{fecha(entrevista)}</strong>
          </div>
        </div>
      )}

      <Seccion titulo="Información del candidato">
        <dl className="datos">
          {datos.map((d) => (
            <div key={d.nombre} className="datos__fila">
              <dt>{d.icono}{d.nombre}</dt>
              <dd className={d.valor ? "" : "vacio"}>{d.valor ?? "Pendiente"}</dd>
            </div>
          ))}
        </dl>
      </Seccion>

      <Seccion titulo="Habilidades">
        {c.habilidades.length === 0 ? (
          <p className="vacio">Pendiente</p>
        ) : (
          <div className="etiquetas">
            {c.habilidades.map((h) => <span key={h}>{h}</span>)}
          </div>
        )}
      </Seccion>

      {ev.faltantes.length > 0 && (
        <Seccion titulo="Información pendiente">
          <ul className="pendientes">
            {ev.faltantes.map((f) => <li key={f}>{f}</li>)}
          </ul>
        </Seccion>
      )}

    </aside>
  );
}
