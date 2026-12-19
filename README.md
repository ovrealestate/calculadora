# Calculadora de precios — estilo iPhone

PWA móvil en español, sin dependencias, cuentas ni servicios externos. Todos los cálculos se realizan en el dispositivo. Los importes se muestran en pesos con símbolo $. El carrito activo (nombre, clave, material y precio seleccionado) se guarda localmente en ese mismo dispositivo hasta AC/Nueva venta.

## Abrir en VS Code
1. Descomprime el ZIP en una carpeta y abre esa carpeta en VS Code.
2. Usa la extensión Live Server y abre `index.html` con “Open with Live Server”. También puedes ejecutar `python3 -m http.server 8080` en esa carpeta y abrir http://localhost:8080.
3. No abras el HTML mediante doble clic para probar instalación/offline: esas funciones requieren HTTPS o localhost.

## Publicar en Cloudflare Pages (sin compilación)
1. Inicia sesión en https://dash.cloudflare.com/.
2. Entra a **Workers & Pages** y crea una aplicación de **Pages**. Elige **Use direct upload / Carga directa** (los nombres pueden variar según el idioma).
3. Asigna un nombre, por ejemplo `calculadora-precios`.
4. Arrastra `calculadora-precios.zip`, o la carpeta descomprimida. `index.html` está en la raíz del ZIP.
5. Publica con **Deploy site**. No necesitas instalar paquetes, configurar backend ni ejecutar una compilación.
6. Abre la dirección HTTPS que entrega Cloudflare, por ejemplo `https://calculadora-precios.pages.dev` (depende de la disponibilidad del nombre).
7. Espera “Lista para usar sin conexión” y comparte esa dirección con las empleadas.

Documentación oficial: https://developers.cloudflare.com/pages/get-started/direct-upload/

## Instalar en celulares
- **iPhone:** abre el enlace HTTPS en Safari → Compartir → Agregar a pantalla de inicio → Agregar. Si aparece “Abrir como app”, actívalo.
- **Android:** abre el enlace en Chrome y toca “Instalar calculadora” cuando aparezca, o usa el menú → Instalar aplicación / Agregar a pantalla de inicio.
- Abre una vez con internet y espera “Lista para usar sin conexión”. Después funciona en modo avión, incluso al cerrarla y volverla a abrir, mientras el navegador conserve los datos del sitio. Si se borran, abre nuevamente con internet.

## Diseño
Fondo negro, números blancos y teclas redondas grises y naranjas, inspirados en la calculadora de iPhone. Usa el teclado numérico en pantalla. Las teclas ORO, PLATA y ARGOLLAS seleccionan el material; AC / Nueva venta vacía el carrito con confirmación (o permite limpiar solo la clave); ⌫ borra el último dígito. El cálculo se actualiza al escribir, + agrega un producto y = abre el resumen.

## Uso
Selecciona ORO, PLATA o ARGOLLAS e ingresa la clave. Los precios cambian al escribir. “AC / Nueva venta” permite limpiar la clave o vaciar el carrito con confirmación. Acepta punto o coma decimal, sin separadores de miles. Cero es válido; negativos y texto no lo son. Límite: 30 caracteres en la clave y precio de lista de $999,999,999.

## Fórmulas centralizadas en app.js
`RULES` contiene multiplicadores y descuentos; `calculate` utiliza fracciones decimales exactas y BigInt, sin redondeo en ningún paso.

| Material | Precio de lista | Primera opción | Segunda opción |
| --- | --- | --- | --- |
| ORO | clave × 2.9 | lista × 0.70 (−30%) | primera opción × 0.95 (+ −5%) |
| PLATA | clave × 255 | lista × 0.85 (efectivo) | lista × 0.85 (tarjeta) |
| ARGOLLAS | clave × 3.2 | lista × 0.75 (efectivo) | lista × 0.80 (tarjeta) |

En ORO el segundo descuento es sucesivo (equivale a un 33.5% total, no a un 35%). Se conservan todos los decimales durante los cálculos. Únicamente se redondea cada importe mostrado al peso entero más cercano (0.50 o más sube).

Ejemplo ORO con clave 1795:
- Precio de lista: $5,206 (valor exacto $5,205.50).
- Descuento −30%: $3,644 (valor exacto $3,643.85).
- + −5%: $3,462 (valor exacto $3,461.6575).

## Actualizar
Edita los archivos, cambia el nombre `CACHE` en `sw.js` (por ejemplo a `calculadora-precios-v10`) y carga de nuevo la carpeta completa desde una nueva implementación del mismo proyecto Pages. Con internet, abre la app para que descargue la actualización; cierra todas sus ventanas y pestañas y vuelve a abrirla para activar la nueva versión. La nueva versión se activa automáticamente al descargar todos los archivos.

## Comprobar antes de usar
Prueba los ejemplos anteriores; cambia entre materiales; prueba una clave decimal y “Nueva consulta”. Espera el aviso offline, activa modo avión y recarga. Comprueba la instalación en tus dispositivos iPhone y Android.

## Archivos
- index.html: interfaz y accesibilidad.
- styles.css: diseño adaptable.
- app.js: reglas, cálculo e interacción.
- manifest.json: instalación.
- sw.js: caché offline.
- icons/: iconos PNG, incluido Apple Touch y maskable.
- _headers: política de actualización para Cloudflare.

No requiere un proceso de build. No incluye analítica ni envía claves a ningún servidor.

## Versión 3: pantalla compacta
Interfaz negra estilo iPhone que se ajusta proporcionalmente al ancho y alto disponibles. La ayuda e instalación están en el botón ?. En horizontal o con una ventana muy pequeña las teclas se reducen: se recomienda posición vertical para comodidad. Se mantiene habilitado el zoom de accesibilidad.

Publica este ZIP completo en el MISMO proyecto de Cloudflare Pages. Abre la dirección con internet y recarga; esta versión activa automáticamente su caché nuevo. Si vienes de una versión anterior, cierra y vuelve a abrir la app una vez para cargar el nuevo diseño. El ZIP local por sí solo no cambia un sitio ya publicado.

## Versión 5
PLATA tiene 15% de descuento tanto en efectivo como en tarjeta. Se mantiene el redondeo de la versión 4 y los descuentos de ORO y ARGOLLAS.

## Versión 6
ORO muestra −30% y un 5% adicional sobre ese resultado. Se elimina el redondeo de todos los materiales y se mantienen las tasas de PLATA y ARGOLLAS.

## Versión 7
Corrección de ejecución de la interfaz, sin cambios a las fórmulas de la versión 6.

## Versión 8
Únicamente los importes mostrados se redondean al peso más cercano, sin alterar el cálculo exacto ni los descuentos.

## Versión 9 · Carrito y cotizaciones
1. Escribe la clave y selecciona el material.
2. Pulsa +, captura un nombre y elige uno de los tres precios. El producto se agrega como una pieza y se limpia la clave.
3. Pulsa = o la franja del carrito para abrir el resumen. Edita o elimina cualquier línea; se puede deshacer la última eliminación.
4. El total es la suma de los precios enteros mostrados. El carrito permanece en el almacenamiento local del dispositivo hasta AC / Nueva venta (con confirmación).
5. WhatsApp abre un borrador con nombres, precios y total; no incluye claves internas. La opción Copiar cotización prepara el mismo texto.
