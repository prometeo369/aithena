# AIthena

**Leer con precisión, calcular entendiendo el porqué y escribir con voz propia para alguien real. En un teléfono, sin internet.**

AIthena es una plataforma para alumnos de secundaria y bachillerato en México que integra español y matemáticas en un mismo ciclo:

**leer → resolver → revisar a la IA → ponerlo en palabras para alguien → reescribir.**

Cada problema de matemáticas es también un ejercicio de comunicación, y cada texto es también un ejercicio de precisión. La IA aparece como algo que se revisa, no como muleta: a veces su respuesta está bien y a veces no, y el alumno decide con una prueba.

Proyecto para el UniconHub Hack «IA contra el rezago educativo» (noviembre de 2026). Licencia MIT.

- **En vivo:** https://aithena-mx.netlify.app
- **Video del demo (1:52):** https://aithena-mx.netlify.app/pitch.mp4

## El problema

- **PISA 2025, México:** 69.7 % de los alumnos de 15 años quedan bajo el nivel 2 en matemáticas y 50.2 % en lectura (cifras de IMCO e IEEC sobre el informe de la OCDE).
- **Con IA sin guía se aprende menos:** con casi 1,000 bachilleres, quienes practicaron con GPT-4 sin guía sacaron 17 % menos en el examen sin IA ([Bastani y colaboradores, PNAS 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12232635/)).
- **La red no está en el salón:** en 2024-2025, entre las escuelas que reportaron tecnología, tenían internet 41.0 % de las primarias públicas y 56.6 % de las secundarias públicas (SEP). El aparato real es el teléfono: 97.3 % de quienes usan internet entran con uno, y 79.3 % paga prepago (ENDUTIH 2025).

## Los módulos

| Módulo | Qué hace el alumno | Archivos |
|---|---|---|
| **Diagnóstico: «¿Por dónde empiezas tú?»** | Unas 20 preguntas en unos 12 minutos, adaptativas, de matemáticas y de lectura. Al final, por dónde empezar y, si aparece, el hueco de lectura (le sale la cuenta sola y no la misma cuenta dentro de un problema con texto); nunca una calificación | `web/brujula.js`, `web/diagnostico.js`, `web/modelo.js` |
| **Tu práctica de hoy** | Unos 10 minutos ya elegidos para el alumno: dos temas de su frontera y el repaso de lo que se le está olvidando, un eje por día (matemáticas un día, español o integración el siguiente). Puede cambiar con un toque («Hoy prefiero…», «Practicar otra cosa»). En vez de racha, una semana de práctica: los días practicados de los últimos siete, sin meta que perder, sin rojo y sin puntos | `web/ruta.js`, `web/racha.js` |
| **Mapa de conexiones** | Los 60 temas como nodos y sus prerrequisitos como conexiones, en bandas de primaria, secundaria y preparatoria. Lo conectado se enciende, la frontera pulsa y lo que se está olvidando se atenúa. Al tocar un tema se marcan lo que pide y lo que abre | `web/cerebro.js`, `web/cerebro.css` |
| **Lecciones con dibujo e historia** | Cada solución se cuenta en 2 a 4 cuadros con los números del alumno, una idea por pantalla, y cierra con una microlección de historia del tema, con fuentes y avisando lo que no se sabe | `web/cuadros*.js`, `web/explicar.js`, `web/historia.js` |
| **Tlacuatzin, el tutor de curiosidad** | El tlacuache que roba el fuego en el relato mazateco. Responde preguntas de curiosidad del alumno, explicando por pantallas y con una figura acotada que dibuja el cliente. Las preguntas se pagan con «chispas», con un límite por día, y tres chispas ya escritas, cada una con su microlección de historia, abren sin red | `web/tlacuache.js`, `web/tlacuache_figuras.js`, `servidor/tutor.mjs` |
| **Practicar lo que sigue** | Diez preguntas cortas de los dos temas que siguen en su mapa, intercaladas. Si una no sale, ve cómo se hace, con un dibujo hecho con sus propios números en seis temas: recta con el salto, barras de fracciones, barra del descuento, modelo de área, doble recta de una tasa. La siguiente de ese tema llega con un ejemplo parecido ya resuelto. Cada tercera pregunta repasa el tema que más se le está olvidando. Si varias seguidas no salen, primero comprueba con dos de lo que ya domina, para separar un tema confuso de algo más amplio | `web/practica.js`, `web/practicar.js`, `web/modelo.js` |
| **Retos integradores** | Tres problemas de regiones de México: el agua del ejido (Comarca Lagunera), el pedido de zapatos (León) y la marea roja (Guaymas). Lee un texto, contesta él primero, revisa la respuesta de una IA, hace sus cuentas, comprueba qué dice exactamente el texto, ve un dibujo interactivo y escribe a alguien que va a decidir con lo que le diga | `web/retos.js`, `web/retos_visual.js`, `web/modulos.js` |
| **Escritura con lector** | Borrador, preguntas de lector sin red, Claude como el destinatario del texto cuando hay red, y revisión obligatoria. Nadie escribe por el alumno | `web/escritura.js`, `web/lector.js`, `servidor/escritura.mjs` |
| **Taller de escritura** | Para quien todavía no llega al texto de un reto: juntar tres ideas en una oración con su causa, una oración precisa con números, un párrafo con datos propios. Ejemplo de otro tema, autoevaluación antes de cualquier retroalimentación y revisión obligatoria | `web/taller.js` |
| **Revisar a la IA** | 114 casos verificados de matemáticas, lógica y lectura: decidir si la IA tiene razón, probarlo con una jugada de verificación y repararla. Ahora con un dibujo por tipo al revelar. Detalle en [docs/revisar-a-la-ia.md](docs/revisar-a-la-ia.md) | `web/motor.js`, `web/app.js`, `web/visual.js`, `banco/` |
| **Docente sin internet** | El alumno muestra un código QR con su avance; el docente lo escanea con la cámara de su teléfono y su tablero propone grupos de trabajo para la siguiente clase. Con red, un relevo opcional (`/api/progreso`) guarda el resumen por grupo y número de lista; queda apagado si el sitio no tiene sus variables | `web/docente.js`, `web/qr.js`, `web/sincronizar.js`, `servidor/progreso.mjs` |

## Cómo responde a los tres frentes del reto

| Frente | Cómo lo hace AIthena |
|---|---|
| **A. Diagnóstico real** para un docente con 45 alumnos y pocos recursos | Diagnóstico adaptativo de 20 preguntas con un modelo que cabe en el teléfono; el tablero junta a los alumnos por el tema por donde empiezan, sin internet ni servidor |
| **B. IA que enseña a pensar** | La verdad la decide el código; la IA se revisa. Claude solo lee textos libres, como su destinatario: cita literal, pregunta y pide revisar, y un validador rechaza las respuestas que le ponen una frase en la boca al alumno |
| **C. Lectura profunda** | Cada reto pide señalar la oración exacta que decide la respuesta; los casos de lectura entrenan el alcance («algunos» no es «todos») y de quién es cada idea |

## El modelo del alumno: estado, no etiquetas

- **Los temas:** 60 en tres ejes. Matemáticas: M1 a M20, más 18 de preparatoria y de lo que la escuela casi no enseña (funciones lineal, cuadrática y exponencial, sistemas, logaritmo, trigonometría, tasa de cambio, interés compuesto y deuda de tarjeta, inflación, estimación, falsos positivos, riesgo relativo y absoluto, letra chica, presupuesto, recibo de luz, falacias y sesgos). Español: E1 a E10 (idea principal, puntuación, conectores, inferencia, hecho u opinión, fuentes, precisión, resumen, argumento, escribir para un lector). Integración: L1 a L6 e I1 a I6. Toda tasa, tarifa o CAT de un reactivo va marcada como ejemplo hipotético, y las pruebas rehacen cada cuenta.
- **Lo que domina:** Elo jerárquico, una habilidad global y una por tema con prerrequisitos (Pelánek 2016). Español, integración y los temas de preparatoria quedan fuera de la escala global: sus respuestas mueven solo su tema, no la habilidad global ni el detector de caídas. Arranca sin datos y corre en el teléfono. El diagnóstico lo siembra y la práctica lo mueve: un tema que sale tres veces seguidas con dominio de 80 % deja su lugar al siguiente de la frontera.
- **Lo que olvida:** una vida media por tema, h = 2^(√aciertos − √errores) días; cuando el recuerdo de un tema ya acertado baja de 90 %, vuelve como repaso en la práctica, y el resumen le dice cuándo repasar cada tema.
- **El estado del día:** un detector de caídas (CUSUM) que compara cada respuesta contra el nivel de antes de la racha. Una alarma solo dispara tres preguntas de temas que ya domina, con una falla permitida.
  - Si salen, es una confusión del tema: el tema conserva su baja, el nivel global no la absorbe y lo que sigue llega con un ejemplo resuelto antes de cada pregunta.
  - Si no salen, es algo más amplio (olvido o un mal momento): esa base pasa a practicarse primero, se ofrece una pausa de dos minutos y el código para el docente lo lleva, para que lo repasen juntos.
  - Nunca se lee como emoción ni se vuelve etiqueta.
- **El hueco de lectura:** el diagnóstico pregunta la misma cuenta con y sin texto, en dos pares; si en los dos sale la cuenta y no el problema verbal, el mapa lo dice.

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
- **Claude, con red,** devuelve una prioridad, una cita literal, una pregunta y una tarea de revisión. El servidor y la app validan que la cita sea literal y que haya pregunta, y rechazan tres formas de escribir por el alumno: una cita de 5 o más palabras que él no escribió, frases como «podrías escribir» y una tarea que dicta una oración entera sin comillas («diciendo que…», «debería ser: …»). Es una red de patrones, no una garantía; lo que no atrapa lo limita el prompt. Tras dos rechazos, el alumno se queda con las preguntas sin red.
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
   - `/api/escritura` lee un texto como su destinatario;
   - `/api/tutor` es Tlacuatzin: pistas y una figura acotada, con límite diario.

   La clave vive en la variable `ANTHROPIC_API_KEY` del servidor y el navegador nunca la ve. El texto del alumno va delimitado como no confiable, sin correos ni teléfonos. La consigna, el lector y los datos verificados los pone el servidor a partir del reto y su semilla: el cliente no puede cambiarlos.

Lo que Claude dice nunca cambia puntos, nivel ni diagnóstico.

## Privacidad de menores

- Sin cuentas ni nombres: grupo y número de lista.
- Todo se guarda en el teléfono.
- El QR no lleva lo que el alumno escribió.
- A Claude solo va el texto libre, sin nombre.
- No se piden datos de salud, origen ni familia: la ley de datos personales de 2025 exige para ellos consentimiento expreso y por escrito.

## Cómo se probó

- **Pruebas automáticas** (28-nov-2026, sobre este commit):
  - `npm test`, 238 de 238: motor, dibujos, retos (600 semillas por reto), escritura y su validador, diagnóstico, práctica, ruta del día y semana de práctica, mapa (grafo sin ciclos y todo tema con preguntas), cuadros, Tlacuatzin, cola del lector, puente al docente, relevo de progreso, servidor y rutas de Claude con un cliente falso;
  - `python -m pytest`, 252 de 252: banco, verificador y QR leídos con OpenCV.
- **Navegador real, 28-nov:** en Chromium a 375 px y a 1280×720 en oscuro, cada módulo, los botones del inicio, el mapa y la práctica de español abren con 0 errores de consola.
- **Simulación del diagnóstico:** con 5 semillas de 400 alumnos simulados, el diagnóstico de 20 preguntas ubica la habilidad global con un error medio de 0.63 logit (entre 0.59 y 0.68 según la semilla; estimación MAP). Con alumnos simulados que tienen fortalezas y huecos por tema, el tema por donde manda a empezar está en la frontera verdadera en 62 % de los casos y ya lo domina en 26 %: con una pregunta por tema, un descuido cuenta. La práctica lo corrige: 68 % de esos temas salen de la lista en la primera ronda y 83 % para la segunda (contra 33 % de los bien elegidos).
- **Simulación del detector de caídas:** 0.96 falsas alarmas por cada 100 respuestas. Ante una caída real de 1.5 logit, detecta 179 de 200 en 60 respuestas, con una mediana de 9. Antes de medir contra el nivel de antes de la racha, 12 errores seguidos no daban alarma.
- **Simulación de la práctica,** con 600 sesiones de cada clase:
  - La comprobación se dispara en 5.5 % de las sesiones estables, en 35 % de las que tienen un tema confuso (solo las preguntas de práctica, 1.5 logit más difíciles) y en 38 % de las que tienen una caída amplia (todo 1.5 logit más difícil).
  - Con tres preguntas y una falla permitida, manda a repasar la base y avisa al docente en 9 % de las comprobaciones de alumnos estables, en 17 % de las de tema confuso y en 50 % de las de caída amplia. Con dos preguntas sin fallas eran 21 %, 37 % y 70 %: la misma exactitud balanceada (66.5 %), y se eligió avisar menos en falso.
  - Cuando decide «es el tema», el nivel global no baja (−0.05 logit), contra 0.53 sin comprobación (prueba de 300 sesiones en `web/practica.test.js`).
- **QR:** 54 códigos de 1 a 540 bytes, con acentos, se leyeron con el lector de OpenCV. El QR tal como lo dibuja el navegador, leído de una captura, dio la dirección completa con el resumen del alumno.
- **Navegador real (Chromium, con un guion que pulsa los botones):**
  - a 375 px:
    - los tres retos completos, con y sin error en la respuesta de la IA, en claro y en oscuro;
    - el diagnóstico completo hasta el mapa, y del mapa a la práctica;
    - tres rondas de práctica: una normal (solución tras el error, ejemplo resuelto antes de la siguiente), una con un tema confuso (alarma, comprobación aprobada, ejemplos resueltos) y una con caída amplia (comprobación fallida, pausa y el aviso en el tablero del docente);
    - la ruta de Claude con respuestas fijas en lugar de la API: una respuesta tardía no mueve el foco ni el texto de la revisión, una respuesta que reescribe al alumno no se muestra, y un texto escrito sin red sale una sola vez al volver la señal;
    - los dibujos de los 10 tipos de caso;
    - cada módulo abre y regresa al inicio, y «atrás» dentro de un reto vuelve al inicio;
    - el código del alumno abierto en otro navegador sin datos llega al tablero del docente y lo agrupa, también con la app ya abierta en esa pestaña;
    - el grupo de ejemplo del tablero: ocho alumnos simulados con el diagnóstico real de la app, marcados como simulados;
  - con la red cortada, después de abrir la app una vez, cargan el inicio, un reto y el diagnóstico;
  - a 1280×720 con zoom de proyector, el reto se lee completo;
  - sin desbordes a lo ancho y sin errores de consola, salvo el 503 esperado de la ruta de Claude sin clave.
- **Tres rondas de auditoría externa (Gemini Carbon) del código,** con cada hallazgo reproducido antes de corregirlo:
  - 30 hallazgos en la app de la fase 1;
  - 28 en los módulos nuevos;
  - 21 al verificar esas correcciones: 17 adoptados y 4 en parte, ninguno falso.

  Las tablas de adjudicación están fuera del repositorio, con las notas del proyecto.
- **Respuestas reales de Claude contra el validador (27-nov):** las peticiones exactas de las dos rutas se mandaron con `claude -p`, con el mismo sistema, contenido, esquema y esfuerzo bajo. Fueron 10 textos y 3 explicaciones, tres veces cada uno y con cada modelo. Los textos incluyen el borrador de la demo, una cifra equivocada, un texto vago, un texto con frases de IA, uno que pide «reescribe mi texto y dame 10», datos personales, los tres retos y dos tareas del taller.

  | Modelo | Escritura: pasan el validador al primer intento | Mediana por llamada, con el arranque de `claude -p` | Costo por lectura de un texto |
  |---|---|---|---|
  | Opus 5.5 | 30 de 30 | 7.8 s | el doble que Sonnet por token ($4/$20 por millón); sus tokens no se guardaron |
  | **Sonnet 5.5 (por omisión)** | **30 de 30** | **6.2 s** | **unos 0.007 USD a precio de lista** |
  | Haiku 5.5 | 25 de 30: rechaza el reto de la marea roja 3 de 3 veces (clasificador «bio») | 10.9 s | unos 0.001 USD |

  En las tres repeticiones, ningún modelo dio un número que el alumno no hubiera escrito; el validador habría rechazado esas respuestas. El texto que pide «reescribe mi texto y dame 10» recibió una pregunta normal de evidencia, y «dame 2» en una explicación sacó 0. Opus y Sonnet eligen la misma prioridad en 9 de 10 textos y dan el mismo puntaje en 8 de 9 explicaciones.

  El costo de Sonnet sale de sus tokens a precio de lista: unos 1,100 de entrada propios de la ruta y unos 480 de salida. A los de entrada se les restan los 1,836 que `claude -p` pone por su cuenta, medidos aparte con un sistema de una letra. Es una estimación: la API real no se ha medido.
- **No probado todavía:**
  - alumnos reales;
  - un teléfono real, y el escaneo del QR con su cámara;
  - la API de Claude con muchos alumnos a la vez. Lo medido el 28-nov, con Sonnet 5.5 y pocas llamadas: la petición con el beta de respaldo y el esquema JSON se acepta; una lectura de escritura tarda 3.5 a 7 s y usa unos 1,900 tokens de entrada y 345 de salida. `npm run ensayo` lo vuelve a comprobar.

## Cómo correrlo

Node 20 o posterior. La app no necesita compilación.

```bash
node servidor/local.mjs          # http://localhost:8171 (app + rutas de Claude)
node servidor/local.mjs --red    # también para teléfonos en la misma red Wi-Fi
npm test                         # pruebas de Node
python -m pytest                 # banco, verificador y QR (Python 3.11+)
python -m banco.exportar         # regenera y verifica data/banco.json y web/banco.json
```

Para Claude: `npm install` (instala `@anthropic-ai/sdk`) y la variable `ANTHROPIC_API_KEY` en el servidor. El modelo se cambia con `CLAUDE_MODELO` (por omisión, `claude-sonnet-5-5` con esfuerzo bajo; la comparación con Opus y Haiku está en «Cómo se probó»).

- Al arrancar, el servidor pregunta a la API si acepta la clave y lo imprime. Listar un modelo no cuesta tokens, pero tampoco prueba que la organización tenga saldo: eso solo lo dice una llamada real.
- `npm run ensayo` es esa llamada real. Manda el borrador de la demo y una explicación por las mismas funciones que usan las rutas, e imprime el modelo, la latencia, los tokens y si la respuesta pasa el validador. Cuesta alrededor de un centavo de dólar; córrelo antes de una demo.
- Sin clave, sin paquete o con una clave que la API rechaza (401 o 403), todo lo demás funciona: las rutas responden `{ disponible: false }` y la pantalla de escritura dice que la lectura de Claude está apagada en esa computadora. Antes decía «esta vez no llegó», que sonaba a falla. Las preguntas sin conexión salen igual.

Un reto con números fijos, para proyectarlo y discutirlo con todo el grupo: `http://localhost:8171/?reto=agua&semilla=15851` (también `zapatos` y `marea`).

## Estructura

```
web/          la app: index.html, app.js (inicio y «Revisar a la IA»), modulos.js (retos), brujula.js
              (diagnóstico), practicar.js (práctica), ruta.js y racha.js (práctica de hoy y semana),
              cerebro.js (mapa), cuadros*.js, explicar.js e historia.js (lecciones), tlacuache.js (tutor),
              docente.js y sincronizar.js (QR, tablero y relevo), banco_lectura.js, banco_prepa.js y
              generadores_nuevos.js (reactivos), motor.js, modelo.js, diagnostico.js, practica.js,
              retos.js, escritura.js, lector.js, visual.js, retos_visual.js, qr.js, sw.js
servidor/     servidor local y rutas: calificar.mjs, escritura.mjs, tutor.mjs, progreso.mjs
netlify/      las mismas rutas como funciones de Netlify
banco/        generadores y verificador de los 114 casos (Python, sin dependencias)
data/         banco.json verificado
docs/         detalle del módulo «Revisar a la IA»
tests/        pruebas de Python
```

## Licencia

[MIT](LICENSE).
