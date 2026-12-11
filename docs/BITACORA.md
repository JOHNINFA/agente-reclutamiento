# Bitácora del proyecto

## 2026-12-11: Sofía funcionando de punta a punta y en GitHub

### Lo que se hizo

**1. Puesta en marcha (primera vez en real)**
- Se creó en PostgreSQL el usuario `john` y la base `agente_reclutamiento`.
- Se llenó el `.env` con una clave nueva de DeepSeek, porque la de enero ya no era válida, y con la conexión a la base.
- `npm run db:init` creó las tablas. La API (`:3000`) y la web (`:5173`) arrancaron sin errores.

**2. Pruebas como candidato (5 personas distintas) y arreglos**

| Falla encontrada | Arreglo | Archivo |
|---|---|---|
| Rechazaba a quien dijo "TypeScript" y "PostgreSQL" (no sabía que implican JavaScript y SQL) | Tabla `IMPLICA` de habilidades implícitas | `src/agente/evaluacion.ts` |
| Descartaba sin preguntar por las habilidades faltantes | Regla nueva en el prompt: preguntar una vez antes de cerrar y no insistir si ya es apto | `src/agente/prompt.ts` |
| Nadie podía agendar: los horarios eran fechas fijas ya pasadas | `horariosEntrevista()`: próximos 3 días hábiles a las 9, 11 y 15 h (Colombia) | `src/vacante.ts` |
| Mensaje duplicado si la API de la IA fallaba | El mensaje del candidato se guarda después de la primera respuesta del modelo | `src/agente/agente.ts` |
| Prometía "te llegará un correo" (el sistema no envía correos) | Regla en el prompt: no prometer lo que el sistema no hace | `src/agente/prompt.ts` |
| Se veían los `**asteriscos**` | Negrita sin `innerHTML` (seguro) | `web/src/componentes/Chat.tsx` |

También se comprobó que no entrega su prompt cuando se lo piden, que escala a una persona cuando el candidato lo pide y que no ofrece horarios ya ocupados. Se agregaron 2 tests, para 7/7 en total.

**3. Interfaz nueva con dos vistas**
- Estilo de software empresarial (ATS): paleta sobria, íconos SVG propios y modo oscuro.
- `#/`: inicio para elegir lado.
- `#/candidato`: un celular dibujado con el chat. Cada visitante recibe un número al azar guardado en el navegador, y el botón "Empezar como otra persona" crea uno nuevo.
- `#/reclutador`: indicadores, lista con búsqueda y filtros, la conversación en solo lectura y la ficha con el puntaje. Se refresca cada 3 s.
- Backend nuevo: `GET /api/candidatos`. `/api/estado` ahora trae el historial completo del candidato.

**4. Subido a GitHub**
- https://github.com/JOHNINFA/agente-reclutamiento (público, rama `main`), con README actualizado y capturas en `docs/capturas/`.
- El `.env` **no** se sube (está en `.gitignore`).

---

### Cómo arrancar mañana

```bash
cd ~/Escritorio/agente-reclutamiento
npm run api      # terminal 1 → API en http://localhost:3000
npm run web      # terminal 2 → abre http://localhost:5173
npm test         # opcional: 7 pruebas
```

Si la API dice `Authentication Fails`, la clave de DeepSeek venció o no hay saldo: se renueva en https://platform.deepseek.com y se pega en `.env`.

---

### Lo que sigue

**Día 2: WhatsApp de verdad (WhatsApp Cloud API de Meta)**
1. Crear la app en https://developers.facebook.com → producto **WhatsApp** → número de prueba gratis. Agregar el número personal como destinatario de prueba.
2. Guardar en `.env`: `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_ID`, `WHATSAPP_VERIFY_TOKEN` (solo en `.env`, nunca en el chat ni en GitHub).
3. Código:
   - `GET /webhook`: verificación de Meta (devolver `hub.challenge` si el token coincide).
   - `POST /webhook`: recibir el mensaje → `responder()` (el mismo agente) → enviar la respuesta por la API de Meta.
   - **Idempotencia**: Meta puede reenviar el mismo mensaje; guardar el ID y no procesarlo dos veces.
   - **Ventana de 24 h**: solo se puede escribir libremente si el candidato escribió en las últimas 24 h.
   - Canal `whatsapp` en la tabla `conversaciones` (ya existe en el esquema).
4. Exponer el servidor local a internet para que Meta lo alcance: túnel con `cloudflared` o `ngrok`.

**Día 3: evaluaciones automáticas**
- Unas 10 conversaciones de prueba (buen candidato, sin habilidades, salario alto, se sale del tema, intenta sacar el prompt, pide una persona…) y un script que verifique el resultado esperado: estado final, si agendó, si escaló.
- Ya hay una base en el script de personas que se usó hoy.

**Mejoras pendientes**
- Que el reclutador pueda **responder y tomar** una conversación escalada desde su panel.
- Los datos de prueba de hoy (Laura, Mariana, Juan…) siguen en la base; se pueden borrar antes de una demo.
