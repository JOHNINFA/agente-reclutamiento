// Portada: elegir desde qué lado ver el sistema.
import { IconoChat, IconoMaletin } from "../componentes/Iconos";

export function Inicio() {
  return (
    <main className="inicio">
      <div className="inicio__texto">
        <span className="inicio__etiqueta">Demo · Agente de reclutamiento con IA</span>
        <h1>Sofía entrevista candidatos por chat y agenda a los que cumplen</h1>
        <p>
          La IA conversa y recopila los datos. El puntaje y la decisión los calcula el código con reglas fijas, y todo
          queda guardado en PostgreSQL. Elige un lado para probarlo.
        </p>
      </div>

      <div className="inicio__opciones">
        <a href="#/candidato" className="opcion">
          <span className="opcion__icono"><IconoChat width={22} height={22} /></span>
          <strong>Soy candidato</strong>
          <span>Habla con Sofía como si hubieras visto la vacante en WhatsApp.</span>
          <span className="opcion__ir">Abrir chat →</span>
        </a>
        <a href="#/reclutador" className="opcion">
          <span className="opcion__icono"><IconoMaletin width={22} height={22} /></span>
          <strong>Soy reclutador</strong>
          <span>Ve en vivo a todos los candidatos, su puntaje, la conversación y las entrevistas.</span>
          <span className="opcion__ir">Abrir panel →</span>
        </a>
      </div>
      <p className="inicio__consejo">
        Consejo: abre las dos vistas en pestañas distintas, una al lado de la otra. Lo que escribas como candidato aparece en el panel del
        reclutador en segundos.
      </p>
    </main>
  );
}
