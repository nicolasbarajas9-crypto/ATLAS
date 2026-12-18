# ATLAS R17.0 — Piloto: catálogo e INVIMA

Esta rama no sustituye la versión publicada en main.

## Cambios
- Búsqueda de referencias por tipo, marca y modelo; coincidencia exacta y campos comunes reutilizables.
- 175 referencias documentales técnicas nuevas; 187 modelos consolidados estáticos contando los anteriores. Los datos conflictivos se dejan sin completar. Los identificadores de serie y cliente, fechas, historial, fotos y números de importación no se incorporan a las nuevas referencias.
- Hoja de vida con registros sanitarios actual e histórico y campos separados de tubo/cabezal RX, serie y parámetros kV/mA.
- Cotejo de número exacto con un índice de 180 filas del Excel aportado, incluyendo variantes de renovación como advertencia. No es una consulta en tiempo real ni acredita la cobertura de un modelo. Enlace a la consulta oficial.
- Biblioteca PDF existente conservada: revisión manual, propuestas de número a partir del nombre/texto legible, detección de repetidos en la cola y enlace desde el registro documentado. PDF escaneados o codificados pueden requerir OCR/manual.
- No se modifica la base de datos de clientes ni se publica ningún documento de origen.

## Validaciones
- Ejecutar `node tests/r17-catalog.mjs` y `node tests/r17-combined.mjs` para las pruebas de reglas y datos.
- Ejecutar `node --check js/aplicacion.js`, `node --check js/catalogo-r17.js` y `node --check js/invima-movil.js`.
- La transformación del módulo INVIMA se comprobó con un sustituto de los datos incrustados y la parte real del cargador de archivos.
- Pendiente: pruebas funcionales completas en PC y celular y render final del PDF, descarga real de documentos, 18 referencias no incorporadas por información insuficiente, cobertura oficial de los registros y OCR fiable. El navegador de pruebas del entorno no arrancó.
- No habilitar producción ni suponer datos verificados sin revisar los soportes. No introducir información privada de clientes en el repositorio público.
