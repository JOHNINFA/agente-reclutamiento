// La aplicación tiene 3 pantallas y App decide cuál mostrar según la dirección:
//   #/            → Inicio (elegir lado)
//   #/candidato   → lo que ve quien busca empleo (el chat)
//   #/reclutador  → lo que ve la empresa (lista, conversación y ficha)
// Usamos el "#" de la URL (hash) para no instalar un router: con 3 rutas basta.
import { useEffect, useState } from "react";
import { Inicio } from "./vistas/Inicio";
import { VistaCandidato } from "./vistas/VistaCandidato";
import { VistaReclutador } from "./vistas/VistaReclutador";

type Ruta = "inicio" | "candidato" | "reclutador";

const leerRuta = (): Ruta => {
  const h = window.location.hash.replace(/^#\/?/, "");
  return h === "candidato" || h === "reclutador" ? h : "inicio";
};

export default function App() {
  const [ruta, setRuta] = useState<Ruta>(leerRuta);

  // Cuando cambia el # (clic en un enlace o botón atrás), cambiamos de pantalla.
  useEffect(() => {
    const alCambiar = () => setRuta(leerRuta());
    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);

  return (
    <div className="pagina">
      <header className="barra-app">
        <a href="#/" className="marca">
          <span className="marca__logo">TL</span>
          <strong>TalentLab</strong>
          <span className="marca__producto">Recruit</span>
        </a>
        <nav className="pestanas" aria-label="Vistas">
          <a href="#/candidato" className={ruta === "candidato" ? "activa" : ""}>Candidato</a>
          <a href="#/reclutador" className={ruta === "reclutador" ? "activa" : ""}>Reclutador</a>
        </nav>
        <div className="barra-app__meta">
          <span className="meta">Desarrollador/a Junior de Agentes de IA</span>
          <span className="en-vivo"><span aria-hidden />Agente activo</span>
        </div>
      </header>

      {ruta === "inicio" && <Inicio />}
      {ruta === "candidato" && <VistaCandidato />}
      {ruta === "reclutador" && <VistaReclutador />}
    </div>
  );
}
