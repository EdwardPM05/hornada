# Hornada

ERP para una panadería. Decide cuánto hornear mañana, a qué hora prender cada horno, qué comprar y cuánto se gana con cada pan.

![Pantalla de inicio](capturas/hoy.webp)

## Qué resuelve

- **Cuánto hornear.** Compara cada día con el mismo día de las últimas cuatro semanas, descuenta lo que sobró y redondea a latas completas.
- **A qué hora empezar.** Programa amasado, fermentación y horno hacia atrás desde la hora de apertura, sin cruzar dos productos en el mismo horno.
- **Qué comprar.** Cruza el plan con el almacén y con lo que ya viene en camino, y pide en paquetes enteros a cada proveedor.
- **Almacén por lotes.** Sale primero lo que vence antes. Lo vencido no cuenta como stock.
- **Costo real.** Cada hornada guarda lo que costaron de verdad los lotes que usó, no un precio promedio.
- **Venta en mostrador.** Ticket con Yape, efectivo o tarjeta, y botón de deshacer.
- **Números.** Venta, costo de insumos, merma y margen por producto, con descarga para Excel.

| Plan de hornada | Compras |
|---|---|
| ![Plan de hornada](capturas/hornear.webp) | ![Compras](capturas/compras.webp) |

| Recetas y costos | Números |
|---|---|
| ![Recetas](capturas/recetas.webp) | ![Números](capturas/numeros.webp) |

## Probarlo

```bash
npm install
npm run dev
```

Abre con una panadería de muestra que se genera sola cada día. Los datos son inventados y se guardan solo en el navegador; no hay servidor.

## Cómo está hecho

React 19 y TypeScript en modo estricto. Toda la lógica está en `src/motor` y no conoce la pantalla:

| Archivo | Qué hace |
|---|---|
| `recetas.ts` | Abre recetas que contienen otras recetas y detecta si una se incluye a sí misma |
| `almacen.ts` | Lotes, vencimientos y salida por fecha |
| `produccion.ts` | Pronóstico por día de la semana y programa de hornos |
| `compras.ts` | Necesidades netas y pedidos por proveedor |
| `acciones.ts` | Hornear, vender, recibir y anular. Si algo no alcanza, no cambia nada |
| `numeros.ts` | Márgenes, merma y exportación a CSV |

```bash
npm test
```

## Lo que no hace

No emite boletas electrónicas, no maneja usuarios y no sincroniza varias computadoras.

## Licencia

MIT
