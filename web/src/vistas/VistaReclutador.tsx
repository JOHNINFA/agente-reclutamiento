// Lo que ve el equipo de reclutamiento: todos los candidatos, en vivo.
// Izquierda: la lista con filtros. Centro: la conversación. Derecha: la ficha.
import { useEffect, useMemo, useState } from "react";
import { listarCandidatos, obtenerEstado } from "../api";
import type { Estado, ResumenCandidato } from "../tipos";
import { Chat } from "../componentes/Chat";
import { PanelCandidato } from "../componentes/PanelCandidato";
import { IconoCalendario, IconoCheck, IconoPersona, IconoUsuario } from "../componentes/Iconos";

// Cada cuánto se pide la información de nuevo (así se ve "en vivo").
const REFRESCO_MS = 3000;

type Filtro = "todos" | "aptos" | "evaluacion" | "no_cumple" | "escalados";

const FILTROS: { id: Filtro; texto: string; cumple: (c: ResumenCandidato) => boolean }[] = [
  { id: "todos", texto: "Todos", cumple: () => true },
  { id: "aptos", texto: "Aptos", cumple: (c) => c.estado === "apto" || c.estado === "entrevista_agendada" },
  { id: "evaluacion", texto: "En evaluación", cumple: (c) => c.estado === "nuevo" || c.estado === "en_proceso" },
  { id: "no_cumple", texto: "No cumplen", cumple: (c) => c.estado === "no_apto" },
  { id: "escalados", texto: "Requieren atención", cumple: (c) => c.conversacion_estado === "escalada" },
];

const ESTADOS: Record<string, { texto: string; clase: string }> = {
  nuevo: { texto: "Nuevo", clase: "neutro" },
  en_proceso: { texto: "En evaluación", clase: "azul" },
  apto: { texto: "Apto", clase: "verde" },
  no_apto: { texto: "No cumple", clase: "rojo" },
  entrevista_agendada: { texto: "Entrevista", clase: "verde" },
};

// "hace 3 min", "hace 2 h"…
function haceCuanto(iso: string | null) {
  if (!iso) return "";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "ahora";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `hace ${h} h` : `hace ${Math.round(h / 24)} d`;
}

const tono = (p: number) => (p >= 60 ? "verde" : p >= 35 ? "ambar" : "rojo");

export function VistaReclutador() {
  const [lista, setLista] = useState<ResumenCandidato[]>([]);
  const [seleccionado, setSeleccionado] = useState<string | null>(null);
  const [detalle, setDetalle] = useState<Estado | null>(null);
  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);

  // La lista se refresca sola cada pocos segundos.
  useEffect(() => {
    let activo = true;
    const cargar = () =>
      listarCandidatos()
        .then((l) => {
          if (!activo) return;
          setLista(l);
          setError(null);
          // Si no hay nadie seleccionado, abrimos el más reciente.
          setSeleccionado((s) => s ?? l[0]?.telefono ?? null);
        })
        .catch((e: Error) => activo && setError(e.message));
    cargar();
    const intervalo = setInterval(cargar, REFRESCO_MS);
    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, []);

  // El detalle del candidato abierto también se refresca: así se ve la conversación avanzar.
  useEffect(() => {
    if (!seleccionado) return;
    let activo = true;
    const cargar = () => obtenerEstado(seleccionado).then((e) => activo && setDetalle(e)).catch(() => {});
    cargar();
    const intervalo = setInterval(cargar, REFRESCO_MS);
    return () => {
      activo = false;
      clearInterval(intervalo);
    };
  }, [seleccionado]);

  const visibles = useMemo(() => {
    const regla = FILTROS.find((f) => f.id === filtro)!;
    const q = busqueda.trim().toLowerCase();
    return lista.filter(
      (c) => regla.cumple(c) && (!q || `${c.nombre ?? ""} ${c.email ?? ""} ${c.telefono}`.toLowerCase().includes(q)),
    );
  }, [lista, filtro, busqueda]);

  const indicadores = [
    { texto: "Candidatos", valor: lista.length, icono: <IconoUsuario /> },
    { texto: "Aptos", valor: lista.filter(FILTROS[1].cumple).length, icono: <IconoCheck /> },
    { texto: "Entrevistas", valor: lista.filter((c) => c.entrevista).length, icono: <IconoCalendario /> },
    { texto: "Requieren atención", valor: lista.filter(FILTROS[4].cumple).length, icono: <IconoPersona />, alerta: true },
  ];

  // Si el candidato abierto ya no está en el detalle (cambió), mostramos su nombre de la lista.
  const actual = lista.find((c) => c.telefono === seleccionado);

  return (
    <main className="vista-reclutador">
      <div className="indicadores">
        {indicadores.map((i) => (
          <div key={i.texto} className={`indicador ${i.alerta && i.valor > 0 ? "indicador--alerta" : ""}`}>
            <span className="indicador__icono">{i.icono}</span>
            <div>
              <strong>{i.valor}</strong>
              <span>{i.texto}</span>
            </div>
          </div>
        ))}
      </div>

      {error && <div className="aviso aviso--error">{error}</div>}

      <div className="reclutador">
        <section className="lista" aria-label="Candidatos">
          <div className="lista__herramientas">
            <input
              type="search"
              placeholder="Buscar por nombre, correo o número…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar candidato"
            />
            <div className="filtros" role="tablist">
              {FILTROS.map((f) => (
                <button
                  key={f.id}
                  role="tab"
                  aria-selected={filtro === f.id}
                  className={filtro === f.id ? "activo" : ""}
                  onClick={() => setFiltro(f.id)}
                >
                  {f.texto}
                </button>
              ))}
            </div>
          </div>

          <ul className="lista__filas">
            {visibles.length === 0 && <li className="lista__vacia">No hay candidatos con este filtro.</li>}
            {visibles.map((c) => {
              const est = ESTADOS[c.estado] ?? ESTADOS.nuevo;
              return (
                <li key={c.id}>
                  <button
                    className={`fila-candidato ${seleccionado === c.telefono ? "fila-candidato--activa" : ""}`}
                    onClick={() => setSeleccionado(c.telefono)}
                  >
                    <span className="fila-candidato__avatar">
                      {(c.nombre ?? "?").split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("")}
                    </span>
                    <span className="fila-candidato__info">
                      <strong>{c.nombre ?? "Sin nombre"}</strong>
                      <span>
                        <span className={`estado estado--${est.clase}`}>{est.texto}</span>
                        {c.conversacion_estado === "escalada" && <span className="estado estado--ambar">Atención</span>}
                      </span>
                    </span>
                    <span className="fila-candidato__lado">
                      <strong className={`texto--${tono(c.puntaje ?? 0)}`}>{c.puntaje ?? 0}</strong>
                      <span>{haceCuanto(c.ultimo_mensaje)}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <Chat
          mensajes={detalle?.mensajes ?? []}
          escalada={detalle?.conversacion.estado === "escalada"}
          nombreCandidato={detalle?.candidato.nombre ?? actual?.nombre}
        />

        <PanelCandidato estado={detalle} />
      </div>
    </main>
  );
}
