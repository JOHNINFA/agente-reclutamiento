// Las llamadas al backend. Si algo falla, lanzamos un Error con un
// mensaje que se pueda mostrar en pantalla.
import type { Estado, ResumenCandidato } from "./tipos";

const SIN_API = "No hay conexión con la API. ¿Está corriendo «npm run api» en otra terminal?";

async function pedir<T>(url: string, opciones?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { ...opciones, headers: { "Content-Type": "application/json" } });
  } catch {
    throw new Error(SIN_API);
  }
  // 502/504: el proxy de Vite no encontró el backend.
  if (res.status === 502 || res.status === 504) throw new Error(SIN_API);
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(datos.error ?? `Error ${res.status}`);
  return datos as T;
}

export const obtenerEstado = (telefono: string) =>
  pedir<Estado>(`/api/estado?telefono=${encodeURIComponent(telefono)}`);

export const enviarMensaje = (telefono: string, texto: string) =>
  pedir<{ respuesta: string; herramientas: string[]; estado: Estado }>("/api/mensaje", {
    method: "POST",
    body: JSON.stringify({ telefono, texto }),
  });

export const nuevaConversacion = (telefono: string) =>
  pedir<Estado>("/api/nueva", { method: "POST", body: JSON.stringify({ telefono }) });

export const listarCandidatos = () => pedir<ResumenCandidato[]>("/api/candidatos");
