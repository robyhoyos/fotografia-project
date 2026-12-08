# Handoff: Victoria Visual – Logo, barra lateral y recibo de pago

## Overview
Mejora de la presentación del logo de Victoria Visual (con datos del negocio) en tres lugares: membrete de documentos exportados, recibo de pago (PDF) y barra lateral de la app de gestión de eventos.

## About the Design Files
`Victoria Visual Branding.dc.html` es una **referencia de diseño en HTML**, no código de producción. Hay que **recrearla en el stack actual de la app** (sus componentes, estilos y librería de PDF), no copiar el HTML. `assets/app-sidebar-actual.png` muestra la app actual; `assets/recibo-ejemplo.png` es el resultado esperado del recibo.

## Fidelity
Alta fidelidad: colores, tipografías, tamaños y textos son finales.

## Pedidos del usuario (checklist)
1. Mejorar el logo con la información del negocio y que se vea mejor en los documentos exportados (PDF).
2. **No perder calidad del logo**: el archivo actual (`assets/logo-original.png`, 515×222) es de baja resolución. Pedir al dueño el logo original en SVG o PNG ≥1500 px y usarlo SIN reescalar hacia arriba. El símbolo "V" aparece recortado del PNG actual solo como placeholder.
3. Iconos de WhatsApp e Instagram con enlaces:
   - WhatsApp (número 312 816 7484): `https://wa.me/573128167484`
   - Instagram (@victoriavisual.estudiocreativo): `https://instagram.com/victoriavisual.estudiocreativo`
   Los enlaces deben ser anclas reales; en el PDF solo funcionan si la librería de PDF genera anotaciones de enlace (ej. HTML→PDF con Chromium/Puppeteer los conserva; con jsPDF usar `textWithLink`/`link`).
4. Recibo de pago mucho más pequeño y con mejor diseño (tarjeta de 440 px de ancho, texto de 7–11 px).
5. Barra lateral de la app con el logo más grande sobre base blanca para que se lea sobre el fondo negro.

## Screens / Views

### 1. Logo principal / membrete
- Fila flex, gap 28px: símbolo (130×120, radio 16px) + bloque de texto.
- "VICTORIA VISUAL": Montserrat 800, 40px, letter-spacing .02em, #0f1b2d (en fondo oscuro #fff).
- "ESTUDIO CREATIVO": Montserrat 500, 15px, letter-spacing .42em, #5b6678 (oscuro: #9aa6b2).
- Línea degradada 56×2px: #e11d74 → #f59e0b → #10b981 → #2563eb.
- "Oscar Andrés Victoria Victoria": Montserrat 700, 17px.
- Contacto: Inter 500 15px; chip 22×22 radio 6 con icono blanco 14px: WhatsApp #25D366, Instagram #e11d74; cada chip+texto es un enlace.
- Versión clara (fondo #fff) y oscura (fondo #0b0f0d).

### 2. Recibo de pago (440px de ancho, radio 6, sombra 0 4px 24px #0002)
- Franja superior #0f1b2d, padding 18/22/16: símbolo 56×52 radio 8, "VICTORIA VISUAL" Montserrat 800 15px blanco, "ESTUDIO CREATIVO" 6.5px tracking .44em, enlaces WhatsApp/Instagram 9px (chips 15px). Debajo, línea degradada de 3px.
- "RECIBO DE PAGO" Montserrat 700 7px tracking .26em #10805a; número "REC-20261208-1442" Montserrat 700 13px; a la derecha "Emitido / 08 de diciembre de 2026" 9px.
- Dos columnas (gap 20): CLIENTE (Daniel Camilo Moncayo; Tel.; Cédula) y EVENTO (PRIMERAS COMUNIONES; Fecha 13 dic 2026; lugar). Etiquetas Inter 600 7px tracking .2em #10805a; nombres Montserrat 700 11px.
- Separador punteado #c9d0d8.
- Compra: "Colección Fotográfica #2 · 1 × $120.000" … "$120.000".
- Caja resumen (#f4f6f8, radio 8, padding 12/14): "RESUMEN DE PAGO", píldora "PAGO PARCIAL" (#9a3412 sobre #ffedd5), Total a pagar $120.000, Pagado $70.000 (#10805a), barra de progreso 4px (#10b981 sobre #dde2e8, ancho = pagado/total), Pendiente Montserrat 700 16px #c2410c.
- TRANSACCIONES: "27 nov 2026 · Nequi · Abono inicial … $70.000".
- Pie #f4f6f8, 7.5px #7a8594: "Recibo generado el 08 de diciembre de 2026, 02:42 p. m." y "Software de gestión desarrollado por Roby Hoyos · robyhoyos@gmail.com".
- Campos del original que se omitieron en el diseño: Email ("No especificado") y fecha de evento en formato largo; reponer si se quiere.
- El estado cambia dinámicamente: "PAGO PARCIAL" (naranja) / "PAGADO" (verde, ocultar Pendiente).

### 3. Barra lateral de la app (280px, fondo #0b0f0d)
- Logo: tile blanco 132×121 radio 18, centrado; "VICTORIA VISUAL" Montserrat 800 19px; "ESTUDIO CREATIVO" 10px tracking .4em #9aa6b2; línea degradada 48×2.
- El resto del menú (Eventos, Escanear, Dashboard…) no cambia.

## Design Tokens
- Texto: #0f1b2d / #1b2536; secundario #5b6678, #7a8594; fondos #f4f6f8, #0b0f0d, #0f1b2d
- Acentos: verde #10805a / #10b981; naranja #c2410c; WhatsApp #25D366; Instagram #e11d74
- Degradado de marca: #e11d74, #f59e0b, #10b981, #2563eb
- Fuentes: Montserrat (títulos, 500–800), Inter (texto, 400–600)

## Assets
Logo y captura de la app subidos por el usuario (`assets/`). Iconos WhatsApp/Instagram: glifos de línea simples (estilo Feather); se pueden sustituir por los iconos oficiales de la marca.

## Files
- `Victoria Visual Branding.dc.html` (las 3 piezas)
- `assets/logo-original.png`, `assets/app-sidebar-actual.png`, `assets/recibo-ejemplo.png`
