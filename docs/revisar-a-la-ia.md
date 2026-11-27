# AIthena: el módulo «Revisar a la IA»

> Este era el README de la fase 1 (25-nov-2026). Hoy es el detalle de uno de los módulos de AIthena; la visión general está en el [README](../README.md). Las cifras y el estado de abajo son los de esa fecha; el sitio público ya no sirve la app.

**Los tutores con IA le enseñan al alumno a pedir ayuda. AIthena le enseña a revisar la ayuda.**

AIthena muestra a alumnos de secundaria y bachillerato respuestas de una IA a problemas de matemáticas, de lógica y a preguntas sobre textos cortos. Unas son correctas y otras traen un error plantado en una línea. El alumno decide si le cree, apuesta qué tan seguro está, señala dónde empieza el error, lo prueba con una jugada de verificación y lo repara por escrito. El docente ve en qué confía de más su grupo.

- **App:** https://aithena-mx.netlify.app (sin cuenta; «Ver la demo» juega tres casos: dos de matemáticas y uno de lectura).
- **Tablero del docente:** en la app, «Soy docente: ver el tablero del grupo».
- **Proyectar un caso en clase:** el tablero da el enlace de cada trampa, con letra grande.

Proyecto para el UniconHub Hack (noviembre de 2026). Licencia MIT.

## El problema

> «Hoy cualquier estudiante puede obtener una respuesta de una IA sin entender cómo llegar a ella. Para quien nunca consolidó lo básico, eso no cierra la brecha, la esconde.» — bases del UniconHub Hack

Cifras de PISA 2025 para México ([OCDE, nota de país](https://www.oecd.org/en/publications/pisa-2025-results-volume-i-country-notes_2d4ff9ea-en/mexico_85702d30-en.html), leída el 24-nov-2026):
- **Matemáticas:** 30 % de los alumnos de 15 años alcanza el nivel mínimo (promedio OCDE: 65 %).
- **Lectura:** 50 % alcanza el nivel mínimo (promedio OCDE: 69 %), y casi ninguno llega al nivel 5, el que pide distinguir hechos de opiniones con pistas implícitas (promedio OCDE: 6 %).
- **Uso de IA para estudiar:**
  - 47 % usa chatbots al menos una vez por semana;
  - 34 % los usa para resumir un texto que tenía que leer;
  - 35 % los usa para redactar sus trabajos escritos.

Con casi 1,000 bachilleres, los que practicaron con GPT-4 sin guía sacaron 17 % menos en el examen sin IA y no notaron que habían aprendido menos ([Bastani et al., PNAS 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12232635/)).

## Cómo responde a los tres frentes del reto

| Frente | Cómo lo hace AIthena | En el código |
|---|---|---|
| **A. Diagnóstico real**, para un docente con 45 alumnos | Lo que el alumno deja pasar dice qué no domina, y su confianza dice si lo sabe. El tablero ubica a cada alumno en uno de cuatro grupos y muestra las tres trampas que más pasaron, cada una con un enlace para proyectarla. | `diagnosticar` y `diagnosticarGrupo` en `web/motor.js` |
| **B. IA que enseña a pensar:** pistas en vez de respuestas, y evaluación del razonamiento | Si el alumno falla, recibe una jugada de verificación, nunca la línea ni la respuesta. Ningún veredicto cuenta sin una prueba que el código comprueba. Con la clave puesta en el servidor, Claude lee la explicación libre y la califica de 0 a 2 contra la verdad que calculó el código; hoy el código está listo y la clave no. | `siguientePaso` y `pedirRazonamiento` en `web/motor.js`; `servidor/calificar.mjs` |
| **C. Lectura profunda** | Módulo de lectura. La IA responde sobre un texto corto y a veces estira lo que dice («algunos» se vuelve «todos») o le cambia el dueño a una idea (la propuesta de unos vecinos se vuelve la postura de la autora). El alumno lee antes de ver a la IA, toca la oración que lo decide y repara la línea por escrito. | Tipos `alcance_cuantificador` y `atribucion_postura` |

## Qué entrena: discernir, no sospechar

Un AIthena que solo enseñara a desconfiar fallaría. En un ensayo con bachilleres, una lección breve sobre los límites de la IA no redujo la aceptación de errores y aumentó el rechazo de respuestas correctas ([Puppart y Aru, preprint](https://arxiv.org/abs/2503.10556)). Por eso:

- **La mitad de las respuestas son correctas**, y al alumno se le dice más o menos cuántas.
- **«Está bien, y lo comprobé» vale lo mismo que encontrar un error.**
- **Se mide por separado** cuánto acepta lo erróneo y cuánto rechaza lo correcto.
- **Nadie decide por corazonada:** aceptar o rechazar exige una prueba.

## Las jugadas de verificación

| Jugada | Qué es | Tipos que la usan |
|---|---|---|
| Sustituir de vuelta | Meter el resultado en el enunciado original | ecuaciones, desigualdades |
| Estimar | ¿Tienen sentido el orden de magnitud y la dirección del cambio? | proporcionalidad |
| Caso extremo | Probar con 0, con 1, con 100 % | porcentajes |
| Contraejemplo | Un caso que cumple lo que se sabe y no lo que se concluye | «si..., entonces...», negar «todos», método inválido |
| Rehacer la cuenta | Hacer tú la operación y comparar | complacencia |
| **Volver al texto** | Buscar la oración exacta que habla de eso, leerla completa y comparar su alcance con lo que dice la IA | lectura: alcance y excepciones |
| **Separar voces** | Antes de creer qué «dice el texto», ver quién sostiene cada idea y si quien escribe la apoya | lectura: voces, hechos y posturas |
| Releer la pregunta | ¿Respondió lo que se preguntó? | en el catálogo; sin casos todavía (tanda 2) |
| Revisar unidades | Minutos contra horas, metros contra metros cuadrados | en el catálogo; sin casos todavía (tanda 2) |

Cada jugada se modela con un ejemplo resuelto antes de pedirla por primera vez.

## El flujo del alumno

La app es una página estática en `web/`, sin cuenta ni contraseña. El alumno escribe su código de grupo y su número de lista, elige qué practicar (todo, matemáticas y lógica, o lectura) y su avance se guarda en su teléfono.

1. **Antes de cada tipo nuevo**, un ejemplo resuelto correcto («así se hace») y la jugada que se usará.
2. **Antes de ver a la IA:**
   - en algunos problemas de matemáticas, el alumno estima el resultado;
   - en lectura, lee el texto y contesta él primero, sí o no.
3. **El veredicto:**
   - En el nivel 1 el error viene avisado y el alumno toca la línea donde empieza.
   - Desde el nivel 2, la respuesta puede estar bien o mal, y se le dice que más o menos la mitad están bien.
   - En todos los niveles apuesta su confianza. Desde el nivel 2 cuenta la tabla de puntos por certeza: +1 o 0, +2 o −2, +3 o −6.
4. **La prueba:** un formulario según el tipo. Su forma depende solo del tipo y del veredicto, nunca de si la respuesta tiene error. El motor lo comprueba con reglas exactas: aritmética de fracciones, lógica, y las anotaciones del texto en lectura.
   - En lectura, el alumno toca la oración que lo decide y elige el alcance real o de quién es la idea.
   - En el nivel 1, además, elige en un menú por qué falla la IA.
   - Desde el nivel 2 escribe una explicación. En lectura es un argumento: obligatorio en el nivel 3, de al menos 25 caracteres, y se rechaza si es una oración copiada de la pantalla.
   - Una entrada que no se puede leer no gasta el intento.
5. **Si falla:** recibe una pista y un segundo intento. Desde el nivel 2, quien marcó error y falló recibe la misma pista neutral, sea que el error estuviera en otra línea o que no hubiera error. Los puntos salen solo del primer intento.
6. **Si había error, lo repara:**
   - en matemáticas, elige la línea corregida y escribe el resultado;
   - en lectura, arma la línea corregida con dos piezas de tres opciones cada una. Las tres opciones de cada hueco tienen largo parecido, todas las combinaciones son gramaticales, y ninguna combinación rearma la línea marcada en rojo. El verificador comprueba las tres cosas.
7. **El revelado:**
   - la respuesta de la IA tachada junto a la solución correcta;
   - en lectura, el texto con las oraciones que lo deciden marcadas;
   - la regla;
   - el argumento del alumno junto a lo que dice el texto;
   - el comentario de Claude, si hay servidor;
   - un aviso de calibración si apostó «muy seguro» y falló.
8. **Al final:**
   - aciertos y puntos;
   - «cuando dijiste muy seguro, acertaste X de Y»;
   - los tropiezos y la trampa que más lo engañó;
   - «tus argumentos de hoy», con un botón para copiarlos y entregarlos;
   - «tus patrones».
   Lo que falló con confianza alta vuelve en una sesión de 20 horas o más después, con otro caso del mismo tipo y la misma verdad. Hay dos excepciones:
   - un fallo porque la prueba no cuadró no se repasa;
   - una falsa alarma cuyo tipo bajó al nivel 1 espera a que vuelva a subir, porque el nivel 1 no tiene respuestas correctas.

**El nivel se lleva por tipo.** Un tipo sube con dos aciertos seguidos sin pista y baja con dos fallos seguidos. Hay como máximo dos tipos en el nivel 1 a la vez, y después de un caso del nivel 1 toca uno de un tipo que ya está en el nivel 2. Por eso, quien acierta todo llega al nivel 2 en el cuarto caso de su primera ronda, donde ya pueden aparecer respuestas correctas (más o menos la mitad). Que dos aciertos basten para subir es una hipótesis que un piloto debe probar.

**La verdad se sortea antes de elegir el caso** y nunca se voltea porque se acabaron los casos. Una simulación con 180 alumnos y 12 sesiones lo comprueba en las pruebas.

## Tus patrones: los sesgos propios, con los datos del alumno

AIthena no da una clase de sesgos. Junta lo que el alumno hizo en todas sus sesiones y, cuando hay datos suficientes, se lo muestra en este orden: el hecho con sus números, el nombre del sesgo, la regla y una jugada para la próxima. Nunca nombra un patrón por un solo tropiezo.

| Patrón | Se mira cuando hay | Aparece si |
|---|---|---|
| Sesgo de automatización: aceptar respuestas con error | 4 casos con error en los niveles 2 o 3 | ocurre 2 veces o más y en al menos un tercio |
| Desconfiar de todo: marcar error en respuestas correctas | 6 respuestas correctas en 3 sesiones | ocurre 2 veces o más y en al menos un tercio |
| Sobreconfianza | 5 veces «muy seguro» | falla 2 veces o más y acierta menos de 8 de cada 10 |
| Juzgar el método por el resultado | 2 casos de método inválido | acepta 2 o más |
| Creer que si dos coinciden, tienen razón | 2 casos de complacencia con error | acepta 2 o más |
| **Leer por encima** | 3 lecturas con error en los niveles 2 o 3 | acepta 2 o más y al menos un tercio |
| **Cambiar tu lectura cuando la IA dice otra cosa** | 3 lecturas en que el alumno leyó bien antes de ver a una IA equivocada | le cree el error 2 veces o más y al menos un tercio |

Los mínimos son una propuesta de diseño, no un umbral probado. Una recarga a media ronda retoma la misma sesión, para que no se llenen con recargas los mínimos que piden varias sesiones.

## El tablero del docente y el modo proyector

- **Cuatro grupos**, calculados con lo que cada alumno hizo, no con lo que cree de sí:
  - engañados con seguridad;
  - con duda consciente;
  - desconfiados;
  - auditores.
  Nadie se clasifica con menos de 4 casos. «Desconfiado» pide 6 respuestas correctas repartidas en 3 sesiones.
- **Las tres trampas que más pasaron** en el grupo, cada una con el caso que más se falló y un botón para proyectarlo.
- **Alumno por alumno**, primero los que más necesitan atención: casos resueltos con prueba, calibración, detección y puntos ciegos.
- **Modo proyector:** `?caso=CÓDIGO&nivel=2&proyector=1` abre ese caso directo, sin la pantalla de la jugada que diría qué trampa viene, y con letra grande. El código es opaco: no delata si la respuesta tiene error, y el enlace se puede recargar. Al volver al inicio, la app regresa a la letra normal.
- **Hoja para imprimir**, para un salón sin teléfonos: tres casos para resolver en el cuaderno, con casillas para el veredicto y la confianza y renglones para la prueba. La clave va en otra página, con la sugerencia de cerrar con un caso parecido resuelto en el cuaderno, cada quien por su cuenta.

**Lo que es simulado, dicho tal cual:** sin un servidor compartido, cada teléfono guarda sus propios datos. Por eso el tablero muestra un grupo de ejemplo de 44 alumnos simulados con el selector real de la app, más los alumnos guardados en ese dispositivo.

## Dónde está la IA

**La verdad la decide el código, porque el punto es que la IA se equivoca.**

Claude aparece en dos lugares:
1. **Al construir el banco:** ayudó a redactar casos y pistas. Ninguno entra sin pasar el verificador.
2. **En vivo, en `servidor/calificar.mjs` y `netlify/functions/razonamiento.mjs`:**
   - Claude (`claude-sonnet-5-5` desde el 27-nov, antes `claude-opus-5-5`; esfuerzo bajo) lee la explicación libre del alumno después del revelado.
   - La compara con la verdad que calculó el código y responde en JSON validado por esquema: `{puntaje: 0|1|2, motivo}`.
   - La explicación del alumno va delimitada como texto no confiable.
   - La clave vive solo en la variable `ANTHROPIC_API_KEY` del servidor, con topes por instancia y por dirección.

Ese comentario nunca cambia puntos, nivel ni diagnóstico, que salen del formulario que comprueba el código. Si no hay clave, red o servidor, la app sigue igual. Para una escuela sin recursos eso es una virtud: el modo proyector y el flujo completo funcionan sin API.

## La verdad la decide el código

- **Ejercicios generados** (ecuaciones, desigualdades, porcentajes, proporcionalidad): la solución correcta se calcula con aritmética exacta (`fractions`). Un operador de mutación altera una sola línea y recalcula las siguientes a partir de ella, como haría un chatbot que arrastra su error.
- **Ejercicios escritos a mano** (lógica, complacencia, fracciones): llevan en datos estructurados su forma lógica o la afirmación en juego. El código decide si la conclusión es válida con tablas de verdad, enumeración de modelos, búsqueda de contraejemplos y aritmética exacta.
- **Lectura:** cada caso trae el texto anotado. Por cada hecho que importa, su oración, su etiqueta (cuantificador, proporción, excepción, propuesta, opinión, dato, postura de quien escribe) y una cita literal.
  - El verificador exige que la cita esté en esa oración y que contenga una marca de su etiqueta, sacada de una lista cerrada de palabras.
  - La verdad de cada línea de la IA se deriva con reglas exactas. El alcance sigue la monotonía de los cuantificadores y la aritmética de proporciones: 22 de 30 sostiene «la mayoría», aunque el texto no use esa palabra. La postura sale de quién sostiene la idea y de si quien escribe la apoya o la cuestiona.
  - Las mismas reglas corren en Python (el verificador) y en JavaScript (el motor), y las pruebas comprueban que coinciden.
- **El verificador recalcula cada caso desde sus parámetros, sin usar los generadores.** Comprueba:
  - que la primera línea falsa es la declarada y que hay un solo quiebre;
  - que en los controles todas las líneas son verdaderas;
  - que el texto que lee el alumno dice lo calculado;
  - que la línea corregida es exactamente la de la solución correcta;
  - que en lectura las piezas correctas arman la línea corregida, que sus largos no las delatan y que ninguna combinación copia la línea marcada;
  - en lectura, de las cuatro líneas de la IA, se comprueba la verdad de las que afirman algo (el alcance o de quién es la idea); de las líneas de contexto solo se comprueba que citen el texto, y su resumen lo revisará una persona;
  - que ninguna pista menciona un número de línea, una oración, la respuesta correcta o su valor.
- **Las pruebas estropean casos a propósito**, y el verificador tiene que atraparlos:
  - línea de error mal declarada;
  - error presentado como control;
  - texto que no dice lo calculado;
  - cita borrada del texto;
  - proporción cambiada;
  - postura del autor volteada;
  - piezas que no arman la línea;
  - pista que delata.
- **Pistas de superficie en lectura, cuidadas:**
  - cada combinación de afirmación y polaridad («sí, todos», «no, la mayoría», «sí, es un hecho»…) aparece con error y sin error, y una prueba lo fija;
  - el error empieza en la línea 2, 3 o 4 según el caso;
  - «Sin embargo» aparece también en controles;
  - cada tipo tiene un ejemplo resuelto propio, así que el primer control no se gasta como ejemplo.

  Lo que queda está en «Estado».

## La escritura: qué comprueba el código y qué no

- **Lo comprueba el código:**
  - que la línea reparada se arme con las dos piezas correctas;
  - que el argumento tenga al menos 25 caracteres y no sea una oración copiada de la pantalla, medido con rachas de cuatro palabras iguales.
- **No lo califica el código:** si el argumento está bien razonado. Eso lo lee Claude cuando hay servidor, y lo revisa el docente, que recibe los argumentos con «Copiar para entregar». El argumento nunca suma ni resta puntos.

## Estado (24-nov-2026)

| Pieza | Estado |
|---|---|
| Banco: 10 tipos, 114 casos (56 con error, 56 controles y 2 ejemplos resueltos), de ellos 20 de lectura (9 de alcance y 11 de voces, contando los dos de la demo y los dos ejemplos) | Hecho; pasa el verificador |
| Pruebas: 223 de Python (banco y verificador) y 72 de Node (motor, flujo simulado, calificación con Claude simulada) | En verde |
| Flujo del alumno con lectura, argumento escrito, reparación por piezas y patrones | Hecho. Recorrido en un navegador real a 375 px con un guion que pulsa los botones de la página (ver «Cómo se probó»). Falta probarlo en un teléfono real y con alumnos. |
| Tablero del docente con grupo simulado y modo proyector | Hecho; el grupo es simulado y se dice |
| Calificación de la explicación con Claude | Código y pruebas con respuesta simulada hechos, incluido un intento de cerrar la etiqueta que delimita el texto del alumno. **No está activa ni probada contra la API:** falta desplegar la función con su paquete y poner la clave en el servidor. |
| Prueba con alumnos reales | **Por hacer.** Ningún nivel de AIthena está probado con alumnos de 15 años. |
| Revisión por dos personas de la redacción, las pistas y los textos de lectura | Por hacer |
| Datos compartidos entre teléfonos (un servidor para el tablero) | Por hacer |
| Hoja imprimible para clases sin teléfonos | Hecho: desde el tablero, tres casos (el error de la trampa principal, uno de lectura y una respuesta correcta) y la clave en otra página |
| Tandas 2 y 3: releer la pregunta, unidades, causa y coincidencia, condiciones de un reglamento | Por hacer |

**En lectura todavía:** en 5 de los 6 casos sobre la postura de quien escribe, el texto nombra a «la autora» o «el autor» con el mismo verbo de la opción («cuestiona», «apoya», «coincide»). Eso vuelve explícito lo que en un texto real va implícito, y la versión siguiente lo reescribe como notas escolares de verdad. Además, son 20 casos: en pocas rondas se repiten.

**Pistas de superficie que todavía quedan en matemáticas y lógica** (las encontró una auditoría externa con Gemini el 24-nov; se corrigen con más casos):
- En 7 de los 8 tipos de matemáticas y lógica, el error está siempre en la misma línea del tipo.
- En «método inválido», «tacho el dígito» solo aparece en errores y «divido arriba y abajo» solo en controles.
- En negar «todos», «al menos uno no» solo aparece en controles.

Ya corregidas:
- en complacencia, «Así que no» y «Como dices» aparecen con error y sin error;
- en desigualdades, el coeficiente positivo también trae errores: la IA invierte el signo sin deber hacerlo.

Una prueba fija cada corrección.

**Reparación en matemáticas:** todavía se elige entre la línea marcada en rojo y la corregida, y eso se resuelve descartando. En lectura ya se arma con piezas que no repiten la línea marcada. Falta escribir distractores plausibles para matemáticas.

**Confirmaciones ligeras.** En sustitución y en porcentajes, decir «está bien, y lo comprobé» exige una cantidad que no está en pantalla, y una prueba lo comprueba en todos los controles. Otras confirmaciones todavía son más ligeras:
- **Complacencia:** a veces el resultado correcto ya lo escribió la IA en el control.
- **Fracciones:** cualquier fracción que se simplifique bien sirve para confirmar el método.
- **Proporción:** la prueba es la dirección del cambio y el dato del enunciado, que se puede adivinar.
- **Lógica:** se elige una opción. Los menús ya se barajan por caso, para que la correcta no quede siempre en el mismo lugar.

Las cuatro se endurecen pidiendo un paso intermedio que no esté en pantalla.

## Cómo se probó

- **Pruebas automáticas:** `python -m pytest` (223) y `npm test` (72), en verde el 24-nov-2026.
- **Navegador real (Chromium), a 375 px de ancho**, con un guion que pulsa los botones de la página tal como lo haría un alumno. Con la versión final, el 24-nov:
  - **40 casos en 10 rondas:** 31 de matemáticas y lógica y 9 de lectura, intercalados.
    - Por nivel: 21 en el nivel 1, 17 en el nivel 2 y 2 en el nivel 3, con 9 controles.
    - Seis rondas sin fallar y cuatro aceptando errores y marcando falsas alarmas.
    - Explicación escrita en 11 casos, 6 de ellos de matemáticas.
    - Sin errores en la consola.
    - 10 sesiones contadas, ni una de más.
  - **La demo de tres casos:** el revelado de matemáticas dice «La comprobación» y el de lectura «Lo que dice el texto».
  - **Ninguna pantalla se desborda a lo ancho:** inicio, ejemplo, leer, estimación, caso, prueba, pistas, reparación, revelado, resumen, demo, tablero, hoja y patrones. Se midió el ancho de la página; no hay capturas, porque el panel del navegador estaba oculto.
  - **Antes, en la misma noche, con versiones anteriores:**
    - 20 casos de lectura en 5 rondas, hasta el nivel 3;
    - el argumento vacío, copiado, corto y propio;
    - la falsa alarma con su segundo intento;
    - el enlace de proyector, con recarga y con un código que no existe;
    - una recarga a media ronda, que retomó la misma sesión.
- **No probado todavía:**
  - un teléfono real;
  - alumnos reales;
  - la calificación con Claude contra la API;
  - la hoja impresa en papel;
  - el modo proyector en una pantalla ancha; solo se probó a 375 px.

## Cómo correrlo

Requiere Python 3.11 o posterior; el banco no usa dependencias externas.

```bash
python -m banco.exportar        # genera, verifica y escribe data/banco.json y web/banco.json
python -m pip install -r requirements.txt
python -m pytest                # pruebas del banco
```

La página no necesita compilación ni dependencias. Node 20 o posterior solo hace falta para las pruebas y para la función del servidor.

```bash
npm test                                         # pruebas del motor y de la calificación (node --test)
python -m http.server 8171 --directory web       # abrir http://localhost:8171
```

Para la calificación con Claude:
1. Instalar el paquete con `npm install`.
2. Desplegar con Netlify: `netlify.toml` publica `web/` y empaqueta `netlify/functions/`.
3. Poner `ANTHROPIC_API_KEY` en las variables de entorno del sitio.

Sin eso, la app funciona igual y lo dice en el revelado.

## Contrato

`data/banco.json` trae `casos`, el catálogo `jugadas` con sus ejemplos resueltos y la lista `demo`. Cada caso tiene esta forma (ver `banco/modelo.py`):

| Campo | Qué es |
|---|---|
| `enunciado`, `lineas` | El problema y la respuesta de la IA en cuatro líneas |
| `texto` | En lectura, el texto, una oración por elemento (se muestran con letras A, B, C…) |
| `tiene_error`, `linea_error`, `linea_corregida` | Si hay error, en qué línea empieza y cómo debía decir |
| `solucion_correcta` | En los casos con error, las cuatro líneas de la solución correcta |
| `respuesta_ia`, `respuesta_correcta` | Lo que concluyó la IA y lo correcto |
| `niveles` | En qué niveles aparece; el nivel 1 no lleva controles, porque ahí el error viene avisado |
| `jugada`, `regla` | La jugada que lo detecta o lo confirma, y el concepto en palabras simples |
| `evidencia` | Los datos con los que el formulario comprueba la prueba del alumno; un esquema por tipo, igual en errores y controles |
| `razones` | Menú de explicaciones del nivel 1, con una sola correcta y en orden barajado |
| `pistas` | Una por forma de fallar; ninguna delata la línea, la oración ni la respuesta |
| `reparacion_piezas` | En lectura, los dos huecos con tres opciones cada uno para armar la línea corregida |
| `verificacion` | Los datos que el verificador recalcula; en lectura, el texto anotado y las cuatro líneas anotadas |

## Licencia

[MIT](LICENSE): cualquiera puede usar, modificar y redistribuir el código y el banco de ejercicios, también con fines comerciales, siempre que conserve el aviso de copyright y la licencia.
