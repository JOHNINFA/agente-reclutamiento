-- Esquema de la base de datos del agente de reclutamiento.
-- Se puede correr varias veces sin romper nada (IF NOT EXISTS).

-- Una fila por persona que escribe. El teléfono es su identificador en WhatsApp.
CREATE TABLE IF NOT EXISTS candidatos (
  id                    SERIAL PRIMARY KEY,
  telefono              TEXT UNIQUE NOT NULL,
  nombre                TEXT,
  email                 TEXT,
  anos_experiencia      INTEGER,
  habilidades           TEXT[] NOT NULL DEFAULT '{}',
  expectativa_salarial  INTEGER,            -- en COP mensuales
  puntaje               INTEGER,            -- 0 a 100, lo calcula el código, no el modelo
  estado                TEXT NOT NULL DEFAULT 'nuevo'
                        CHECK (estado IN ('nuevo', 'en_proceso', 'apto', 'no_apto', 'entrevista_agendada')),
  creado_en             TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Una conversación por canal. Si se escala a un humano, el agente deja de responder.
CREATE TABLE IF NOT EXISTS conversaciones (
  id               SERIAL PRIMARY KEY,
  candidato_id     INTEGER NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
  canal            TEXT NOT NULL DEFAULT 'cli' CHECK (canal IN ('cli', 'whatsapp')),
  estado           TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'escalada', 'cerrada')),
  motivo_escalado  TEXT,
  creada_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cada mensaje tal como lo usa la API (texto, llamadas a herramientas y sus
-- resultados). Se guarda completo en JSONB para devolverlo igual en el siguiente turno.
CREATE TABLE IF NOT EXISTS mensajes (
  id               BIGSERIAL PRIMARY KEY,
  conversacion_id  INTEGER NOT NULL REFERENCES conversaciones(id) ON DELETE CASCADE,
  rol              TEXT NOT NULL CHECK (rol IN ('user', 'assistant', 'tool')),
  contenido        JSONB NOT NULL,
  creado_en        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_mensajes_conversacion ON mensajes (conversacion_id, id);

-- Una entrevista por candidato. UNIQUE en el horario evita que dos personas
-- queden en la misma hora aunque escriban al mismo tiempo.
CREATE TABLE IF NOT EXISTS entrevistas (
  id            SERIAL PRIMARY KEY,
  candidato_id  INTEGER UNIQUE NOT NULL REFERENCES candidatos(id) ON DELETE CASCADE,
  fecha_hora    TIMESTAMPTZ UNIQUE NOT NULL,
  creada_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);
