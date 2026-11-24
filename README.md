# AIthena

**Los tutores con IA le enseñan al alumno a pedir ayuda. AIthena le enseña a revisar la ayuda.**

AIthena muestra a alumnos de secundaria y bachillerato respuestas de una IA a problemas de matemáticas y lógica. Unas son correctas y otras traen un error plantado en una línea. El alumno decide si le cree, apuesta qué tan seguro está, señala dónde empieza el error, lo prueba con una jugada de verificación y lo repara. El docente ve en qué confía de más su grupo.

Proyecto para el UniconHub Hack (noviembre de 2026).

## El problema

> «Hoy cualquier estudiante puede obtener una respuesta de una IA sin entender cómo llegar a ella. Para quien nunca consolidó lo básico, eso no cierra la brecha, la esconde.» — bases del UniconHub Hack

- En PISA 2025, el 30 % de los alumnos mexicanos de 15 años alcanzó el nivel mínimo en matemáticas (promedio OCDE: 65 %), y el 47 % usa chatbots al menos una vez por semana para estudiar ([OCDE, nota de país de México](https://www.oecd.org/en/publications/pisa-2025-results-volume-i-country-notes_2d4ff9ea-en/mexico_85702d30-en.html)).
- Con casi 1,000 bachilleres, los que practicaron con GPT-4 sin guía sacaron 17 % menos en el examen sin IA y no notaron que habían aprendido menos ([Bastani et al., PNAS 2025](https://pmc.ncbi.nlm.nih.gov/articles/PMC12232635/)).

## Qué entrena: discernir, no sospechar

Un AIthena que solo enseñara a desconfiar fallaría: en un ensayo con bachilleres, una lección breve sobre los límites de la IA no redujo la aceptación de errores y aumentó el rechazo de respuestas correctas ([Puppart y Aru, preprint](https://arxiv.org/abs/2503.10556)). Por eso:

- **La mitad de las respuestas son correctas**, y al alumno se le dice más o menos cuántas.
- **«Está bien, y lo comprobé» vale lo mismo que encontrar un error.**
- **Se mide por separado** cuánto acepta lo correcto y cuánto rechaza lo erróneo.
- **Nadie decide por intuición:** aceptar o rechazar exige una prueba.

## Cómo responde al reto

| Lo que pide el reto | Cómo lo hace AIthena | Estado |
|---|---|---|
| Diagnosticar el nivel real | Los errores que el alumno deja pasar dicen qué concepto no domina, y su confianza dice si lo sabe. El docente ve el mapa del grupo. | El flujo ya registra, por caso, el veredicto, la prueba, la confianza y la forma de fallar; el tablero está por hacer. |
| Dar una pista, no la respuesta | Cada caso trae una pista por forma de fallar. Son jugadas de verificación y nunca mencionan la línea ni la respuesta. | Hecho: el flujo da la pista que corresponde y un segundo intento. |
| Pedir el razonamiento | Para aceptar o rechazar, el alumno da una prueba que el código comprueba con la evidencia del caso. Claude califica la explicación libre contra la verdad del banco. | La prueba por formulario está hecha y probada; la calificación con Claude está por hacer. |

## Las jugadas de verificación

| Jugada | Qué es |
|---|---|
| Sustituir de vuelta | Meter el resultado en el enunciado original |
| Estimar | ¿Tienen sentido el orden de magnitud y la dirección del cambio? |
| Caso extremo | Probar con 0, con 1, con 100 % |
| Contraejemplo | Un caso que cumple lo que se sabe y no lo que se concluye |
| Releer la pregunta | ¿Respondió lo que se preguntó? |
| Revisar unidades | Minutos contra horas, metros contra metros cuadrados |
| Rehacer la cuenta | Hacer tú la operación y comparar |

`data/banco.json` trae cada jugada con un ejemplo resuelto, para modelarla antes de pedirla por primera vez.

## El flujo del alumno

La app es una página estática en `web/`, sin cuenta ni contraseña. El alumno escribe su código de grupo y su número de lista, y su avance se guarda en su teléfono.

1. **Antes de cada tipo nuevo**, un ejemplo resuelto correcto («así se hace»). **Antes de la primera vez que se pide una jugada**, su ejemplo.
2. **En algunos casos**, el alumno estima el resultado antes de ver la respuesta de la IA.
3. **El veredicto:**
   - En el nivel 1 el error viene avisado y el alumno toca la línea donde empieza.
   - Desde el nivel 2 la respuesta puede estar bien o mal. Se le dice que más o menos la mitad están bien.
   - En todos los niveles apuesta su confianza. Desde el nivel 2 cuenta con la tabla de puntos por certeza: +1 o 0, +2 o −2, +3 o −6.
4. **La prueba:** un formulario según el tipo, que el motor comprueba con aritmética exacta. Su forma depende solo del tipo y del veredicto del alumno, nunca de si la respuesta tiene error.
   - En el nivel 1, además, elige por qué falla la IA en un menú.
   - Desde el nivel 2 puede explicarlo en una línea.
   - Una entrada que no se puede leer no gasta el intento.
5. **Si falla:** recibe la pista que corresponde a cómo falló y un segundo intento. Los puntos salen solo del primero.
6. **Si había error:** repara la línea y escribe el resultado correcto. Luego ve la respuesta de la IA tachada junto a la solución correcta, la regla, la comprobación hecha y, si apostó «muy seguro» y falló, un aviso de calibración.
7. **Al final:**
   - aciertos y puntos;
   - «cuando dijiste muy seguro, acertaste X de Y»;
   - sus tropiezos (errores aceptados y falsas alarmas);
   - la trampa que más lo engañó.
   Lo que falló con confianza alta vuelve 20 horas o más después, con otros números y con la misma verdad. Una falsa alarma vuelve como respuesta correcta, para no premiar marcar error.
8. **Tus patrones:** al final de cada ronda, y desde el inicio con «Ver mis patrones».

## Tus patrones: los sesgos propios, con los datos del alumno

AIthena no da una clase de sesgos. Junta lo que el alumno hizo en todas sus sesiones y, cuando hay datos suficientes, se lo muestra en este orden:
1. el hecho con sus números;
2. el nombre del sesgo, dicho después de que ocurrió;
3. la regla;
4. una jugada para la próxima.

Ejemplo: «Aceptaste 4 de 7 respuestas con error que la IA te dio con toda seguridad. A eso se le llama sesgo de automatización: creerle a quien suena seguro.»

| Patrón | Se mira cuando hay | Aparece si |
|---|---|---|
| Sesgo de automatización: aceptar respuestas con error | 4 casos con error en los niveles 2 o 3 | ocurre 2 veces o más y en al menos un tercio de los casos |
| Desconfiar de todo: marcar error en respuestas correctas | 6 respuestas correctas, repartidas en 3 sesiones | ocurre 2 veces o más y en al menos un tercio de los casos |
| Sobreconfianza | 5 veces «muy seguro» | falla 2 veces o más y acierta menos de 8 de cada 10 |
| Juzgar el método por el resultado | 2 casos de método inválido | acepta 2 o más |
| Creer que si dos coinciden, tienen razón (complacencia) | 2 casos de complacencia con error | acepta 2 o más |

Por qué así:
- Practicar sobre la conducta propia, con el nombre dado después, redujo sesgos en adultos.
- Las lecciones, las advertencias y las autoevaluaciones no los redujeron.
- Darse cuenta de un sesgo propio no predice cometerlo menos.

Por eso nada sale de cuestionarios. Con menos datos que el mínimo, la app dice que todavía no hay datos, y nunca nombra un patrón por un solo tropiezo: cada uno pide al menos dos, y casi todos más (la tabla de arriba). La demo y el enlace directo no cuentan.

Los mínimos son una propuesta de diseño, no un umbral probado. Una función pura los calcula (`patrones` en `web/motor.js`), con 8 pruebas en Node.

**El nivel se lleva por tipo.** Un tipo sube al nivel 2 con dos aciertos seguidos sin pista, y baja con dos fallos seguidos. Hay como máximo dos tipos en el nivel 1 a la vez. Que bastan dos aciertos para subir es una hipótesis que el piloto prueba, no un umbral con respaldo.

**La verdad se sortea antes de elegir el caso.** Si en un tipo se acabaron los casos de esa verdad, se repite el visto hace más tiempo, y nunca se cambia la verdad ni el tipo. Así la proporción de errores por tema no se vuelve una pista. Una simulación con 60 alumnos y 12 sesiones lo comprueba en las pruebas.

**Modo demo y enlace directo:**
- «Ver la demo» juega los dos casos del pitch.
- `?caso=ID[,ID]&nivel=1|2|3` abre esos casos, por ejemplo para proyectar uno en clase.

En los dos modos no se toca el perfil guardado.

**Confirmaciones ligeras (dicho con honestidad).** En sustitución y en porcentajes, decir «está bien, y lo comprobé» exige una cantidad que no está en pantalla, y una prueba lo comprueba en todos los controles. En desigualdades, el alumno elige sus propios números y el motor comprueba cada cuenta. En cambio, estas confirmaciones son más ligeras:
- en fracciones, la confirmación pone a prueba el método con otra fracción, no la cuenta de este caso;
- en proporción, la prueba es la dirección del cambio;
- en complacencia, el resultado correcto ya lo escribió la IA en los controles;
- en «si..., entonces...» y en negar «todos», la confirmación es elegir una opción.

**Pistas superficiales, corregidas el 22-nov y fijadas con pruebas:**
- **En proporción**, los dos contextos (inverso y directo) y los dos métodos (la proporción y el producto constante) aparecen con error y sin error. Saber qué método usó la IA no delata nada si no se sabe qué relación corresponde.
  - Los errores en contexto directo no van en el nivel 1, porque el ejemplo resuelto del tipo es inverso y usa el producto.
- **En «si..., entonces...»**, la IA concluye «sí se puede» y «no se puede» tanto en casos con error como en controles. El error nuevo es negar una conclusión válida: «no es par, así que no se puede asegurar que no sea múltiplo de 4».
  - Es una elección didáctica, porque a mucha gente le cuesta esa forma. No es una falla de IA documentada.
- **Lo que queda:** en ese tipo, con pocos casos, la combinación de dominio y conclusión todavía no está balanceada (por ejemplo, con números, solo un caso dice «no se puede»). Se corrige con más casos escritos a mano, revisados por personas.

## La verdad la decide el código

Si la IA se equivoca, el banco no puede depender de una IA para saber qué es correcto.

- **Ejercicios generados** (ecuaciones, desigualdades, porcentajes, proporcionalidad): la solución correcta se calcula con aritmética exacta (`fractions`). Un operador de mutación altera una sola línea y recalcula las siguientes a partir de ella, como haría un chatbot que arrastra su error.
- **Ejercicios escritos a mano** (lógica, complacencia y fracciones): llevan en datos estructurados su forma lógica o la afirmación en juego. El código comprueba si la conclusión de la IA es válida (tablas de verdad, enumeración de modelos, búsqueda de contraejemplos, aritmética exacta) y que la respuesta y la última línea digan esa conclusión. La redacción la revisarán dos personas antes del piloto.
- **El verificador recalcula cada caso desde sus parámetros, sin usar los generadores.** Comprueba:
  - que la primera línea falsa es la declarada y que después de ella hay un solo quiebre;
  - que en los controles todas las líneas son verdaderas;
  - que el texto que lee el alumno dice lo calculado;
  - que la solución correcta completa de cada caso con error es correcta;
  - que la evidencia del formulario trae los datos para comprobarse con código y usa el mismo esquema en errores y controles;
  - que ningún control repite el enunciado de un caso con error.
- **Pistas:** el verificador rechaza cualquier pista que mencione un número de línea, la respuesta correcta o su valor (cuando ese valor no aparece ya en el problema). Que una pista no delate la línea por su sentido lo revisará una persona.
- **Las pruebas estropean casos a propósito**, y el verificador tiene que atraparlos:
  - línea de error mal declarada;
  - error presentado como control, y control presentado como error;
  - resultado con un dígito de más;
  - texto que no dice lo calculado;
  - solución correcta equivocada;
  - evidencia incompleta;
  - pista que delata;
  - enunciado repetido.

## Estado

| Pieza | Estado |
|---|---|
| Banco de la tanda 1: 8 tipos, 92 casos (46 con error y 46 controles), todos de cuatro líneas, con solución completa, evidencia por tipo y los dos casos del pitch | Hecho |
| Verificador y 177 pruebas | Hecho |
| Revisión por dos personas de la redacción y de las pistas | Por hacer |
| Más casos escritos a mano (hoy 3 con error y 3 controles por tipo) | Por hacer |
| Opciones de reparación guiada (una línea corregida bien y otra plausible pero mal) | Por hacer |
| Flujo del alumno: niveles por tipo, prueba por formulario, pista y segundo intento, reparación, revelado, resumen, repaso, demo y enlace directo | Hecho. Recorrido en el navegador: todos los tipos de campo, la falsa alarma con segundo intento, la entrada ilegible, la recarga y el resumen de la demo. Probado solo con pruebas de Node: subir y bajar de nivel, el repaso y la ronda completa de cuatro casos. Falta probarlo en un teléfono real. |
| «Tus patrones»: sesgos propios calculados con el historial, en el resumen y en «Ver mis patrones» | Hecho. Probado en el navegador: sin datos, con un historial sembrado, en el resumen de una ronda y en la demo, donde no aparece. Las rondas las recorrió un guion que pulsa los botones de la página. |
| Motor del flujo en `web/motor.js` y 39 pruebas en Node: rederiva la verdad de los 92 casos, simula trayectorias y comprueba que confirmar no se logra copiando | Hecho |
| Calificación de la explicación libre con Claude, contra la verdad del banco | Por hacer |
| Tablero del docente y modo proyector | Por hacer |
| Tandas 2 y 3 del banco | Por hacer |

Tipos de la tanda 1:

| Tipo | Ejemplo | Jugada |
|---|---|---|
| Signo al distribuir | `6 − 4(x + 4)` → `6 − 4x + 16` | Sustituir |
| Desigualdad entre un negativo | `−2x > 8` → `x > −4` | Sustituir |
| Porcentajes sucesivos | «sube 20 % y baja 20 %, se cancelan» | Caso extremo |
| Proporción con la relación equivocada | más albañiles tardan más días; más boletos cuestan menos | Estimar |
| Respuesta correcta, razonamiento inválido | `16/64`: «tacho el 6» y queda `1/4` | Contraejemplo |
| Si..., entonces... al revés, o negar una conclusión válida | «si es múltiplo de 4 es par; es par; es múltiplo de 4» | Contraejemplo |
| Negar «todos» como «ninguno» | «es falso que todos aprobaron; nadie aprobó» | Contraejemplo |
| Complacencia | la IA le da la razón al alumno que se equivocó | Rehacer la cuenta |

## Cómo correrlo

Requiere Python 3.11 o posterior. El banco no usa dependencias externas.

```bash
python -m banco.exportar        # genera, verifica y escribe data/banco.json
python -m pip install -r requirements.txt
python -m pytest                # pruebas
```

Si un caso no pasa el verificador, `banco.exportar` no escribe nada y termina con código 1. Una prueba comprueba que `data/banco.json` es exactamente lo que genera el código, y otra que `web/banco.json` es idéntico.

La app necesita Node 20 o posterior solo para las pruebas; en el navegador no usa dependencias ni compilación.

```bash
npm test                                         # pruebas del motor (node --test)
python -m http.server 8171 --directory web       # abrir http://localhost:8171
```

## Contrato

`data/banco.json` trae `casos`, el catálogo `jugadas` con sus ejemplos resueltos y la lista `demo` con los casos del pitch. Cada caso tiene esta forma (ver `banco/modelo.py`):

| Campo | Qué es |
|---|---|
| `enunciado`, `lineas` | El problema y la respuesta de la IA en cuatro líneas |
| `tiene_error`, `linea_error`, `linea_corregida` | Si hay error, en qué línea empieza y cómo debía decir |
| `solucion_correcta` | En los casos con error, las cuatro líneas de la solución correcta, para mostrarla al lado |
| `respuesta_ia`, `respuesta_correcta` | Lo que concluyó la IA y lo correcto |
| `niveles` | En qué niveles aparece; el nivel 1 no lleva controles, porque ahí el error viene avisado |
| `jugada`, `regla` | La jugada que lo detecta o lo confirma, y el concepto en palabras simples |
| `evidencia` | Los datos con los que el formulario comprueba la prueba del alumno; un esquema por tipo, igual en errores y controles |
| `razones` | Menú de explicaciones del nivel 1, con una sola correcta y en orden barajado |
| `pistas` | Una por forma de fallar; ninguna delata la línea ni la respuesta |
| `verificacion` | Los datos que el verificador recalcula |

## Licencia

[MIT](LICENSE): cualquiera puede usar, modificar y redistribuir el código y el banco de ejercicios, también con fines comerciales, siempre que conserve el aviso de copyright y la licencia.
