# Simulador de montacargas (Forklift Simulator)

Idiomas: [English](README.md) · **Español**

**[Juega en el navegador](https://forklift-simulator.pages.dev/?lang=es)** · gratis, sin descarga ni cuenta.

Forklift Simulator es un juego 3D realista de montacargas que corre en el navegador. Llegas a pie, te pones el EPP, rodeas el equipo para la inspección previa al turno, subes con tres puntos de apoyo, te abrochas el cinturón, arrancas el motor a GLP y trabajas un turno completo: descargar un tráiler de entrada, almacenar tarimas en el rack y cargar el tráiler de salida. Un evaluador de seguridad califica el turno según OSHA 29 CFR 1910.178.

## Qué incluye

- **Un montacargas real, con sus números:** contrabalanceado de 2.5 t (5,000 lb) a GLP, llantas neumáticas, dirección trasera, pedal de avance lento, mástil triple con elevación libre, inclinación, desplazador lateral y placa de capacidad que se reduce con la altura y el centro de carga.
- **Física, no animación:** horquillas, mástil y carro forman parte del cuerpo rígido (Rapier). Una carga alta mueve el centro de gravedad y el equipo puede volcar.
- **El trabajo completo:** inspección de 14 puntos, cambio del cilindro de GLP en la jaula, puertas de andén, sujetadores de tráiler, rampas niveladoras, racks y tráileres de 53 pies.
- **Evaluación tipo OSHA:** cada infracción cita su referencia (1910.178...), que se deja en su forma original.

## Idioma

El HUD, los menús, las indicaciones y los botones táctiles están en inglés, español, portugués (Brasil), francés, alemán y chino simplificado. El juego elige el idioma así:

1. el parámetro `?lang=` (`en`, `es`, `pt-BR`, `fr`, `de`, `zh-CN`), o la opción `lang` al incrustarlo;
2. el idioma elegido en el menú (🌐), que se guarda en el navegador;
3. el idioma del navegador;
4. inglés.

Algunos mensajes generados por la simulación todavía aparecen en inglés.

## Controles

| Acción | Teclado | Mando |
|---|---|---|
| Acelerador / freno | <kbd>W</kbd> / <kbd>S</kbd> | RT / LT |
| Dirección (ruedas traseras) | <kbd>A</kbd> <kbd>D</kbd> | Stick izquierdo |
| Pedal de avance lento | <kbd>Q</kbd> | LB |
| Palanca adelante / neutral / reversa | <kbd>F</kbd> <kbd>N</kbd> <kbd>R</kbd> | Cruceta |
| Subir / bajar horquillas | <kbd>I</kbd> / <kbd>K</kbd> | Stick derecho arriba/abajo |
| Inclinar el mástil atrás / adelante | <kbd>J</kbd> / <kbd>L</kbd> | Stick derecho izquierda/derecha |
| Llave (mantener para arrancar) | <kbd>T</kbd> | Start |
| Cinturón / freno de estacionamiento / claxon | <kbd>B</kbd> / <kbd>P</kbd> / <kbd>H</kbd> | Y / B / X |
| Subir / bajar, usar | <kbd>E</kbd> | A |
| Cámara | <kbd>C</kbd> | Back |
| Tareas / ayuda / pausa | <kbd>Tab</kbd> / <kbd>F1</kbd> / <kbd>Esc</kbd> | |

## Ejecutarlo localmente

Necesitas Node 20 o superior.

```sh
git clone https://github.com/nirholas/forklift-simulator.git
cd forklift-simulator
npm install
npm run dev          # juego en http://localhost:5173/?lang=es
```

La documentación completa (servidor MCP para agentes de IA, flota autónoma, registros firmados, incrustación) está en el [README en inglés](README.md). Las guías de seguridad del sitio están solo en inglés.

Licencia MIT.
