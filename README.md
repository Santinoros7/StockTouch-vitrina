# ☕ StockTouch — vitrina

**Control de stock para locales gastronómicos al paso**, pensado para el encargado cansado de las 23 hs.

El encargado cierra el turno **tocando íconos** en una tablet (lleno / mitad / casi vacío / vacío), aunque no haya wifi. StockTouch calcula cuántos días le dura cada insumo y **le pide al proveedor por WhatsApp** antes de que se acabe.

Este repositorio es una **vitrina**: muestra el producto y el corazón del sistema, el **motor de burn rate y autonomía**, con sus tests. El producto completo (app, API, pagos, multi-tienda) es código propietario y se vende con licencia comercial.

---

## 📸 Cómo se ve

![Cierre de turno en 10 segundos](docs/img/cierre.gif)

| Cierre de turno | Autonomía por insumo |
|---|---|
| ![Cierre de turno](docs/img/cierre-claro.png) | ![Autonomía](docs/img/autonomia-oscuro.png) |
| **Pedido automático al proveedor** | **Caja y copiloto IA** |
| ![Pedidos](docs/img/pedidos-claro.png) | ![Caja](docs/img/caja-oscuro.png) |

---

## 🧱 Stack

- **Frontend:** React 19 + Vite, PWA instalable en tablet, cola offline en `localStorage` + service worker.
- **Backend:** Node.js puro (`node:http` y un mini-router propio), **sin dependencias de producción**.
- **Base de datos:** SQLite nativo de Node (`node:sqlite`), modo WAL, migraciones automáticas.
- **Integraciones:** WhatsApp (Meta Cloud API / Twilio / wa.me), Mercado Pago Checkout Pro, Google Gemini (con motor de reglas local de respaldo).
- **Tests:** `node:test`, sin frameworks.

---

## 🧭 Decisiones técnicas

**Offline-first con cola.** En un local el wifi se corta justo al cierre. Cada cierre, reposición o arqueo se guarda primero en una cola en la tablet y se envía cuando vuelve la conexión. Para que reintentar no duplique datos, cada envío lleva un **id de idempotencia** generado en el cliente y el servidor ignora los repetidos. Si la sesión venció durante la noche, lo pendiente no se descarta: se pide el PIN y se reenvía.

**Backend sin dependencias.** La API usa solo módulos de Node (`node:http`, `node:crypto`, `node:zlib`, `node:sqlite`). Nada que actualizar por vulnerabilidades de terceros, instalación instantánea y un despliegue que es "copiar la carpeta y arrancar".

**SQLite nativo.** Un local gastronómico genera pocos datos y necesita que funcione siempre. Un solo archivo, sin servidor de base de datos aparte, backups con `VACUUM INTO`, y el esquema se migra solo al arrancar.

**Aislamiento multi-tienda.** Cada cliente (tienda) tiene sucursales, y cada consulta verifica que la sucursal pedida sea de la tienda de la sesión. Tres roles: **dueño** (email + contraseña, todo), **encargado** (PIN por sucursal, operación diaria) y **cajero** (la tablet solo permite cerrar turnos). Límites de intentos por IP y bloqueo por sucursal contra fuerza bruta de PINes.

**Lógica pura y testeable.** El algoritmo de stock no toca la base de datos: recibe registros y devuelve números. Por eso se puede mostrar acá aislado y probar con tests simples.

---

## 🧠 El algoritmo: burn rate y autonomía

Código: [`src/burnRate.js`](src/burnRate.js) · Tests: [`tests/burnRate.test.js`](tests/burnRate.test.js) · Niveles: [`src/niveles.js`](src/niveles.js)

El encargado no cuenta unidades: elige un nivel visual. El nivel se convierte en cantidad según la capacidad del insumo (`nivel × capacidad / 100`). Con eso:

```
1. Ordenar los registros del insumo en el tiempo.
2. Cada cierre "se lleva" las reposiciones que entraron desde el cierre anterior.
3. Un punto por día: con varios turnos el mismo día, cuenta el último cierre.
4. Mirar los últimos 3 días (si hay menos de 2 cierres, usar los 2 últimos).
5. Para cada par de días:   consumo = stock anterior + lo que entró − stock actual
6. Burn rate = consumo total / días transcurridos
7. Autonomía = stock actual / burn rate
8. CRÍTICO si autonomía ≤ días de entrega del proveedor + margen
   ALERTA  si autonomía ≤ eso + 2 días
   OK      si no
```

### El ejemplo de los vasos

Vasos en cajas de 500. El proveedor entrega en **1 día** y el insumo tiene **1 día** de margen.

| Día | Nivel que tocó el encargado | Vasos |
|---|---|---|
| 1 | Lleno (100 %) | 500 |
| 2 | Lleno (100 %) | 500 |
| 3 | Mitad (50 %) | 250 |
| 4 | Casi vacío (25 %) | 125 |

- Consumo: 0 + 250 + 125 = **375 vasos en 3 días → 125 vasos por día**.
- Quedan 125 vasos → **1 día de autonomía**.
- Umbral crítico: 1 día de entrega + 1 de margen = 2 días. Como 1 ≤ 2 → **CRÍTICO**.
- StockTouch le escribe a Packaging Express: *"Necesitamos 500 vasos. Nos quedan aprox. 1 día."*

Casos que cubren los tests: reposiciones (no se leen como consumo negativo), días salteados (local cerrado el domingo), feriados largos, mercadería que llega después del cierre, insumos sin historial, fecha estimada de quiebre, tendencia de consumo y estacionalidad de fin de semana.

### Correr los tests

Requiere Node.js 22.13 o superior. Sin dependencias:

```bash
npm test
```

---

## 💡 Qué aprendí

## Qué aprendí

StockTouch lo construí con asistencia de IA (Claude Code). [Vengo de programar en C, C++, Java y Python en la facultad; este proyecto es en JavaScript.] Lo más valioso no fue escribir código, sino aprender a dirigir, revisar y desconfiar del código generado.

**Que algo funcione no significa que sea seguro.** Una auditoría del proyecto encontró fallas que ninguna prueba manual mostraba: rutas que devolvían datos de otra tienda sin iniciar sesión, planes pagos que se activaban sin cobrar, un reset de demo que borraba la base y un límite de intentos que se esquivaba falseando `X-Forwarded-For`. Las cerré una por una, cada una con un test que fallaba antes del arreglo y pasaba después. Aprendí que un test que pasa no alcanza: tiene que probar el ataque.

**El primer arranque también es código.** Revisando qué pasaba con una base vacía en producción, apareció una cuenta demo con clave conocida que se creaba sola. También que una sucursal sin PIN recibía "1234" y que las credenciales de WhatsApp de cada tienda estaban en texto plano: ahora se cifran con AES-256-GCM y se migran solas al arrancar.

**El tiempo es más difícil de lo que parece.** El servidor fechaba en UTC y los locales cierran pasada la medianoche, así que un cierre de la 1 de la mañana caía en el día equivocado. Hoy el "día operativo" corta a las 05:00 en hora de Argentina. En el camino apareció un error clásico de JavaScript: `Number(valor) || 0` trata un `0` puesto a propósito como si no existiera.

**Offline-first exige pensar en los reintentos.** Los cierres sin conexión van a una cola en la tablet. Hubo que garantizar que no se pierdan si la sesión vence, que un reintento no duplique registros y que dos cierres del mismo día no se pisen.

**Probar como un cliente nuevo encuentra otra clase de errores.** Una prueba automatizada que se registra desde cero en tablet y celular encontró que un insumo nuevo quedaba asignado al primer proveedor de la lista: el pedido de vasos le iba a llegar a la proveedora de lácteos. Y que el primer día, sin historial, la app no mostraba nada útil. La solución fue de producto: alertar con un botón de WhatsApp, sin mandar mensajes automáticos con datos insuficientes.

**Entregar software es más que el código.** Para venderlo armé las licencias, separé un repo privado de esta vitrina pública, generé el paquete con `git archive` y lo probé descomprimido desde cero. También aprendí a recuperar una rama borrada con el reflog y por qué no conviene reescribir el historial.

---

## 📦 Sobre el producto completo

Este repositorio incluye solo el motor de cálculo y las capturas. La aplicación completa (PWA, API, multi-tienda, WhatsApp, pagos, copiloto IA, documentación de instalación y despliegue) es **software propietario** y se ofrece con **licencia comercial**. Si te interesa, escribime.

## 👤 Autor

**Santino Ros** · [GitHub @Santinoros7](https://github.com/Santinoros7)

Desarrollado con asistencia de IA (Claude Code); producto, arquitectura y pruebas a cargo del autor.

## 📄 Licencia

El código de este repositorio se publica bajo la [PolyForm Noncommercial License 1.0.0](LICENSE): podés leerlo, usarlo y modificarlo para fines **no comerciales**. Para uso comercial hace falta una licencia aparte.
