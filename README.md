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
| Diagnosticar el nivel real | Los errores que el alumno deja pasar dicen qué concepto no domina, y su confianza dice si lo sabe. El docente ve el mapa del grupo. | El banco ya trae tipo, nivel y evidencia por caso; el tablero está por hacer. |
| Dar una pista, no la respuesta | Cada caso trae una pista por forma de fallar. Son jugadas de verificación y nunca mencionan la línea ni la respuesta. | Hecho en el banco; el código lo comprueba. |
| Pedir el razonamiento | Para aceptar o rechazar, el alumno da una prueba que el código comprueba con la evidencia del caso. Claude califica la explicación libre contra la verdad del banco. | El contrato está hecho; el flujo y la calificación con Claude están por hacer. |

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
| Banco de la tanda 1: 8 tipos, 90 casos (45 con error y 45 controles), todos de cuatro líneas, con solución completa, evidencia por tipo y los dos casos del pitch | Hecho |
| Verificador y 168 pruebas | Hecho |
| Revisión por dos personas de la redacción y de las pistas | Por hacer |
| Más casos escritos a mano (hoy 3 con error y 3 controles por tipo) | Por hacer |
| Opciones de reparación guiada (una línea corregida bien y otra plausible pero mal) | Por hacer |
| Flujo del alumno (veredicto, confianza, prueba, pista, reparación, resumen) | Por hacer |
| Calificación de la explicación libre con Claude, contra la verdad del banco | Por hacer |
| Tablero del docente y modo proyector | Por hacer |
| Tandas 2 y 3 del banco | Por hacer |

Tipos de la tanda 1:

| Tipo | Ejemplo | Jugada |
|---|---|---|
| Signo al distribuir | `6 − 4(x + 4)` → `6 − 4x + 16` | Sustituir |
| Desigualdad entre un negativo | `−2x > 8` → `x > −4` | Sustituir |
| Porcentajes sucesivos | «sube 20 % y baja 20 %, se cancelan» | Caso extremo |
| Proporción inversa como directa | más albañiles tardan más días | Estimar |
| Respuesta correcta, razonamiento inválido | `16/64`: «tacho el 6» y queda `1/4` | Contraejemplo |
| Si..., entonces... al revés | «si es múltiplo de 4 es par; es par; es múltiplo de 4» | Contraejemplo |
| Negar «todos» como «ninguno» | «es falso que todos aprobaron; nadie aprobó» | Contraejemplo |
| Complacencia | la IA le da la razón al alumno que se equivocó | Rehacer la cuenta |

## Cómo correrlo

Requiere Python 3.11 o posterior. El banco no usa dependencias externas.

```bash
python -m banco.exportar        # genera, verifica y escribe data/banco.json
python -m pip install -r requirements.txt
python -m pytest                # pruebas
```

Si un caso no pasa el verificador, `banco.exportar` no escribe nada y termina con código 1. Una prueba comprueba que `data/banco.json` es exactamente lo que genera el código.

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
