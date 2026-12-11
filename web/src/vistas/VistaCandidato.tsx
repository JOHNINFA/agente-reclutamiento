// Lo que vive quien busca empleo: un celular con el chat de Sofía.
// En producción esto sería WhatsApp; aquí lo simulamos en la web.
import { useEffect, useState } from "react";
import { enviarMensaje, obtenerEstado } from "../api";
import type { MensajeChat } from "../tipos";
import { Chat } from "../componentes/Chat";
import { IconoReiniciar } from "../componentes/Iconos";

const CLAVE = "sofia-telefono";

// Cada visitante es un candidato distinto: le damos un "número" al azar.
const numeroNuevo = () => `cand-${Math.random().toString(36).slice(2, 8)}`;

// Lo guardamos en el navegador para que, al recargar, siga la misma conversación.
// try/catch: en modo incógnito o con el almacenamiento bloqueado, localStorage falla.
function numeroGuardado() {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado) return guardado;
    const nuevo = numeroNuevo();
    localStorage.setItem(CLAVE, nuevo);
    return nuevo;
  } catch {
    return numeroNuevo();
  }
}

export function VistaCandidato() {
  const [telefono, setTelefono] = useState(numeroGuardado);
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [escalada, setEscalada] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al abrir (o al empezar como otra persona) cargamos lo que ya exista.
  useEffect(() => {
    let cancelado = false;
    obtenerEstado(telefono)
      .then((e) => {
        if (cancelado) return;
        setMensajes(e.mensajes);
        setEscalada(e.conversacion.estado === "escalada");
        setError(null);
      })
      .catch((e: Error) => !cancelado && setError(e.message));
    return () => {
      cancelado = true;
    };
  }, [telefono]);

  async function enviar(texto: string) {
    setMensajes((m) => [...m, { de: "candidato", texto }]);
    setEscribiendo(true);
    setError(null);
    try {
      const r = await enviarMensaje(telefono, texto);
      setMensajes((m) => [...m, { de: "sofia", texto: r.respuesta, herramientas: r.herramientas }]);
      setEscalada(r.estado.conversacion.estado === "escalada");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setEscribiendo(false);
    }
  }

  // "Empezar como otra persona": un número nuevo = un candidato nuevo, ficha en blanco.
  function otraPersona() {
    const nuevo = numeroNuevo();
    try {
      localStorage.setItem(CLAVE, nuevo);
    } catch {
      /* sin almacenamiento: igual funciona mientras no se recargue */
    }
    setMensajes([]);
    setEscalada(false);
    setTelefono(nuevo);
  }

  return (
    <main className="vista-candidato">
      <div className="vista-candidato__lado">
        <h1>Vista del candidato</h1>
        <p>
          Así vive el proceso quien busca empleo: le escribe a la empresa por WhatsApp y Sofía le responde al instante, a
          cualquier hora.
        </p>
        <ul className="pasos">
          <li>Cuéntale que viste la vacante.</li>
          <li>Responde sus preguntas: nombre, correo, experiencia, tecnologías y aspiración salarial.</li>
          <li>Si tu perfil cumple, elige un horario y queda agendada tu entrevista.</li>
        </ul>
        <div className="vista-candidato__acciones">
          <button className="boton boton--borde" onClick={otraPersona}>
            <IconoReiniciar /> Empezar como otra persona
          </button>
          <a className="enlace" href="#/reclutador" target="_blank" rel="noreferrer">
            Ver el panel del reclutador ↗
          </a>
        </div>
        <small className="vista-candidato__id">Tu número simulado: {telefono}</small>
      </div>

      <div className="celular">
        <div className="celular__muesca" aria-hidden />
        <Chat mensajes={mensajes} escribiendo={escribiendo} escalada={escalada} error={error} onEnviar={enviar} />
      </div>
    </main>
  );
}
