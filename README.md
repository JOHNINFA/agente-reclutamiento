# Agente de reclutamiento con IA

Agente conversacional que **entrevista candidatos por WhatsApp**: conversa con ellos, recoge sus datos, decide si encajan con la vacante y les agenda una entrevista con el equipo. Si no sabe algo, pasa la conversación a una persona.

Construido con **TypeScript, Node.js, PostgreSQL y DeepSeek (tool calling)**, usando el SDK de OpenAI. Al ser compatible con la API de OpenAI, se puede cambiar de proveedor solo con variables de entorno.

## Pantallas

La interfaz web (React + Vite) tiene dos vistas que corren sobre el mismo agente:

**Reclutador:** lista de candidatos con búsqueda y filtros, indicadores, la conversación en vivo y la ficha con el puntaje y la entrevista agendada.

![Vista del reclutador](docs/capturas/reclutador.png)

**Candidato:** el chat con Sofía, como lo viviría quien busca empleo en WhatsApp.

![Vista del candidato](docs/capturas/candidato.png)

## Cómo funciona

```mermaid
sequenceDiagram
    participant C as Candidato
    participant A as Agente (Node.js)
    participant L as DeepSeek (LLM)
    participant DB as PostgreSQL

    C->>A: "Hola, vi la vacante"
    A->>DB: guarda el mensaje y carga el historial
    A->>L: historial + instrucciones + herramientas
    L-->>A: tool_calls: guardar_datos_candidato
    A->>DB: guarda los datos
    A->>A: calcula el puntaje (código, no IA)
    A->>L: mensaje tool: {puntaje, apto, faltantes}
    L-->>A: "¡Gracias! ¿Cuál es tu correo?"
    A->>DB: guarda la respuesta
    A-->>C: "¡Gracias! ¿Cuál es tu correo?"
```

### Decisiones de diseño

| Decisión | Por qué |
|---|---|
| **El modelo conversa, el código decide.** El puntaje y la regla de apto/no apto están en [`evaluacion.ts`](src/agente/evaluacion.ts) | Es igual para todos los candidatos, se prueba con tests y se puede explicar |
| **Doble control en las herramientas.** `agendar_entrevista` vuelve a verificar que el candidato sea apto y que el horario exista | Aunque el modelo se equivoque, el sistema no agenda algo inválido |
| **Los IDs los pone el código, no el modelo** | Un candidato no puede pedirle al agente que modifique datos de otra persona |
| **Parámetros validados con Zod** antes de ejecutar | Lo que propone el modelo es una entrada no confiable |
| **Proveedor de LLM intercambiable** (formato OpenAI: DeepSeek, OpenAI, Groq…) | Cambiar de modelo es cambiar dos variables de entorno, no el código |
| **Historial completo en PostgreSQL (JSONB)** | La conversación sobrevive a reinicios y se puede revisar para mejorar el agente |
| **Límite de vueltas y escalado a humano** | Si algo sale mal, lo atiende una persona en vez de quedarse en un ciclo |
| **UNIQUE + transacción al agendar** | Dos candidatos no pueden quedar en el mismo horario |

## Estructura

```
src/
├── config.ts               variables de entorno
├── vacante.ts              datos de la vacante (en producción vendrían del ATS)
├── servidor.ts             API HTTP (la usa la interfaz web; aquí llegará el webhook de WhatsApp)
├── chat-cli.ts             chat por terminal para probar
├── agente/
│   ├── agente.ts           el ciclo del agente (agent loop)
│   ├── herramientas.ts     tools: definición, validación y ejecución
│   ├── evaluacion.ts       lógica de decisión (puntaje)
│   └── prompt.ts           instrucciones del agente
└── db/
    ├── schema.sql          tablas
    ├── repositorio.ts      consultas SQL
    └── pool.ts / init.ts
tests/                      pruebas de la lógica de decisión
web/                        interfaz web: React + Vite + TypeScript
└── src/
    ├── App.tsx             rutas: #/ inicio, #/candidato, #/reclutador
    ├── vistas/             Inicio, VistaCandidato (celular) y VistaReclutador (panel)
    └── componentes/        Chat, PanelCandidato (ficha y puntaje) e Iconos
```

## Cómo correrlo

Requisitos: Node.js 20+, PostgreSQL y una clave de la API de DeepSeek.

```bash
npm install
cp .env.example .env        # y llena DEEPSEEK_API_KEY y DATABASE_URL
npm run db:init             # crea las tablas
npm test                    # pruebas de la lógica de decisión
npm run chat                # opción 1: chat por terminal

# opción 2: interfaz web (dos terminales)
npm --prefix web install    # solo la primera vez
npm run api                 # terminal 1: API en http://localhost:3000
npm run web                 # terminal 2: abre http://localhost:5173
```

Para ver el sistema completo, abre `#/candidato` y `#/reclutador` en dos pestañas: lo que escribas como candidato aparece en el panel del reclutador en segundos.

## Hoja de ruta

- [x] Agente con tool calling, PostgreSQL y chat por terminal
- [x] Interfaz web en React: vista del candidato y panel del reclutador en vivo
- [x] Horarios de entrevista dinámicos (próximos días hábiles) y sin cruces
- [ ] Webhook de WhatsApp Cloud API (mensajes duplicados, ventana de 24 horas)
- [ ] Evaluaciones automáticas del agente con conversaciones de prueba
- [ ] Que el reclutador pueda responder y tomar las conversaciones escaladas
