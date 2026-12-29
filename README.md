# BRAINSTORM 0.1.3 Alpha

Con Node.js 22 o 24 y npm, ejecuta desde esta carpeta

```sh
npm ci
npm run dev
```

Abre http://localhost:3000. Para validar y servir la compilación de producción ejecuta

```sh
npm run check
npm run build
npm start
```

La entrada dura tres segundos y se guarda por pestaña. Para repetirla, ejecuta `sessionStorage.removeItem('entered-013')` en la consola del navegador y recarga. La preferencia de movimiento reducido omite la entrada y muestra la esfera estática.

Los PNG en public/brand conservan el dibujo oficial con el margen transparente recortado. La esfera estática se usa cuando WebGL no está disponible. Los seis botones están reservados para la siguiente fase. Los iconos sociales esperan las URL oficiales.
