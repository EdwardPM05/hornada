# Hornada

ERP para una panadería. Decide cuánto hornear mañana, a qué hora prender cada horno, qué comprar y cuánto se gana con cada pan.

![Pantalla de inicio](capturas/hoy.webp)

## Qué resuelve

- **Cuánto hornear.** Compara cada día con el mismo día de las últimas cuatro semanas, descuenta lo que sobró y redondea a latas completas.
- **A qué hora empezar.** Programa amasado, fermentación y horno hacia atrás desde la hora de apertura, sin cruzar dos productos en el mismo horno.
- **Qué comprar.** Cruza el plan con el almacén y con lo que ya viene en camino, y pide en paquetes enteros a cada proveedor.
- **Almacén por lotes.** Sale primero lo que vence antes. Lo vencido no cuenta como stock.
- **Costo real.** Cada hornada guarda lo que costaron de verdad los lotes que usó, no un precio promedio.
- **Venta en mostrador.** Vitrina con fotos, ticket con Yape, efectivo o tarjeta, y vuelto. Una venta de hoy se puede anular: los panes vuelven a la vitrina y el dinero sale de la caja.
- **Cuadre de caja.** Separa lo cobrado por medio de pago y dice si en el cajón sobra o falta.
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

Abre con una panadería de muestra que se genera sola. Los datos son inventados y se guardan solo en el navegador; no hay servidor. Desde el primer cambio que hagas se conservan de un día a otro, se actualizan entre pestañas y se pueden descargar como copia para abrirlos en otra computadora.

## Cómo está hecho

React 19 y TypeScript en modo estricto. Toda la lógica está en `src/motor` y no conoce la pantalla:

| Archivo | Qué hace |
|---|---|
| `recetas.ts` | Abre recetas que contienen otras recetas y detecta si una se incluye a sí misma |
| `almacen.ts` | Lotes, vencimientos y salida por fecha |
| `produccion.ts` | Pronóstico por día de la semana y programa de hornos |
| `compras.ts` | Necesidades netas y pedidos por proveedor |
| `acciones.ts` | Hornear, vender, recibir y anular. Si algo no alcanza, no cambia nada |
| `numeros.ts` | Márgenes, merma, caja y exportación a CSV |
| `guardado.ts` | Revisa por completo lo guardado y las copias antes de abrirlas |

```bash
npm test
```

## Seguridad

Lo que se lee del navegador o de un archivo pasa por `guardado.ts`: si una cantidad, una fecha o una receta no cuadra, no se abre. El CSV no deja pasar textos que Excel ejecutaría como fórmula, y la versión publicada lleva una política que solo permite cargar archivos propios.

## Lo que no hace

No emite boletas electrónicas, no maneja usuarios y no sincroniza varias computadoras.

## Fotos

Son de Wikimedia Commons, con licencia libre. Autoría, licencia y enlace están en `src/datos/fotos.ts` y al pie de cada foto en Recetas.

## Licencia

MIT
