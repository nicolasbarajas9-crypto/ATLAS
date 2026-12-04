# ATLAS — BIO-MIND ERP · Revisión 07 modular

Versión de prueba. Separación de los bloques CSS y JavaScript originales, sin modificar su contenido ni orden. El núcleo de la aplicación todavía está en `js/aplicacion.js`; la biblioteca INVIMA incluye documentos incrustados en `js/invima.js`. No se han separado internamente esos bloques.

## Ejecutar

Conservar la estructura de carpetas. Desde esta carpeta ejecutar `python -m http.server 8000` y abrir `http://localhost:8000`. Para publicar, subir los archivos y carpetas al repositorio privado, con `index.html` en la raíz.

## Advertencias

- No publicar con datos reales: la autenticación es local y contiene credenciales de demostración en el código.
- Antes de cambiar de dirección web, exportar y verificar un respaldo: el almacenamiento del navegador depende del origen.
- No incluir copias de seguridad ni datos de clientes en Git.
- Validación: reconstrucción exacta del HTML original y sintaxis de los seis JavaScript. No se ha probado el flujo completo en navegador.
