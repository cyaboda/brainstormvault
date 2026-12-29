# BRAINSTORM 0.2 Alpha | Immersive Navigation

Con Node.js 22 o 24, desde esta carpeta

```sh
npm ci
npm run dev
```

Abre http://localhost:3000. Para validar y servir la compilación de producción

```sh
npm run lint
npm run check
npm run build
npm start
```

## Navegación

El layout conserva Scene, sus dos lienzos y el encabezado. Los enlaces de Next.js cambian la URL y useNavigation sincroniza el contenido, el foco y la animación GSAP. La escena vuelve a su disposición inicial al pulsar el logotipo, Home o Atrás desde una sección abierta desde el inicio.

La entrada original dura tres segundos y se guarda por pestaña. Para repetirla, ejecuta `sessionStorage.removeItem('entered-014')` y recarga la portada. El acceso directo a otra sección omite la entrada. Se usa una imagen estática de la membrana cuando no hay WebGL o se prefiere movimiento reducido.

## Incorporar contenido oficial

Actualiza los datos públicos en `app/catalog.ts` y vuelve a compilar. No incluyas secretos ni borradores. El tipo Catalog separa los datos de Editorial y de las animaciones. Guarda imágenes y PDF aprobados en public y referencia sus rutas desde la raíz. Usa fechas ISO y slugs únicos en minúsculas, sin barras.

| URL | Datos |
| --- | --- |
| /music | releases. Cada entrada genera /music/slug y alimenta los filtros de año y tipo |
| /latest | news. La primera pieza recibe el tratamiento destacado |
| /visuals | visuals. Miniaturas con apertura externa voluntaria |
| /archive | history. Cronología descendente |
| /about | profile. Fotografía, textos y enlace de descarga del dossier |
| /contact | emails. Solo aparecen enlaces para categorías con dirección oficial |

Los cinco perfiles se configuran en social. La versión no contiene reproductores, formularios de envío ni administración.

## Restauración

La etiqueta Git `v0.1.4-alpha` conserva la versión visual aprobada. Para probarla aparte, desde el repositorio ejecuta `git worktree add --detach ../brainstorm-014 v0.1.4-alpha` e instala allí las dependencias con `npm ci`.
