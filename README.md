# AIthena

**Leer con precisión, calcular entendiendo el porqué y escribir con voz propia para alguien real. En un teléfono, sin internet.**

AIthena es una plataforma para alumnos de secundaria y bachillerato en México que integra español y matemáticas en un mismo ciclo:

**leer → resolver → revisar a la IA → ponerlo en palabras para alguien → reescribir.**

Cada problema de matemáticas es también un ejercicio de comunicación, y cada texto es también un ejercicio de precisión. La IA aparece como algo que se revisa, no como muleta: a veces su respuesta está bien y a veces no, y el alumno decide con una prueba.

Proyecto para el UniconHub Hack «IA contra el rezago educativo» (noviembre de 2026). Licencia MIT.

## El problema

- **PISA 2025, México:** 69.7 % de los alumnos de 15 años quedan bajo el nivel 2 en matemáticas y 50.2 % en lectura (cifras de IMCO e IEEC sobre el informe de la OCDE).
- **Con IA sin guía se aprende menos:** con casi 1,000 bachilleres, quienes practicaron con GPT-4 sin guía sacaron 17 % menos en el examen sin IA ([Bastani y colaboradores, PNAS 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12232635/)).
- **La red no está en el salón:** en 2024-2025, entre las escuelas que reportaron tecnología, tenían internet 41.0 % de las primarias públicas y 56.6 % de las secundarias públicas (SEP). El aparato real es el teléfono: 97.3 % de quienes usan internet entran con uno, y 79.3 % paga prepago (ENDUTIH 2025).

## Los módulos

| Módulo | Qué hace el alumno | Archivos |
|---|---|---|
| **Diagnóstico: «¿Por dónde empiezas tú?»** | Unas 20 preguntas en unos 12 minutos, adaptativas, de matemáticas y de lectura. Al final, un mapa de 16 temas de matemáticas, por dónde empezar y, si aparece, el hueco de lectura (le sale la cuenta sola y no la misma cuenta dentro de un problema con texto); nunca una calificación. El modelo tiene 22 temas: 16 de matemáticas y 6 de lectura | `web/brujula.js`, `web/diagnostico.js`, `web/modelo.js` |
| **Retos integradores** | Tres problemas de regiones de México: el agua del ejido (Comarca Lagunera), el pedido de zapatos (León) y la marea roja (Guaymas). Lee un texto, contesta él primero, revisa la respuesta de una IA, hace sus cuentas, comprueba qué dice exactamente el texto, ve un dibujo interactivo y escribe a alguien que va a decidir con lo que le diga | `web/retos.js`, `web/retos_visual.js`, `web/modulos.js` |
| **Escritura con lector** | Borrador, preguntas de lector sin red, Claude como el destinatario del texto cuando hay red, y revisión obligatoria. Nadie escribe por el alumno | `web/escritura.js`, `web/lector.js`, `servidor/escritura.mjs` |
| **Taller de escritura** | Para quien todavía no llega al texto de un reto: juntar tres ideas en una oración con su causa, una oración precisa con números, un párrafo con datos propios. Ejemplo de otro tema, autoevaluación antes de cualquier retroalimentación y revisión obligatoria | `web/taller.js` |
| **Revisar a la IA** | 114 casos verificados de matemáticas, lógica y lectura: decidir si la IA tiene razón, probarlo con una jugada de verificación y repararla. Ahora con un dibujo por tipo al revelar. Detalle en [docs/revisar-a-la-ia.md](docs/revisar-a-la-ia.md) | `web/motor.js`, `web/app.js`, `web/visual.js`, `banco/` |
| **Docente sin internet** | El alumno muestra un código QR con su avance; el docente lo escanea con la cámara de su teléfono y su tablero propone grupos de trabajo para la siguiente clase | `web/docente.js`, `web/qr.js` |

## Cómo responde a los tres frentes del reto

| Frente | Cómo lo hace AIthena |
|---|---|
| **A. Diagnóstico real** para un docente con 45 alumnos y pocos recursos | Diagnóstico adaptativo de 20 preguntas con un modelo que cabe en el teléfono; el tablero junta a los alumnos por el tema por donde empiezan, sin internet ni servidor |
| **B. IA que enseña a pensar** | La verdad la decide el código; la IA se revisa. Claude solo lee textos libres, como su destinatario: cita literal, pregunta y pide revisar, y un validador rechaza cualquier respuesta que reescriba al alumno |
| **C. Lectura profunda** | Cada reto pide señalar la oración exacta que decide la respuesta; los casos de lectura entrenan el alcance («algunos» no es «todos») y de quién es cada idea |

## El modelo del alumno: estado, no etiquetas

- **Lo que domina:** Elo jerárquico, una habilidad global y una por cada uno de 22 temas con prerrequisitos (Pelánek 2016). Arranca sin datos y corre en el teléfono.
- **Lo que olvida:** una vida media por tema; lo que se acerca al olvido vuelve como repaso.
- **El estado del día:** un detector de caídas (CUSUM) sobre las respuestas del propio alumno. Una alarma solo dispara una verificación con temas que ya domina; un mal día no le baja el nivel.
- **El hueco de lectura:** el diagnóstico pregunta la misma cuenta con y sin texto; si sale la cuenta y no el problema verbal, el mapa lo dice.

**Lo que AIthena no hace:**
- diagnosticar memoria de trabajo, funciones ejecutivas, TDAH, trastornos del lenguaje ni pobreza;
- preguntar sueño, hambre o ánimo, que son datos de salud de un menor;
- poner grados ni ordenar alumnos por puntaje.

Los registros de uso miden el estado de una sesión, no rasgos de una persona. Por eso las señales producen apoyos (menos datos por pantalla, un ejemplo resuelto, una pausa), no diagnósticos.

## La escritura sin voz de IA

- **El alumno escribe primero, siempre.** No hay autocompletado ni texto modelo sobre el mismo tema.
- **Escribe para alguien:** la asamblea del ejido, el dueño del taller, los socios de la cooperativa.
- **Usa sus propios números:** cambian por semilla, así que un texto pegado de un chatbot no los trae.
- **El lector sin red** hace como mucho dos preguntas, en el orden de una rúbrica (propósito, evidencia, coherencia, precisión, voz propia, convenciones). Cita lo que el alumno escribió y nunca propone cómo debe quedar.
- **Claude, con red,** devuelve una prioridad, una cita literal, una pregunta y una tarea de revisión. El servidor y la app validan que la cita sea literal, que haya pregunta y que la tarea no traiga una oración de reemplazo; tras dos rechazos, el alumno se queda con las preguntas sin red.
- **Sin red,** el texto queda en cola y se manda solo cuando vuelve la señal.
- **No hay detector de IA:** fallan de forma desigual, con 61 % de falsos positivos con hablantes no nativos (Liang y colaboradores 2023). La autoría se ve en el proceso: borradores, revisión y explicación oral.

## Sin internet

- **App instalable** (manifiesto y service worker): después de abrirla una vez, funciona sin red. Medido: con el servidor apagado, la recarga abrió la app desde su copia y la demo jugó.
- **Lo que necesita a Claude** espera en cola en el teléfono.
- **El QR del alumno** lleva una dirección de la app con su resumen en el fragmento (`#docente=...`), que nunca llega a un servidor. Cualquier cámara lo abre; si el docente ya abrió AIthena en su teléfono, el tablero lo guarda sin red.
- **Una hoja imprimible** queda para el salón sin teléfonos.

## Dónde está la IA

**La verdad la decide el código, porque el punto es que la IA se equivoca.**

1. **Al construir el banco:** Claude ayudó a redactar casos; ninguno entra sin pasar el verificador de Python.
2. **En vivo, solo con red y solo con textos libres:**
   - `/api/razonamiento` califica de 0 a 2 la explicación de un caso;
   - `/api/escritura` lee un texto como su destinatario.

   La clave vive en la variable `ANTHROPIC_API_KEY` del servidor y el navegador nunca la ve. El texto del alumno va delimitado como no confiable, sin correos ni teléfonos. La consigna, el lector y los datos verificados los pone el servidor a partir del reto y su semilla: el cliente no puede cambiarlos.

Lo que Claude dice nunca cambia puntos, nivel ni diagnóstico.

## Privacidad de menores

- Sin cuentas ni nombres: grupo y número de lista.
- Todo se guarda en el teléfono.
- El QR no lleva lo que el alumno escribió.
- A Claude solo va el texto libre, sin nombre.
- No se piden datos de salud, origen ni familia: la ley de datos personales de 2025 exige para ellos consentimiento expreso y por escrito.

## Cómo se probó

- **Pruebas automáticas** (verde al 27-nov-2026):
  - `npm test`: motor, dibujos, retos (600 semillas por reto), escritura, diagnóstico, puente al docente, servidor y rutas de Claude con un cliente falso;
  - `python -m pytest`: banco, verificador y QR leídos con OpenCV.
- **Simulación del diagnóstico** con 400 alumnos simulados: el diagnóstico de 20 preguntas ubica con un error de 0.61 logit (estimación MAP). El detector de caídas da 0.84 falsas alarmas por cada 100 respuestas, y ante una caída real de 1.5 logit la detecta con una mediana de 6 respuestas en 121 de 200 casos.
- **QR:** 54 códigos de 1 a 540 bytes, con acentos, se leyeron con el lector de OpenCV. El QR tal como lo dibuja el navegador, leído de una captura, dio la dirección completa con el resumen del alumno.
- **Navegador real (Chromium, con un guion que pulsa los botones):**
  - a 375 px:
    - los tres retos completos, con y sin error en la respuesta de la IA, en claro y en oscuro;
    - el diagnóstico completo hasta el mapa;
    - los dibujos de los 10 tipos de caso;
    - cada módulo abre y regresa al inicio, y «atrás» dentro de un reto vuelve al inicio;
    - el código del alumno abierto en otro navegador sin datos llega al tablero del docente y lo agrupa;
  - con la red cortada, después de abrir la app una vez, cargan el inicio, un reto y el diagnóstico;
  - a 1280×720 con zoom de proyector, el reto se lee completo;
  - sin desbordes a lo ancho y sin errores de consola, salvo el 503 esperado de la ruta de Claude sin clave.
- **Dos auditorías externas (Gemini Carbon) del código,** con cada hallazgo reproducido antes de corregirlo:
  - 30 hallazgos en la app de la fase 1;
  - 28 en los módulos nuevos.

  Las tablas de adjudicación están fuera del repositorio, con las notas del proyecto.
- **No probado todavía:**
  - alumnos reales;
  - un teléfono real, y el escaneo del QR con su cámara;
  - Claude contra la API (falta la clave en el servidor).

## Cómo correrlo

Node 20 o posterior. La app no necesita compilación.

```bash
node servidor/local.mjs          # http://localhost:8171 (app + rutas de Claude)
node servidor/local.mjs --red    # también para teléfonos en la misma red Wi-Fi
npm test                         # pruebas de Node
python -m pytest                 # banco, verificador y QR (Python 3.11+)
python -m banco.exportar         # regenera y verifica data/banco.json y web/banco.json
```

Para Claude: `npm install` (instala `@anthropic-ai/sdk`) y la variable `ANTHROPIC_API_KEY` en el servidor. El modelo se cambia con `CLAUDE_MODELO` (por omisión, `claude-opus-5-5` con esfuerzo bajo). Sin clave, todo funciona y las rutas de Claude responden `{ disponible: false }`.

Un reto con números fijos, para proyectarlo y discutirlo con todo el grupo: `http://localhost:8171/?reto=agua&semilla=15851` (también `zapatos` y `marea`).

## Estructura

```
web/          la app: index.html, app.js (inicio y «Revisar a la IA»), modulos.js (retos), brujula.js
              (diagnóstico), docente.js (QR y tablero), motor.js, modelo.js, diagnostico.js, retos.js,
              escritura.js, lector.js, visual.js, retos_visual.js, qr.js, sw.js
servidor/     servidor local, rutas de Claude y su parte pura (calificar.mjs, escritura.mjs)
banco/        generadores y verificador de los 114 casos (Python, sin dependencias)
data/         banco.json verificado
docs/         detalle del módulo «Revisar a la IA»
tests/        pruebas de Python
```

## Licencia

[MIT](LICENSE).
