// Lee la configuración desde el archivo .env y falla rápido si falta algo.
import "dotenv/config";

function requerida(nombre: string): string {
  const valor = process.env[nombre];
  if (!valor) {
    throw new Error(`Falta la variable ${nombre} en el archivo .env (mira .env.example)`);
  }
  return valor;
}

export const config = {
  databaseUrl: requerida("DATABASE_URL"),
  apiKey: requerida("DEEPSEEK_API_KEY"),
  // DeepSeek usa el mismo formato que la API de OpenAI, así que basta con
  // cambiar la URL base. Con otra URL y otro modelo funciona con cualquier
  // proveedor compatible (OpenAI, Groq, etc.) sin tocar el código.
  baseURL: process.env.LLM_BASE_URL ?? "https://api.deepseek.com",
  modelo: process.env.LLM_MODEL ?? "deepseek-chat",
  // Máximo de vueltas modelo -> herramienta -> modelo por cada mensaje del candidato.
  // Evita que un error deje al agente en un ciclo infinito (y gastando dinero).
  maxVueltas: 8,
};
