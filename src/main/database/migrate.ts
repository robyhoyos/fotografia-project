// src/main/database/migrate.ts
// Aplicación automática de migraciones de Prisma al arrancar.
//
// `prisma migrate deploy` se ejecuta tanto en desarrollo como en la app
// empaquetada para que una instalación nueva cree la BD y una actualización
// aplique los cambios de esquema SIN perder los datos existentes. En desarrollo
// esto evita el clásico "The table main.Expense does not exist" cuando se
// arranca la app antes de correr `npm run prisma:migrate`.
//
// `prisma migrate deploy`:
//  - Es NO interactivo (no pide confirmación), ideal para un arranque automático.
//  - Aplica únicamente las migraciones pendientes (nunca ejecuta DROP ni borra filas).
//  - Es idempotente: en una BD al día simplemente no aplica nada.
//
// El CLI de Prisma se ejecuta como subproceso usando el propio binario de
// Electron en modo Node puro (ELECTRON_RUN_AS_NODE=1) contra el CLI empaquetado
// en `resources/app/node_modules/prisma/build/index.js` (ver electron-builder.yml:
// `prisma` vive en `dependencies` para que electron-builder lo incluya).

import { app } from 'electron'
import { execFile } from 'child_process'
import path from 'path'
import fs from 'fs'
import { getDatabasePath, isPackaged } from './paths'

let migrationsApplied = false

/**
 * @function resolveDataSourceUrl
 * @description Devuelve la URL file: de la BD en uso, en la misma forma
 * ("file:C:/...") que bootstrap.ts genera antes de construir PrismaClient.
 * Si el entorno ya definió DATABASE_URL (tests e2e), se respeta.
 */
function resolveDataSourceUrl(): string {
  return process.env.DATABASE_URL ?? `file:${getDatabasePath().replace(/\\/g, '/')}`
}

/**
 * @function resolvePrismaPaths
 * @description Ubica el CLI y el schema tanto en desarrollo como empaquetado.
 * En desarrollo el schema vive en <proyecto>/prisma; en producción se copia a
 * resources/prisma.
 */
function resolvePrismaPaths(): { cliPath: string; schemaPath: string } | null {
  const cliPath = path.join(
    app.getAppPath(),
    'node_modules',
    'prisma',
    'build',
    'index.js',
  )
  const schemaPath = isPackaged()
    ? path.join(process.resourcesPath, 'prisma', 'schema.prisma')
    : path.join(app.getAppPath(), 'prisma', 'schema.prisma')

  if (!fs.existsSync(cliPath)) {
    console.warn('[Migrate] CLI de Prisma no encontrado:', cliPath)
    return null
  }
  if (!fs.existsSync(schemaPath)) {
    console.warn('[Migrate] Schema de Prisma no encontrado:', schemaPath)
    return null
  }

  return { cliPath, schemaPath }
}

function migrationEnv(): NodeJS.ProcessEnv {
  return {
    ...process.env,
    ELECTRON_RUN_AS_NODE: '1',
    DATABASE_URL: resolveDataSourceUrl(),
  }
}

/**
 * @function applyMigrations
 * @description Ejecuta `prisma migrate deploy` antes de `prisma.$connect()`.
 * Se inicia desde bootstrap.ts lo antes posible y se espera en index.ts.
 * Si falla se loguea el error pero la app continúa el arranque para no dejarla
 * inoperante (el fallo suele deberse a un entorno sin permisos o a un CLI
 * ausente en builds antiguos).
 */
export async function applyMigrations(): Promise<void> {
  if (migrationsApplied) return

  const paths = resolvePrismaPaths()
  if (!paths) return

  console.info('[Migrate] Aplicando migraciones de base de datos...')
  await new Promise<void>((resolve) => {
    execFile(
      process.execPath,
      [paths.cliPath, 'migrate', 'deploy', '--schema', paths.schemaPath],
      {
        env: migrationEnv(),
        windowsHide: true,
        cwd: path.dirname(paths.schemaPath),
      },
      (error, stdout, stderr) => {
        if (stdout) console.info('[Migrate] ' + stdout.trim())
        if (stderr) console.info('[Migrate] ' + stderr.trim())
        if (error) {
          console.warn('[Migrate] No se pudieron aplicar migraciones:', error.message)
        } else {
          migrationsApplied = true
          console.info('[Migrate] Migraciones aplicadas correctamente')
        }
        resolve()
      },
    )
  })
}
