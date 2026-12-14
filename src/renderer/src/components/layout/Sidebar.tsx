// src/renderer/src/components/layout/Sidebar.tsx
// Sidebar de navegación de la aplicación.
// Muestra secciones principales y permite navegar entre vistas.

import React, { useState } from 'react'
import { useUIStore } from '../../stores/ui.store'
import { useAuthStore } from '../../stores/auth.store'
import { useToast } from '../../hooks/useToast'
import { useSettingValue } from '../../hooks/useSettings'
import { useThemeTokens } from '../../lib/theme'
import { ConfirmDialog } from '../ui/ConfirmDialog'

type View = 'events' | 'dashboard' | 'alerts' | 'clients' | 'settings' | 'expenses'

interface SidebarProps {
  activeView: View
  onNavigate: (view: View) => void
}

// Vistas solo visibles para administradores (acceso total).
const ADMIN_ONLY_VIEWS: View[] = ['clients', 'settings', 'expenses']

const NAV_ITEMS: { id: View; label: string; icon: React.ReactNode }[] = [
  {
    id: 'events',
    label: 'Eventos',
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    id: 'alerts',
    label: 'Alertas',
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
    ),
  },
  {
    id: 'expenses',
    label: 'Gastos',
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
    ),
  },
  {
    id: 'clients',
    label: 'Clientes Registrados',
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-1.13a4 4 0 10-4-4 4 4 0 004 4zm6-5a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
  {
    id: 'settings',
    label: 'Configuración',
    icon: (
      <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    ),
  },
]

export function Sidebar({ activeView, onNavigate }: SidebarProps) {
  const { sidebarOpen, toggleSidebar } = useUIStore()
  const { success, error: toastError } = useToast()
  const t = useThemeTokens()
  const [dbLoading, setDbLoading] = useState(false)
  const [showRestoreConfirm, setShowRestoreConfirm] = useState(false)

  const isAdmin = useAuthStore((s) => s.isAdmin)
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  const businessName = useSettingValue('business_name', 'FotoApp')
  const businessTagline = useSettingValue('business_tagline', 'Gestión Fotográfica')
  const businessLogo = useSettingValue('business_logo', '')
  const hasLogo = !!businessLogo && businessLogo.length > 20

  // Colapsado: deja una barra angosta con el botón para volver a abrir el menú.
  if (!sidebarOpen) {
    return (
      <aside className={`flex h-full w-12 shrink-0 flex-col items-center border-r border-gray-800/50 py-4 ${t.sidebarBg}`}>
        <button
          onClick={toggleSidebar}
          className="rounded-md p-2 text-gray-400 hover:bg-gray-800 hover:text-white transition-colors"
          title="Mostrar menú"
          aria-label="Mostrar menú"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
          </svg>
        </button>
      </aside>
    )
  }

  const bgClass = t.sidebarBg
  const borderClass = 'border-r border-gray-800/50'

  // Filtra las vistas prohibidas para el rol ayudante
  const visibleNavItems = NAV_ITEMS.filter(
    (item) => !isAdmin ? !ADMIN_ONLY_VIEWS.includes(item.id) : true
  )

  const handleLogout = async () => {
    await logout()
    success('Sesión cerrada', 'Vuelve pronto')
  }

  const handleBackup = async () => {
    setDbLoading(true)
    try {
      const result = await window.api.database.backup()
      if (result.success) {
        success('Respaldo creado', result.message || 'Archivo guardado exitosamente')
      } else {
        if (result.error !== 'Operación cancelada por el usuario') {
          toastError('Error al crear respaldo', result.error)
        }
      }
    } catch {
      toastError('Error inesperado', 'No se pudo crear el respaldo')
    } finally {
      setDbLoading(false)
    }
  }

  const handleRestore = async () => {
    setDbLoading(true)
    try {
      const result = await window.api.database.restore()
      if (result.success) {
        success('Restaurado', result.message || 'Base de datos restaurada')
        window.location.reload()
      } else {
        if (result.error !== 'Operación cancelada por el usuario') {
          toastError('Error al restaurar', result.error)
        }
      }
    } catch {
      toastError('Error inesperado', 'No se pudo restaurar la base de datos')
    } finally {
      setDbLoading(false)
      setShowRestoreConfirm(false)
    }
  }

  return (
    <aside className={`flex h-full w-56 flex-col ${bgClass} ${borderClass}`}>
      <div className="px-4 py-6">
        <div className="relative flex flex-col items-center gap-3 text-center">
          <button
            onClick={toggleSidebar}
            className="absolute right-0 top-0 rounded-md p-1 text-gray-500 hover:bg-gray-800 hover:text-white transition-colors"
            title="Colapsar sidebar"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
          {hasLogo ? (
            <img
              src={`data:image/png;base64,${businessLogo}`}
              alt="Logo"
              title={businessName}
              className="h-14 w-14 shrink-0 rounded-lg object-contain"
            />
          ) : (
            <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
          )}
          <div className="w-full min-w-0 px-5">
            <p className="font-display text-base font-bold leading-tight text-white tracking-tight truncate">{businessName}</p>
            <p className="text-[10px] text-gray-500 uppercase tracking-widest truncate">{businessTagline}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 space-y-1">
        {visibleNavItems.map((item) => {
          const isActive = activeView === item.id
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg border-l-2 px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? 'border-l-emerald-500 bg-emerald-500/15 text-emerald-400'
                  : 'border-l-transparent text-gray-400 hover:bg-gray-800/50 hover:text-white'
              }`}
            >
              {item.icon}
              {item.label}
            </button>
          )
        })}
      </nav>

      {isAdmin && (
        <div className="border-t border-gray-800/50 px-3 py-3 space-y-1">
          <button
            onClick={handleBackup}
            disabled={dbLoading}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-gray-400 hover:bg-gray-800/50 hover:text-white transition-colors disabled:opacity-50"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
            </svg>
            {dbLoading ? 'Procesando...' : 'Crear respaldo'}
          </button>
          <button
            onClick={() => setShowRestoreConfirm(true)}
            disabled={dbLoading}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-gray-400 hover:bg-gray-800/50 hover:text-white transition-colors disabled:opacity-50"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3-3m0 0l-3 3m3-3v12" />
            </svg>
            {dbLoading ? 'Procesando...' : 'Restaurar respaldo'}
          </button>
        </div>
      )}

      {/* Usuario de la sesión + cerrar sesión */}
      <div className="border-t border-gray-800/50 px-3 py-3">
        <div className="flex items-center gap-2.5 rounded-lg px-2 py-1.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-500/20 font-display text-sm font-bold text-emerald-400">
            {(user?.displayName || user?.username || '?').charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-gray-200">
              {user?.displayName || user?.username}
            </p>
            <p className="text-[10px] uppercase tracking-widest text-gray-500">
              {isAdmin ? 'Administrador' : 'Ayudante'}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-md p-1.5 text-gray-500 transition-colors hover:bg-gray-800/70 hover:text-white"
            title="Cerrar sesión"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
          </button>
        </div>
      </div>

      <div className="border-t border-gray-800/50 px-4 py-4">
        <p className="text-[10px] text-gray-600 text-center leading-relaxed">
          Desarrollado por Roby Hoyos
          <br />
          <span className="text-[9px] text-gray-700">robyhoyos@gmail.com</span>
        </p>
      </div>

      <ConfirmDialog
        isOpen={showRestoreConfirm}
        title="Restaurar respaldo"
        message="Se cerrará la conexión actual y se reemplazará con el archivo seleccionado. Los datos no respaldados se perderán."
        confirmLabel="Restaurar"
        variant="danger"
        onConfirm={handleRestore}
        onCancel={() => setShowRestoreConfirm(false)}
      />
    </aside>
  )
}
