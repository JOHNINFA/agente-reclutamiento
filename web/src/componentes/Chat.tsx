// La ventana de conversación: cabecera de Sofía, mensajes, "escribiendo…",
// respuestas rápidas para probar la demo y caja de texto.
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { MensajeChat } from "../tipos";
import { IconoAlerta, IconoCalendario, IconoCheck, IconoChat, IconoEnviar, IconoGuardar, IconoPersona } from "./Iconos";

// Cada herramienta del agente con su ícono y un nombre legible.
const HERRAMIENTAS: Record<string, { texto: string; icono: ReactNode }> = {
  guardar_datos_candidato: { texto: "Datos guardados", icono: <IconoGuardar width={12} height={12} /> },
  consultar_horarios_entrevista: { texto: "Horarios consultados", icono: <IconoCalendario width={12} height={12} /> },
  agendar_entrevista: { texto: "Entrevista agendada", icono: <IconoCheck width={12} height={12} /> },
  escalar_a_humano: { texto: "Transferido a reclutador", icono: <IconoPersona width={12} height={12} /> },
};

// Frases de ejemplo: con un clic se prueba la demo sin escribir.
const SUGERENCIAS = ["Hola, vi la vacante de desarrollador", "¿Cuál es el salario y la modalidad?", "Quiero hablar con una persona"];

// El modelo a veces escribe **negrita** como en WhatsApp/Markdown.
// La mostramos en negrita sin usar innerHTML (así no se puede inyectar HTML).
function conNegrita(texto: string) {
  return texto.split(/\*\*(.+?)\*\*/g).map((parte, i) => (i % 2 === 1 ? <strong key={i}>{parte}</strong> : parte));
}

interface Props {
  mensajes: MensajeChat[];
  escribiendo?: boolean;
  escalada: boolean;
  error?: string | null;
  // Sin onEnviar, el chat es de SOLO LECTURA: así lo ve el reclutador.
  onEnviar?: (texto: string) => void;
  nombreCandidato?: string | null;
}

export function Chat({ mensajes, escribiendo = false, escalada, error = null, onEnviar, nombreCandidato }: Props) {
  const soloLectura = !onEnviar;
  const [texto, setTexto] = useState("");
  const cajaRef = useRef<HTMLDivElement>(null);
  const entradaRef = useRef<HTMLInputElement>(null);

  // Cada vez que llega un mensaje, bajamos la caja de mensajes hasta el final.
  // Movemos solo la caja (scrollTo), no toda la página: scrollIntoView también
  // desplazaba la página entera en el celular.
  useEffect(() => {
    const caja = cajaRef.current;
    caja?.scrollTo({ top: caja.scrollHeight, behavior: "smooth" });
  }, [mensajes, escribiendo]);

  // Al terminar de responder Sofía, el cursor vuelve a la caja de texto.
  useEffect(() => {
    if (!escribiendo) entradaRef.current?.focus();
  }, [escribiendo]);

  function mandar(t: string) {
    const limpio = t.trim();
    if (!limpio || escribiendo || escalada || !onEnviar) return;
    onEnviar(limpio);
    setTexto("");
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    mandar(texto);
  }

  return (
    <section className="chat" aria-label="Conversación con Sofía">
      <header className="chat__cabecera">
        <div className="avatar">
          SO<span className="avatar__estado" aria-hidden />
        </div>
        <div className="chat__titulo">
          <strong>{soloLectura ? "Transcripción" : "Sofía"}</strong>
          <span>
            {soloLectura
              ? `Sofía con ${nombreCandidato ?? "el candidato"} · se actualiza en vivo`
              : escribiendo
                ? "Escribiendo…"
                : "Asistente de reclutamiento · En línea"}
          </span>
        </div>
        <span className="insignia">{soloLectura ? "Solo lectura" : "WhatsApp (simulado)"}</span>
      </header>

      <div className="chat__mensajes" ref={cajaRef}>
        {mensajes.length === 0 && (
          <div className="chat__vacio">
            <div className="chat__vacio-icono"><IconoChat width={22} height={22} /></div>
            <h3>Sin mensajes todavía</h3>
            <p>
              {soloLectura
                ? "Esta conversación todavía no tiene mensajes."
                : "Cuéntale a Sofía que te interesa la vacante. Te hará unas preguntas y, si tu perfil cumple, agendará tu entrevista."}
            </p>
          </div>
        )}

        {mensajes.map((m, i) => (
          <div key={i} className={`fila fila--${m.de}`}>
            <span className="fila__autor">{m.de === "sofia" ? "Sofía" : "Candidato"}</span>
            <div className={`burbuja burbuja--${m.de}`}>
              <p>{conNegrita(m.texto)}</p>
            </div>
            {m.herramientas && m.herramientas.length > 0 && (
              <div className="acciones">
                {m.herramientas.map((h, j) => {
                  const info = HERRAMIENTAS[h];
                  return (
                    <span key={j} className="accion">
                      {info?.icono}
                      {info?.texto ?? h}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        ))}

        {escribiendo && (
          <div className="fila fila--sofia">
            <span className="fila__autor">Sofía</span>
            <div className="burbuja burbuja--sofia burbuja--escribiendo" aria-label="Sofía está escribiendo">
              <span />
              <span />
              <span />
            </div>
          </div>
        )}
      </div>

      {error && (
        <div className="aviso aviso--error"><IconoAlerta /> {error}</div>
      )}
      {escalada && (
        <div className="aviso aviso--info"><IconoPersona /> La conversación fue transferida a un reclutador. Sofía ya no responde.</div>
      )}

      {!soloLectura && mensajes.length === 0 && !escalada && (
        <div className="sugerencias" aria-label="Mensajes de ejemplo">
          {SUGERENCIAS.map((s) => (
            <button key={s} type="button" onClick={() => mandar(s)} disabled={escribiendo}>
              {s}
            </button>
          ))}
        </div>
      )}

      {!soloLectura && (
      <form className="chat__entrada" onSubmit={enviar}>
        <input
          ref={entradaRef}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={escalada ? "Conversación transferida" : "Escribe un mensaje…"}
          aria-label="Mensaje"
          maxLength={2000}
          disabled={escribiendo || escalada}
        />
        <button type="submit" disabled={escribiendo || escalada || !texto.trim()}>
          <IconoEnviar /> Enviar
        </button>
      </form>
      )}
    </section>
  );
}
