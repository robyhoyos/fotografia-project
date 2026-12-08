# Documentación completa de la aplicación — Gestión Fotográfica (FotoVic)

> **Última actualización:** 8 de diciembre de 2026
> **Versión del proyecto:** 2.0.0 (`package.json`)
> **Fuente de verdad:** este documento se generó verificando directamente el código del repositorio
> (handlers, servicios, repositorios, schemas, `prisma/schema.prisma` y configuración de build).
> Si algo aquí contradice al código, **manda el código** y este archivo debe actualizarse.

---

## 0. Dónde está la información de la aplicación

El repositorio ya tenía documentación, pero estaba **dispersa y parcialmente desactualizada**. Este archivo
consolida todo el estado real del proyecto al día de hoy.

| Documento | Contenido | Estado |
|-----------|-----------|--------|
| **`DOCUMENTACION_APP.md`** (este archivo) | Documentación integral y verificada: arquitectura, datos, reglas, IPC, permisos, despliegue y hallazgos | ✅ **Canónico / actualizado** |
| `README.md` | Resumen de producto, stack, instalación y scripts | ⚠️ Correcto en lo general, incompleto |
| `DOCUMENTO_TECNICO.md` | Documento técnico previo (arquitectura, IPC, reglas) | ⚠️ Parcialmente desactualizado (roles, categorías) |
| `LOGICA_DE_NEGOCIO.md` | Lógica de negocio y flujos | ❌ Desactualizado (dice que no hay roles y que se exporta solo CSV) |
| `RESUMEN-INSTALL-REDISTRIBUCION.md` | Guía de instalación y distribución para el usuario final | ✅ Vigente para v2.0 |
| `informe.md`, `informe-frontend-design.md` | Informes de diseño/auditoría | 📄 Históricos |
| `Documento de Definición de Producto y Arquitectura Actualizada.md` | Definición inicial de producto | 📄 Histórico |
| `dev.log` | Salida de desarrollo | 🧾 Log |

---

## 1. Qué es la aplicación

Aplicación **de escritorio** para **fotógrafos independientes** que gestiona el **ciclo comercial** de sus
trabajos:

```
Crear evento → Registrar participantes → Cobrar (pagos) → Entregar (control) → Exportar / Imprimir recibo
```

### Alcance real (importante)

- **NO** se almacenan ni gestionan fotografías, archivos multimedia ni entrega digital de imágenes.
- "Entrega" = control de la **entrega física de fotos impresas**: estado `PENDIENTE / EN_PROCESO / ENTREGADO / CANCELADO`.
- "Pago" = estado de cuenta del cliente con un **ledger de transacciones**.
- El producto cubre eventos sacramentales, escolares, de estudio, **vasos y camisetas**, **bodas y 15 años**
  y **marketing digital**.

### Actores

| Actor | Descripción |
|-------|-------------|
| **ADMIN** | Acceso total: eventos, participantes, clientes, pagos, exportaciones, recibos, respaldos y configuración. |
| **AYUDANTE** | Operación asistida: lectura general + registrar/corregir pagos y generar recibos (ver §8). No administra usuarios, clientes, configuración, exportaciones ni respaldos. |

---

## 2. Stack tecnológico (versiones reales de `package.json`)

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Shell de escritorio | Electron | ^33.3.0 |
| UI | React | ^19.1.0 |
| Lenguaje | TypeScript | ^5.7.0 |
| Bundler / dev server | Vite | ^6.0.0 |
| Plugin React | @vitejs/plugin-react | ^4.3.0 |
| Estilos | Tailwind CSS | ^3.4.17 |
| Estado de UI | Zustand | ^5.0.0 |
| Estado de servidor | TanStack React Query | ^5.64.0 |
| Validación | Zod | ^3.24.0 |
| ORM | Prisma / @prisma/client | ^6.9.0 |
| Base de datos | SQLite (embebida) | — |
| Hash de contraseñas | bcryptjs | ^3.0.3 |
| Recibos PDF | pdfkit | ^0.20.1 |
| Exportación Excel | exceljs | ^4.4.0 |
| Empaquetado | electron-builder | ^25.1.8 |
| Tests E2E | Playwright Test | ^1.62.1 |
| Linter | ESLint | ^9.39.5 |

> Entorno recomendado: **Node.js 20 LTS** (el proyecto se ha probado con Node 20.17 / npm 10.8).
> `postcss` + `autoprefixer` procesan Tailwind.

---

## 3. Arquitectura

### 3.1 Vista de alto nivel

```
┌──────────────────────────────────────────────────────────────┐
│ RENDERER (React 19)                                          │
│  • Solo accede a window.api (inyectado por el preload)       │
│  • Nunca importa electron / fs / path                        │
│  • Zustand (UI) + TanStack Query (datos)                     │
└───────────────────────────┬──────────────────────────────────┘
                            │ window.api.<dominio>.<método>()
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ PRELOAD (contextBridge)                                      │
│  • API selectiva, canales predefinidos                       │
│  • Envuelve ipcRenderer.invoke()                             │
└───────────────────────────┬──────────────────────────────────┘
                            │ ipcMain.handle()
                            ▼
┌──────────────────────────────────────────────────────────────┐
│ MAIN (Electron)                                              │
│  Handler (Zod + permisos) → Service (reglas) → Repository    │
│  → Prisma Client → SQLite                                    │
└──────────────────────────────────────────────────────────────┘
```

### 3.2 Patrón por dominio (backend)

```
Handler IPC → validación Zod → guardia de rol → Service (reglas de negocio)
           → Repository (Prisma) → SQLite
```

- **Handlers** (`src/main/handlers/`): registro de canales, parseo Zod, traducción a `ApiResponse<T>`.
- **Services** (`src/main/services/`): reglas de dominio (fechas, umbral de entrega, duplicados, etc.).
- **Repositories** (`src/main/repositories/`): consultas Prisma y transacciones.
- **Guardias** (`src/main/auth/permissions.ts`): `requireAuth`, `requireRole`, `requireAdmin`, `requireStaff`.

### 3.3 Inyección de dependencias

En `src/main/index.ts`, al arrancar:

```
prisma → Repositories → Services → register*Handlers(servicios)
```

La sesión (`AuthService`) se comparte con la guardia mediante `setAuthService()`.
La configuración (`SettingsService.initializeDefaults()`) se ejecuta antes de crear la ventana.

### 3.4 Estructura de directorios actual

```
src/
├── main/                       # Proceso principal (backend)
│   ├── auth/permissions.ts     # Guardias de sesión/rol
│   ├── database/               # bootstrap, prisma singleton, rutas, migraciones
│   ├── assets/logoSymbol.ts    # Símbolo "V" de Victoria Visual embebido (base64) para el recibo PDF
│   ├── handlers/               # 12 handlers IPC (incluye expense.handler.ts)
│   ├── repositories/           # 8 repositorios (incluye expense.repository.ts)
│   ├── services/               # 10 servicios de negocio (incluye expense.service.ts)
│   └── types/raw.ts            # Tipos crudos de Prisma para IPC
├── preload/
│   ├── index.ts                # contextBridge → window.api
│   └── index.d.ts              # Tipado de window.api
└── renderer/src/
    ├── components/
    │   ├── dashboard/          # StatsDashboard
    │   ├── drawers/            # Event, Participant, Payment, CsvImport
    │   ├── layout/             # Sidebar
    │   ├── tables/             # EventTable, ParticipantTable
    │   └── ui/                 # ConfirmDialog, Toaster,
    │                           # ErrorBoundary, PaymentHistory, PrintView
    ├── hooks/                  # hooks de React Query/API (incluye useExpenses)
    ├── lib/                    # currencyInput, format, theme, expenses
    ├── pages/                  # Events, Clients, Alerts, Settings, Login, Expenses
    ├── stores/                 # ui.store, auth.store (Zustand)
    ├── App.tsx / main.tsx
    └── index.css
shared/
├── schemas/                    # event, participant, stats, expense (Zod)
├── types/ipc.ts                # Contrato IPC tipado
└── utils/format.ts             # formatCOP, etc.
prisma/
├── schema.prisma
├── migrations/                 # 10 migraciones (incluye add_expenses)
├── dev.db                      # BD de desarrollo
└── test-e2e.db                 # BD para tests E2E reales
tests/
├── e2e/                        # 9 specs con API simulada
└── e2e-real/                   # 1 spec con Electron + BD real
```

### 3.5 Build y configuración

| Config | Uso |
|--------|-----|
| `tsconfig.json` | Renderer + `shared/` |
| `tsconfig.main.json` | Proceso principal (`outDir: dist/main`) |
| `tsconfig.preload.json` | Preload (compilado a CJS con esbuild) |
| `vite.config.ts` | `base: './'`, puerto **5173** con `strictPort`, alias `@` y `@shared` |
| `index.html` | Punto de entrada del renderer + CSP |
| `electron-builder.yml` | Empaquetado Windows (NSIS + portable) |

---

## 4. Modelo de datos (`prisma/schema.prisma`)

### 4.1 Jerarquía

```
Event (1) ──► Participant (N) ──► Payment (N)
   │
   └──► Incident (N, opcional)
User (independiente, autenticación)
Setting (independiente, configuración clave/valor)
```

### 4.2 Enums

**EventCategory**
`SACRAMENTAL`, `ESCOLAR`, `ESTUDIO`, `VASOS_Y_CAMISETAS`, `BODAS_Y_15`, `MARKETING_DIGITAL`

**EventSubtype**
- Sacramental: `BODA`, `COMUNION`, `BAUTIZO`, `CONFIRMACION`
- Escolar: `RETRATO_GRUPO`, `ANUARIO`, `GRADUACION`
- Estudio: `RETRATO_FAMILIAR`, `RETRATO_INDIVIDUAL`, `BOOK_FOTOGRAFICO`, `EVENTO_CORPORATIVO`
- Vasos y camisetas: `VASOS`, `CAMISETAS`
- Bodas y 15: `QUINCE` (y `BODA` reutilizado)
- Marketing digital: `VIDEO`, `DISENO`, `FOTOGRAFIA`, `CORPORATIVO`

**ParticipantStatus**: `PENDIENTE`, `EN_PROCESO`, `ENTREGADO`, `CANCELADO`
**PaymentStatus**: `SIN_PAGO`, `PAGO_PARCIAL`, `PAGO_TOTAL`
**IncidentStatus**: `ABIERTA`, `RESUELTA`
**IncidentType**: `EQUIPO_DANADO`, `ACCESORIO_POR_COMPRAR`, `PENDIENTE`
**ExpenseCategory**: `IMPRESION_LABORATORIO`, `INSUMOS_PRODUCTOS`, `TRANSPORTE_VIATICOS`, `EQUIPO_ACCESORIOS`, `PUBLICIDAD_MARKETING`, `OTROS`
**UserRole**: `ADMIN`, `AYUDANTE`

### 4.3 Modelos

| Modelo | Campos clave |
|--------|--------------|
| **Event** | `id` (cuid), `name`, `category`, `subtype`, `date`, `location?`, `notes?`, `coverPrice`, `status` (`ACTIVO` por defecto), `createdAt`, `updatedAt`, relaciones `participants[]` e `incidents[]` |
| **Participant** | `id`, `eventId` (FK, cascade), `name`, **`cedula?`**, `phone?`, `email?`, `address?`, `notes?`, `quantity` (1..999), `unitPrice?`, **`items` (JSON: detalle de compra)**, `totalAmount`, `status`, `paymentStatus`, `paidAmount`, `deliveredAt?`, `rating?` (1..3), **`barcode` único**, `createdAt`, `updatedAt` |
| **Payment** | `id`, `participantId` (FK, cascade), `amount`, `method?`, `notes?`, `createdAt` — ledger |
| **Incident** | `id`, `title`, `description?`, `type`, `status`, `eventId?` (FK, `SetNull`), `dueDate?`, timestamps |
| **Expense** | `id`, `description`, `amount` (entero COP), `category` (`ExpenseCategory`), `date` (default now), `method?`, `notes?`, `eventId?` (FK, `SetNull`) — gasto operativo o vinculado a un evento |
| **User** | `id`, `username` único, `passwordHash` (bcrypt), `role`, `displayName?`, `isActive`, timestamps |
| **Setting** | `id`, `key` único, `value`, `category`, `label`, `description?`, timestamps |

**Índices**: categoría/subtipo/fecha de evento; `eventId`, `status`, `paymentStatus`, `cedula` y `barcode` en participantes; `participantId` y `createdAt` en pagos; `status`/`type`/`eventId` en incidencias; `date`/`eventId`/`category` en gastos; `role` en usuarios; `category` en settings.

### 4.4 Detalle de compra (`items`)

Cada participante puede tener un carrito/factura con varios ítems:

```json
[
  { "id": "uuid", "descripcion": "Paquete básico", "cantidad": 1, "precio_unitario": 50000, "subtotal": 50000 },
  { "id": "uuid", "descripcion": "Vasos", "cantidad": 6, "precio_unitario": 8000, "subtotal": 48000 }
]
```

El `totalAmount` se calcula sumando subtotales. `quantity` y `unitPrice` se conservan por compatibilidad y se
sincronizan con el primer ítem.

### 4.5 Cálculo del total adeudado (regla transversal)

Implementado en tres lugares con la misma prioridad:

1. `totalAmount > 0` → se usa tal cual.
2. `items` es un array con subtotales → suma de subtotales.
3. Fallback legado → `(unitPrice ?? event.coverPrice) * quantity`.

Ubicaciones: `participant.service.ts`, `payment.repository.ts`, `stats.repository.ts`, `incident.service.ts`.

### 4.6 Gastos y utilidad neta

El modelo `Expense` registra egresos **operativos** (sin `eventId`) o **vinculados a un evento**
(`eventId` presente). La utilidad neta se calcula siempre como:

```
Utilidad neta = Cobrado (paidAmount de participantes) − Gastos (suma de Expense.amount)
```

- **Global** (`stats.repository.ts → getStats()`): `netProfit = collected − totalExpenses`, con
  `totalExpenses` filtrado por el mismo rango de fechas del dashboard (no por categoría de evento).
- **Por evento** (`EventExpensesPanel.tsx`, en el cliente): `netProfit = collected del evento − suma de
  gastos con ese eventId`.
- `ExpenseRepository.getSummary()` también separa el total del período en `eventsTotal` (gastos con
  evento) y `operationalTotal` (gastos sin evento), usados en los KPIs de la página de Gastos.

---

## 5. Funcionalidades por módulo

### 5.1 Eventos
- Listado paginado con búsqueda, filtro por categoría/fecha y ordenamiento.
- Crear/editar/eliminar desde `EventDrawer`.
- Selector de subtipo dependiente de la categoría (`CategorySubtypeMap`).
- Estadísticas por evento (`getStats`).
- Estados: `ACTIVO`, `FINALIZADO`, `CANCELADO`.

### 5.2 Participantes
- CRUD individual con `cedula`, contacto, dirección, notas y detalle de compra.
- Generación automática de **barcode** único (`EVT-<timestamp36>-<random4>`).
- Tabla con selección múltiple, acciones masivas y accesibilidad.
- Importación masiva desde CSV/Excel (`CsvImportDrawer`) con mapeo, validación y deduplicación por nombre.
- Búsqueda por nombre, cédula, teléfono, email o barcode.

### 5.3 Pagos (ledger)
- Registro de transacciones (monto, método, notas).
- Recalculo automático de `paidAmount` y `paymentStatus`:
  - `0` → `SIN_PAGO`
  - `0 < pagado < total` → `PAGO_PARCIAL`
  - `pagado >= total` → `PAGO_TOTAL`
- Historial (`PaymentHistory`).
- Borrar un pago y recalcular.
- **Corregir pago**: deshace el último pago (útil para un `PAGO_TOTAL` erróneo) y recalcula desde el ledger.
- Métodos configurables (por defecto: Efectivo, Transferencia bancaria, Nequi, Daviplata, Otro).

### 5.4 Gastos (nuevo módulo, solo ADMIN)
- Página `ExpensesPage` con KPIs del período (Total Gastos del Mes, Gastos en Eventos, Gastos
  Operativos), filtros por mes/año, evento y categoría, y tabla con editar/eliminar.
- Registro con descripción, monto (entero COP > 0), categoría (`ExpenseCategory`), fecha, método de
  pago opcional, notas opcionales y evento opcional (si no se asigna evento, es un gasto operativo).
- Bloque **"Gastos del Evento"** (`EventExpensesPanel`) embebido en el detalle de cada evento: lista
  colapsable de gastos de ese evento, alta rápida pre-vinculada al `eventId` y utilidad neta del
  evento en tiempo real.
- Toda mutación (crear/editar/eliminar) exige confirmación explícita (`ConfirmDialog`).
- Invalida automáticamente `dashboard-stats`, `event-stats` y `events` al crear/editar/eliminar un
  gasto, para que el Dashboard y el detalle del evento queden siempre consistentes.
- **No reemplaza ninguna funcionalidad previa**; es un módulo nuevo e independiente.

> **Módulo eliminado — Escáner de entregas:** se removieron `BarcodeScanner.tsx` y
> `tests/e2e/scanner.spec.js`. El canal IPC `participants:getByBarcode` y el hook
> `useParticipantByBarcode` siguen existiendo en el backend/preload, pero ya no los consume ningún
> componente de la UI (ver hallazgo en §17).

### 5.5 Dashboard
KPIs calculados en el **Main** (`stats.repository.ts`):
- Eventos totales/activos, participantes, entregados, pendientes, cancelados.
- Ingresos totales, cobrado y pendiente ("Por Cobrar").
- **Saldo general** (nuevo): tarjetas de **Gastos Totales** (suma de `Expense.amount` en el rango
  filtrado) y **Utilidad Neta** (`collected − totalExpenses`, en rojo si es negativa).
- Desglose por categoría — ahora cubre las **6 categorías** (`SACRAMENTAL`, `ESCOLAR`, `ESTUDIO`,
  `VASOS_Y_CAMISETAS`, `BODAS_Y_15`, `MARKETING_DIGITAL`); antes solo agregaba 3 (ver §17).
- Serie mensual (ingresos/cobros).
- Últimos 10 eventos.
- Filtros por rango de fechas y categoría (los gastos se filtran solo por fecha, no por categoría de
  evento).

### 5.6 Alertas e incidencias
- Incidencias (`EQUIPO_DANADO`, `ACCESORIO_POR_COMPRAR`, `PENDIENTE`) con estado abierta/resuelta y fecha límite.
- Eventos próximos activos.
- Cuentas por cobrar globales (participantes con saldo pendiente), ordenadas por deuda.

### 5.7 Clientes registrados
- Vista agregada **por cédula**: nombre, contacto, veces que ha trabajado, total pagado, último evento.
- Calificación única por cliente: `1 = Cuidado`, `2 = Regular`, `3 = Buena` (se propaga a todos sus registros).
- Solo ADMIN.

### 5.8 Configuración
- Datos del negocio (nombre, eslogan, logo): se reflejan en vivo en la barra lateral (`Sidebar.tsx`,
  logo circular sobre fondo blanco + nombre/eslogan truncados) y en el recibo PDF.
- La barra lateral y el recibo PDF incluyen el pie "Desarrollado por Roby Hoyos ·
  robyhoyos@gmail.com" como marca de agua fija del desarrollador (no configurable desde Ajustes).
- Preferencias de eventos (categoría/subtipo/precio por defecto).
- Cobros y entregas (métodos de pago y umbral mínimo).
- Exportación (carpeta por defecto).
- Recibo PDF (tamaño de página, color de acento).
- Gestión de usuarios (crear, listar, activar/desactivar).
- Restauración de valores por defecto por categoría o global (el logo se conserva).

### 5.9 Exportación e impresión
- **Excel (.xlsx)** de participantes del evento, con banner de marca y formato condicional.
- **PDF de recibo** (`pdf.service.ts → generateReceiptPDF`): tarjeta de marca **compacta** (330pt de
  ancho, tipografía Inter/Montserrat auto-hospedada desde `@fontsource`), con:
  - Franja superior oscura con el símbolo "V" de Victoria Visual (embebido en base64 en
    `src/main/assets/logoSymbol.ts`), wordmark "VICTORIA VISUAL / ESTUDIO CREATIVO" y chips de
    contacto (WhatsApp y Instagram) con enlaces reales (`doc.link`).
  - Número de recibo `REC-YYYYMMDD-HHmm`, columnas Cliente/Evento, detalle de compra itemizado,
    caja "Resumen de pago" con píldora de estado (PAGADO / PAGO PARCIAL / PENDIENTE) y barra de
    progreso, ledger de transacciones y pie con la marca de agua del desarrollador.
  - **Nombre de archivo dinámico**: `Comprobante de pago - [Nombre del participante].pdf`
    (`sanitizeFilename()` limpia caracteres inválidos de Windows; `titleCase()` normaliza el nombre).
  - Altura de página calculada dinámicamente según la cantidad de ítems y pagos (sin wrapping).
- Impresión de vistas (`PrintView`).

### 5.10 Respaldos
- Crear respaldo (copia de `dev.db` a la ruta elegida).
- Restaurar respaldo con validación de firma SQLite y **respaldo de seguridad automático** previo.
- Estado de la BD: ruta, tamaño, conteos y fecha del último respaldo.

---

## 6. Flujos principales

### 6.1 Primer arranque
1. La app consulta `auth:isSetup`.
2. Si no hay usuarios activos → `LoginPage` en modo **setup**.
3. Se crea el primer ADMIN (contraseña mínima 6 caracteres) y la sesión queda activa.

### 6.2 Crear evento
1. Se abre `EventDrawer` en modo creación.
2. Se capturan nombre, categoría, subtipo, fecha/hora, lugar, precio base y notas.
3. El servicio rechaza fechas pasadas salvo categoría `ESTUDIO`.
4. Se persiste con estado `ACTIVO`.

### 6.3 Registrar participante
1. Se elige un evento y se pulsa "Nuevo Participante".
2. Se capturan datos y el detalle de compra.
3. Se valida el schema Zod, que el evento exista y no esté `CANCELADO`.
4. Se crea con `PENDIENTE`, `SIN_PAGO`, `paidAmount = 0` y barcode único.

### 6.4 Cobrar
1. Se registra un pago (`amount > 0`).
2. En una transacción se crea el `Payment` y se actualiza `paidAmount`/`paymentStatus`.

### 6.5 Entregar
1. Cambio de estado manual, individual o masivo (ya no hay escáner de códigos de barra en la UI).
2. Si el nuevo estado es `ENTREGADO`, se exige haber pagado al menos el umbral configurado.
3. Se guarda `deliveredAt` en las operaciones masivas.

### 6.6 Cierre del evento
- Exportar participantes a Excel, imprimir listas, generar recibos y respaldar la BD.

---

## 7. Reglas de negocio vigentes (verificadas en código)

| # | Regla | Implementación |
|---|-------|----------------|
| R1 | No crear eventos con fecha pasada, **excepto** categoría `ESTUDIO` (comparación por día local) | `event.service.ts → create()` |
| R2 | No modificar eventos `CANCELADO` | `event.service.ts → update()` |
| R3 | No eliminar un evento con participantes `ENTREGADO` | `event.service.ts → delete()` |
| R4 | No agregar participantes a un evento inexistente o `CANCELADO` | `participant.service.ts → create()` |
| R5 | `ENTREGADO` exige pagar al menos el **umbral configurable** (`delivery_payment_threshold`, por defecto 50%) del total adeudado | `participant.service.ts → update()` y `bulkUpdateStatus()` |
| R6 | Un participante `CANCELADO` no se reactiva a `EN_PROCESO` | `participant.service.ts → update()` |
| R7 | Acciones masivas: máximo **500** participantes por operación | `shared/schemas/participant.schema.ts` |
| R8 | Importación: máximo **1000** filas por archivo | `ImportCsvSchema` |
| R9 | La importación no duplica por nombre normalizado dentro del evento | `participant.service.ts → importCsv()` |
| R10 | Todo participante recibe un barcode único | `participant.repository.ts → create()` |
| R11 | Los pagos son transacciones (ledger), no un campo aislado | modelo `Payment` + `payment.repository.ts` |
| R12 | La cédula identifica al cliente para la vista agregada y el rating | schemas + `listCustomers()` / `setCustomerRating()` |
| R13 | El monto de un pago debe ser mayor que 0 | `payment.service.ts → create()` |
| R14 | `delivery_payment_threshold` debe ser entero entre 0 y 100 | `settings.service.ts → validateValue()` |
| R15 | No se puede desactivar el último ADMIN activo ni el propio usuario | `auth.service.ts → toggleUser()` |
| R16 | La contraseña debe tener al menos 6 caracteres | `auth.service.ts` |
| R17 | El logo debe ser una imagen válida y se normaliza a PNG ≤ 512 px | `settings.service.ts → setLogo()` |
| R18 | El monto de un gasto debe ser un entero mayor a 0 (pesos COP, sin decimales) | `expense.service.ts → create()` / `update()` |
| R19 | La descripción de un gasto es obligatoria (no vacía tras `trim()`) | `expense.service.ts → create()` / `update()` |
| R20 | Si un gasto indica `eventId`, el evento debe existir | `expense.service.ts → create()` / `update()` |

### Estados y transiciones

**Entrega (`Participant.status`)**

```
PENDIENTE ──► EN_PROCESO ──► ENTREGADO
   │               ↑              │
   │               └── (prohibido si CANCELADO)
   └────────────► CANCELADO
```

**Pago (`Participant.paymentStatus`)**

```
SIN_PAGO ──► PAGO_PARCIAL ──► PAGO_TOTAL
```

**Evento (`Event.status`)**

```
ACTIVO ──► FINALIZADO
   └─────► CANCELADO
```

---

## 8. Roles y permisos

La seguridad **real** vive en el Main. Ocultar botones en la UI no es la barrera.

| Operación | ADMIN | AYUDANTE |
|-----------|:-----:|:--------:|
| Login / logout / cambio de contraseña propia | ✅ | ✅ |
| Ver eventos, participantes, dashboard y alertas | ✅ | ✅ |
| Crear/editar/eliminar eventos | ✅ | ❌ |
| Crear/editar/eliminar participantes y acciones masivas | ✅ | ❌ |
| Importar CSV | ✅ | ❌ |
| Registrar / eliminar / corregir pagos | ✅ | ✅ (`requireStaff`) |
| Generar recibo PDF | ✅ | ✅ (`requireStaff`) |
| Ver logo del negocio | ✅ | ✅ (`requireStaff`) |
| Crear/modificar incidencias | ✅ | ❌ |
| Clientes registrados y rating | ✅ | ❌ (vista oculta) |
| Exportar Excel | ✅ | ❌ |
| Gastos (ver, crear, editar, eliminar) | ✅ | ❌ (vista oculta) |
| Backup / restore | ✅ | ❌ |
| Configuración (`set`, `setMany`, `reset*`, logo) | ✅ | ❌ |
| Administrar usuarios | ✅ | ❌ |

**Autenticación**
- Contraseñas con **bcrypt** (10 rondas). El hash nunca llega al renderer.
- Sesión **en memoria del Main** (app local; no hay JWT).
- `setupAdmin` solo funciona si no existe ningún usuario activo.
- Los canales de auth no usan guardia de rol, pero `createUser`, `listUsers` y `toggleUser` verifican ADMIN dentro del servicio.

---

## 9. Canales IPC (`window.api`)

El contrato vive en `shared/types/ipc.ts` (`IPC_CHANNELS`) y el preload expone exactamente estos métodos.

| Dominio | Métodos | Permiso |
|---------|---------|---------|
| `auth` | `setupAdmin`, `isSetup`, `login`, `logout`, `getCurrent`, `changePassword`, `createUser`, `listUsers`, `toggleUser` | Público / sesión / ADMIN según método |
| `events` | `getAll`, `getById`, `getStats` | Lectura |
| `events` | `create`, `update`, `delete` | ADMIN |
| `participants` | `getByEvent`, `getById`, `getByBarcode` | Lectura |
| `participants` | `create`, `update`, `delete`, `bulkUpdateStatus`, `bulkUpdatePayment`, `bulkDelete`, `importCsv` | ADMIN |
| `customers` | `list`, `setRating` | ADMIN |
| `payments` | `findByParticipant` | Lectura |
| `payments` | `create`, `delete`, `correct` | ADMIN + AYUDANTE |
| `pdf` | `generateReceipt` | ADMIN + AYUDANTE |
| `expenses` | `getAll`, `getSummary`, `create`, `update`, `delete` | ADMIN (todos los canales) |
| `export` | `xlsxParticipants` | ADMIN |
| `settings` | `getAll`, `get`, `getMany` | Lectura |
| `settings` | `set`, `setMany`, `resetCategory`, `resetAll`, `setLogo`, `removeLogo` | ADMIN |
| `settings` | `getLogo` | ADMIN + AYUDANTE |
| `dashboard` | `getStats` | Lectura |
| `alerts` | `getIncidents`, `getUpcomingEvents`, `getReceivables` | Lectura |
| `alerts` | `createIncident`, `updateIncident`, `deleteIncident` | ADMIN |
| `database` | `getInfo` | Lectura |
| `database` | `backup`, `restore` | ADMIN |
| `dialog` | `pickDirectory` | Sin guardia |

> Nota: en la práctica el renderer solo llega a estas vistas después del login, pero la barrera de
> mutaciones está en el Main.

---

## 10. Configuración por defecto (`Setting`)

| Clave | Valor por defecto | Categoría |
|-------|-------------------|-----------|
| `business_name` | `FotoApp` | negocio |
| `business_tagline` | `Gestión Fotográfica de Eventos` | negocio |
| `pdf_page_size` | `A4` (`A4` / `Letter` / `Legal`) | negocio |
| `pdf_accent_color` | `#22c55e` | negocio |
| `export_directory` | *(vacío = preguntar)* | negocio |
| `business_logo` | *(base64 PNG, opcional)* | negocio |
| `default_event_category` | `SACRAMENTAL` | eventos |
| `default_event_subtype` | `COMUNION` | eventos |
| `default_cover_price` | `50000` | eventos |
| `payment_methods` | `Efectivo,Transferencia bancaria,Nequi,Daviplata,Otro` | entregas |
| `delivery_payment_threshold` | `50` (%) | entregas |
| `last_backup_at` | *(fecha ISO, la escribe el backend)* | system |

`initializeDefaults()` crea las claves faltantes y sincroniza etiquetas/descripciones sin sobrescribir
valores personalizados.

---

## 11. Seguridad

- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`, `webviewTag: false`.
- Preload expone **solo** `window.api`; el renderer no accede a `ipcRenderer`, `fs` ni `path`.
- **CSP** declarada en `index.html`.
- Validación **Zod** en cada handler que recibe payload.
- Contrato IPC tipado compartido entre Main y Renderer.
- Contraseñas con bcrypt; hash nunca serializado.
- Guardias de rol en el Main (`requireAdmin` / `requireStaff`).
- DevTools bloqueadas en producción (F12 / Ctrl+Shift+I).
- Enlaces externos se abren con `shell.openExternal` y se deniega la ventana nueva.
- Restauración de BD: valida cabecera SQLite y crea respaldo de seguridad previo.

---

## 12. Base de datos, rutas y migraciones

### 12.1 Ubicación

| Entorno | Ruta |
|---------|------|
| Desarrollo | `<proyecto>/prisma/dev.db` |
| Producción (empaquetada) | `app.getPath('userData')/dev.db` — típicamente `%APPDATA%\fotografia-app\dev.db` |

`bootstrap.ts` construye `DATABASE_URL` antes de crear `PrismaClient`, con formato `file:C:/...`
(Prisma no abre `file:///` dentro de Electron).

### 12.2 Migraciones

Migraciones existentes (10):

1. `20260826234712_init`
2. `20260827000000_add_participant_purchase_items`
3. `20260827043341_add_payment_ledger`
4. `20260827050653_add_settings_model`
5. `20260828015456_add_participant_cedula`
6. `20260829000000_add_incidents`
7. `20260830000000_add_participant_rating`
8. `20260902200700_add_users_and_roles`
9. `20260905043651_v2_categories_and_address`
10. `20261208190002_add_expenses`

- **Desarrollo:** `npm run prisma:migrate` (lanza `prisma migrate dev --name init`) o `npx prisma migrate dev`.
- **Producción:** al arrancar se ejecuta `prisma migrate deploy` como subproceso de Electron en modo Node
  (`ELECTRON_RUN_AS_NODE=1`) contra el CLI empaquetado. Es no interactivo e idempotente.

### 12.3 Respaldos

- Archivo elegido por el usuario.
- Restauración con validación de firma `SQLite format 3\0`.
- Respaldo automático `pre-restore-<timestamp>.db` en `userData/backups/`.
- Journal mode `DELETE` (no WAL), por lo que `dev.db` es autocontenido.

---

## 13. Scripts disponibles

| Script | Qué hace |
|--------|----------|
| `npm run dev` | `prisma:generate` + `concurrently` (renderer + main) |
| `npm run dev:renderer` | Vite en `http://localhost:5173` (`strictPort`) |
| `npm run dev:main` | Compila main + preload, construye preload y lanza Electron |
| `npm run build` | Build de renderer + main + preload |
| `npm run start` | Genera Prisma, build completo y lanza Electron |
| `npm run dist` | Build + `electron-builder` (instalador y portable) |
| `npm run prisma:generate` | Genera Prisma Client |
| `npm run prisma:migrate` | `prisma migrate dev --name init` |
| `npm run prisma:studio` | Abre Prisma Studio |
| `npm run lint` / `lint:fix` | ESLint |
| `npm run typecheck` | TypeScript sobre los 3 tsconfigs |
| `npm test` / `test:e2e` | Playwright (suite simulada) |
| `test:e2e:headed` / `test:e2e:ui` | Playwright con UI |
| `test:e2e:real` | Playwright con Electron y BD real |
| `test:e2e:report` | Reporte HTML |

**Detalle de desarrollo:** al cerrar la ventana, `teardownDevProcess()` desconecta Prisma, cierra Electron
y detiene el árbol de `concurrently` (incluido Vite) para liberar el puerto 5173.

---

## 14. Pruebas

- **`tests/e2e/` (9 specs + fixtures):** flujos con API simulada (`smoke`, `events`, `event-flows`,
  `participant`, `payments`, `dashboard`, `alerts`, `csv-import`, `settings`). El spec `scanner.spec.js`
  se eliminó junto con el módulo de Escáner.
- **`tests/e2e-real/` (1 spec):** Electron real + SQLite real. Cubre:
  creación de eventos, configuración por defecto, participantes con pago, abonos, regla del umbral,
  entregas manuales, dashboard, settings, edición/finalización de eventos, incidencias,
  importación CSV, exportación XLSX, recibo PDF, categorías v2.0, dirección, corrección de pago y logo.
  No cubre todavía el módulo de Gastos (no tiene specs E2E propios).
- Config: `playwright.config.js` (web) y `playwright.electron.config.js` (Electron real).
- Reporte generado en `playwright-report-real/` y `test-results/`.

---

## 15. Empaquetado y distribución

`electron-builder.yml`:

- `appId: com.fotografia.gestion`
- `productName: Gestión Fotográfica`
- **`asar: false`** (obligatorio para el motor nativo de Prisma)
- Windows: **NSIS** (instalador) + **portable**
- `executableName: GestionFotografica`
- `signAndEditExecutable: false` (evita el fallo de `winCodeSign` sin Modo desarrollador; la app no está firmada)
- `npmRebuild: false`
- `extraResources`:
  - `node_modules/.prisma/client` → `app/node_modules/.prisma/client` (resolución de `require`)
  - `prisma/schema.prisma` y `prisma/migrations` → `resources/prisma/` (para `migrate deploy`)
- Salida: `dist-app/`
- Requisitos del usuario final: **Windows 10/11 64 bits**, sin internet ni permisos de administrador.

> Distribución: al no estar firmada, Windows SmartScreen mostrará una advertencia la primera vez.
> Ver `RESUMEN-INSTALL-REDISTRIBUCION.md` para el detalle paso a paso.

---

## 16. Guía rápida para desarrolladores

### 16.1 Puesta en marcha

```bash
npm install
npm run prisma:generate
npm run prisma:migrate     # solo si hay migraciones pendientes
npm run dev
```

### 16.2 Añadir un canal IPC nuevo

1. Añadir la constante en `shared/types/ipc.ts` (`IPC_CHANNELS`).
2. Exponer el método en `src/preload/index.ts`.
3. Implementar el handler en `src/main/handlers/<dominio>.handler.ts` con schema Zod y guardia.
4. Implementar regla de negocio en el service y persistencia en el repository.
5. Registrar el handler en `src/main/index.ts` si es un módulo nuevo.
6. Consumir desde un hook de `src/renderer/src/hooks/` con TanStack Query.

### 16.3 Convenciones

- Errores de negocio en **español**, claros para el usuario.
- Toda entrada IPC se valida con Zod en el Main.
- Las operaciones masivas usan transacciones de Prisma.
- La UI no confía en permisos: la autorización se refuerza en el Main.
- Tokens de diseño centralizados en `src/renderer/src/lib/theme.ts`.

---

## 17. Estado actual y hallazgos (revisión del 8/12/2026)

### 17.1 Lo que está bien consolidado

- Separación estricta Handler → Service → Repository con validación en cada capa.
- Autorización forzada en el Main, no solo en la UI.
- Contrato IPC tipado compartido (`shared/`) que evita desincronización.
- Ledger de pagos auditable con recálculo de estado.
- Migraciones automáticas en producción y respaldo de seguridad antes de restaurar.
- Suite E2E real contra Electron + SQLite.

### 17.2 Inconsistencias detectadas (recomendaciones)

| # | Hallazgo | Evidencia | Impacto | Recomendación |
|---|----------|-----------|---------|---------------|
| 1 | ~~El dashboard solo agrega 3 de las 6 categorías~~ **Corregido** | `stats.repository.ts` ya define `CATEGORIES` con las 6 categorías (`SACRAMENTAL`…`MARKETING_DIGITAL`) | — | Resuelto, verificado en código al 8/12/2026 |
| 2 | **La exportación XLSX calcula el total de forma legada** | `export.handler.ts` usa `total = unitPrice * quantity`, ignorando `totalAmount`/`items` | El Excel puede mostrar totales distintos al detalle de compra y al dashboard | Usar la misma función de total adeudado que el resto |
| 11 | **Código huérfano del escáner eliminado** | Se removió `BarcodeScanner.tsx` y `tests/e2e/scanner.spec.js`, pero el canal IPC `participants:getByBarcode`, su handler/servicio y el hook `useParticipantByBarcode` siguen existiendo y ya no los consume ningún componente de la UI | Código muerto de bajo riesgo (no se expone en ninguna vista) | Eliminarlo o reutilizarlo si se planea otra forma de búsqueda por barcode |
| 3 | **El comentario de `PaymentService.create` promete validar el exceso de pago, pero no lo hace** | Solo valida `amount <= 0`; el repositorio permite sobrepagar | Se puede registrar un pago mayor al total | Validar `paidAmount + amount <= total` o decidir explícitamente permitir sobrepago |
| 4 | **`LOGICA_DE_NEGOCIO.md` está desactualizado** | Dice "no hay roles múltiples" y exportación solo CSV; la app tiene ADMIN/AYUDANTE y XLSX | Confusión para nuevos desarrolladores | Reemplazar por este documento o actualizarlo |
| 5 | **`DOCUMENTO_TECNICO.md` describe al AYUDANTE como solo lectura** | Hoy puede registrar/corregir pagos y generar recibos (`requireStaff`) | Documentación de permisos incorrecta | Actualizar la tabla de roles |
| 6 | **La cédula figura como opcional en la documentación antigua** | `CreateParticipantSchema` la exige (4-12 dígitos) en alta manual; en importación sí es opcional | Fricción si se espera opcional | Decidir si debe ser obligatoria y alinear schema + docs |
| 7 | **`prisma:migrate` usa `--name init` fijo** | `package.json` | Migraciones nuevas pueden quedar con nombre engañoso | Usar `prisma migrate dev` sin nombre o un nombre descriptivo |
| 8 | **`BODA` pertenece a dos categorías** | `CategorySubtypeMap`: `SACRAMENTAL` y `BODAS_Y_15` | Ambigüedad semántica en reportes | Definir la categoría canónica o documentar la intención |
| 9 | **`PaymentRepository.correct` no es atómico** | Elimina el pago y luego actualiza el participante en pasos separados | Si falla el update, el ledger y el saldo quedan inconsistentes | Envolver en `prisma.$transaction` |
| 10 | **La información de la app estaba dispersa** | 6 documentos .md con distinto nivel de vigencia | Difícil onboarding | Este archivo como punto único de entrada |

> Ninguno de estos hallazgos bloquea la operación; son mejoras de consistencia y documentación.

---

## 18. Glosario

| Término | Significado |
|---------|-------------|
| **Evento** | Sesión fotográfica o trabajo programado (comunión, boda, retrato escolar, vasos, etc.). |
| **Participante** | Cliente registrado dentro de un evento; a quien se cobra y se entrega. |
| **Cover price** | Precio base por participante definido en el evento. |
| **Detalle de compra** | Carrito/factura de ítems del participante (`items`). |
| **Barcode** | Código único generado por participante para rastreo (el escaneo por código de barras se eliminó de la UI; el campo y el canal IPC de búsqueda siguen existiendo). |
| **Gasto** | Egreso operativo o de evento (`Expense`) usado para calcular la utilidad neta. |
| **Utilidad neta** | Cobrado menos gastos del período o del evento. |
| **Ledger** | Historial de transacciones de pago. |
| **ENTREGADO** | El participante ya recibió físicamente su material. |
| **Umbral de entrega** | % mínimo pagado exigido para marcar `ENTREGADO` (configurable, por defecto 50%). |
| **Respaldo de seguridad** | Copia automática de la BD antes de restaurar un respaldo. |

---

*Este documento es la referencia integral de la aplicación. Si se modifica el comportamiento del sistema,
actualízalo junto con el código.*
