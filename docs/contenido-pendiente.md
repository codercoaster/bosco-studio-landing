# Contenido pendiente de confirmar con el cliente

Todo lo que sigue está como placeholder en `index.html` y hay que validarlo antes de publicar en el dominio final.

| Qué | Dónde | Estado actual |
| --- | --- | --- |
| Email de contacto | Cierre (`#contacto`) | `hola@boscostudio.com.ar` (inventado) |
| % Clientes satisfechos | Sección Trabajos, `data-count="98"` | Valor de ejemplo (el sitio anterior no muestra cifras) |
| % Conversión de ventas | Sección Trabajos, `data-count="40"` | Valor de ejemplo |
| Instagram | Footer | Confirmado: [@bosco.std](https://www.instagram.com/bosco.std/) |
| Email / LinkedIn | Footer | Ocultos (`hidden`) hasta tener las cuentas reales |
| Testimonio de Lucas Villalba | Sección Trabajos | Texto exacto del sitio anterior, con "Mundo Freelance" cambiado por "Bosco Studio". Confirmar con el cliente |
| Planes (contenido 1–5, Ads A–C) | Sección Combos | Copiados de las placas de planes de Mundo Freelance. Confirmar si se mantienen nombres y entregables con la nueva marca |
| Agenda de Google Calendar | Sección `#agenda` | URL copiada del sitio anterior. Confirmar que siga activa y a qué cuenta llega |
| Ubicación | Cierre, link "Cómo llegar" | Coordenadas del mapa de /contacto del sitio anterior (-34.5917, -58.4236). Confirmar si se publica y con qué dirección |
| Nombres de clientes del portfolio | Pestañas Redes y Tiendas | Leídos de los mockups. "Tienda de productos proteicos" (`tienda-nutricion`) no tiene nombre visible |
| Videos de contenido | Pestaña Contenido | 19 videos de YouTube de /contenido del sitio anterior |
| Logo final | Nav, footer, favicon | Ojo en SVG provisorio |

## Formularios

El sitio es estático, así que los formularios (cotización en el hero y contacto en el cierre) no envían nada a un servidor. Arman un mensaje con los campos y lo abren en WhatsApp (`[data-wa-form]` en `js/main.js`). Si más adelante se quiere recibir por email, se puede cambiar a Formspree o a un servicio parecido.

## Imágenes

Las cartas usan las 7 escenas de la *Mesa de los Pecados Capitales* de El Bosco (Museo del Prado, dominio público, vía Wikimedia Commons). Para regenerarlas:

```sh
./scripts/build-images.sh
```

Los mockups del portfolio vienen del sitio anterior (mundo-freelance.com). Para volver a descargarlos y optimizarlos:

```sh
./scripts/fetch-portfolio.sh
```

## Publicar en GitHub Pages

Settings → Pages → Deploy from branch → `main` / root. No hay build: es HTML, CSS y JS estáticos.
