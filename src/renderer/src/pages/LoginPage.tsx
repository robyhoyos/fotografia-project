// src/renderer/src/pages/LoginPage.tsx
// Pantalla de acceso a la aplicación de gestión fotográfica.
//
// Dos modos según el estado de la app:
//  - "setup": primer arranque → crear el administrador inicial.
//  - "login": usuarios existentes → iniciar sesión.
//
// Diseño: tarjeta única centrada sobre fondo oscuro con halos de marca
// (ver handoff en inicioSesion/README.md). Solo se muestra el símbolo "V"
// del logo, sin datos de contacto.

import React, { useRef, useState } from 'react'
import { useAuthStore } from '../stores/auth.store'
import { useToast } from '../hooks/useToast'
import logoSymbol from '../assets/logo-symbol.png'

interface LoginPageProps {
  mode: 'setup' | 'login'
}

const inputBase: React.CSSProperties = {
  width: '100%',
  height: 48,
  boxSizing: 'border-box',
  padding: '0 16px',
  background: '#0b100e',
  border: '1px solid #26312c',
  borderRadius: 10,
  color: '#fff',
  fontFamily: 'Inter, sans-serif',
  fontSize: 15,
  fontWeight: 400,
  outline: 'none',
}

const labelStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  fontFamily: 'Inter, sans-serif',
  fontWeight: 500,
  fontSize: 13,
  color: '#cfd6dd',
}

const EyeIcon = ({ open }: { open: boolean }) =>
  open ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )

export function LoginPage({ mode }: LoginPageProps) {
  const login = useAuthStore((s) => s.login)
  const { success } = useToast()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  const isSetup = mode === 'setup'

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFieldError(null)

    if (isSetup) {
      if (!username.trim()) return setFieldError('Escribe un nombre de usuario')
      if (password.length < 6)
        return setFieldError('La contraseña debe tener al menos 6 caracteres')
      if (password !== confirm)
        return setFieldError('Las contraseñas no coinciden')

      setLoading(true)
      try {
        const res = await window.api.auth.setupAdmin({
          username,
          password,
          displayName: displayName || null,
        })
        if (res.success && res.data) {
          useAuthStore.getState().setUser(res.data)
          useAuthStore.setState({ status: 'authenticated' })
          success('Bienvenido', 'Administrador configurado correctamente')
        } else {
          setFieldError(res.error || 'No se pudo configurar el administrador')
        }
      } catch (err) {
        setFieldError((err as Error).message)
      } finally {
        setLoading(false)
      }
      return
    }

    // Modo login
    if (!username.trim()) return setFieldError('Escribe tu nombre de usuario')
    if (!password) return setFieldError('Escribe tu contraseña')

    setLoading(true)
    try {
      await login(username, password)
      success('Bienvenido', 'Sesión iniciada')
    } catch (err) {
      setFieldError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 32,
        overflowY: 'auto',
        fontFamily: 'Inter, sans-serif',
        color: '#fff',
        backgroundColor: '#0a0d0c',
        backgroundImage: [
          'radial-gradient(circle at 12% 15%, #e11d7430, transparent 38%)',
          'radial-gradient(circle at 88% 85%, #2563eb33, transparent 40%)',
          'radial-gradient(circle at 85% 12%, #f59e0b1f, transparent 30%)',
          'radial-gradient(circle at 15% 88%, #10b9811f, transparent 30%)',
        ].join(', '),
      }}
    >
      <form
        onSubmit={handleSubmit}
        style={{
          width: '100%',
          maxWidth: 400,
          boxSizing: 'border-box',
          background: '#111715',
          border: '1px solid #222c28',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 30px 80px #000a',
        }}
      >
        <div style={{ height: 5, background: 'linear-gradient(90deg, #e11d74, #f59e0b, #10b981, #2563eb)' }} />

        <div style={{ padding: '36px 36px 32px', display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* ─── Logo ─────────────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12, textAlign: 'center' }}>
            <div
              style={{
                width: 100,
                height: 92,
                overflow: 'hidden',
                borderRadius: 14,
                background: '#fff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img
                src={logoSymbol}
                alt="Victoria Visual"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
            <div
              style={{
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: 800,
                fontSize: 22,
                lineHeight: 1,
                letterSpacing: '0.05em',
                marginTop: 6,
              }}
            >
              VICTORIA VISUAL
            </div>
            <div
              style={{
                fontFamily: 'Montserrat, sans-serif',
                fontWeight: 500,
                fontSize: 10,
                letterSpacing: '0.46em',
                color: '#9aa6b2',
                marginRight: '-0.46em',
              }}
            >
              ESTUDIO CREATIVO
            </div>
          </div>

          {isSetup && (
            <p style={{ margin: 0, textAlign: 'center', fontSize: 12, color: '#9aa6b2' }}>
              Primer paso — configura la cuenta de administrador
            </p>
          )}

          <div style={{ height: 1, background: '#222c28' }} />

          {isSetup && (
            <label style={labelStyle}>
              Nombre visible <span style={{ color: '#66726d' }}>(opcional)</span>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ej: Andrés"
                className="login-input"
                style={inputBase}
              />
            </label>
          )}

          <label style={labelStyle}>
            Usuario
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="nombre de usuario"
              autoComplete="username"
              autoFocus
              className="login-input"
              style={inputBase}
            />
          </label>

          <label style={labelStyle}>
            Contraseña
            <div style={{ position: 'relative' }}>
              <input
                ref={passwordRef}
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                className="login-input"
                style={{ ...inputBase, paddingRight: 48 }}
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="login-eye-btn"
                style={{
                  position: 'absolute',
                  right: 6,
                  top: 6,
                  width: 36,
                  height: 36,
                  border: 0,
                  background: 'transparent',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <EyeIcon open={showPassword} />
              </button>
            </div>
          </label>

          {isSetup && (
            <label style={labelStyle}>
              Confirmar contraseña
              <div style={{ position: 'relative' }}>
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="repite la contraseña"
                  autoComplete="new-password"
                  className="login-input"
                  style={{ ...inputBase, paddingRight: 48 }}
                />
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => setShowConfirm((v) => !v)}
                  aria-label={showConfirm ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="login-eye-btn"
                  style={{
                    position: 'absolute',
                    right: 6,
                    top: 6,
                    width: 36,
                    height: 36,
                    border: 0,
                    background: 'transparent',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <EyeIcon open={showConfirm} />
                </button>
              </div>
            </label>
          )}

          {isSetup && (
            <div
              style={{
                borderRadius: 10,
                border: '1px solid #222c28',
                background: '#0b100e',
                padding: '10px 12px',
                fontSize: 12,
                lineHeight: 1.5,
                color: '#9aa6b2',
              }}
            >
              El administrador podrá crear eventos, participantes, gestionar pagos,
              exportaciones, respaldos y usuarios adicionales con rol de ayudante.
            </div>
          )}

          {fieldError && (
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 8,
                borderRadius: 10,
                border: '1px solid rgba(239,68,68,0.4)',
                background: 'rgba(239,68,68,0.14)',
                padding: '10px 12px',
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#f87171"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ flexShrink: 0, marginTop: 1 }}
              >
                <path d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p style={{ margin: 0, fontSize: 12.5, color: '#fecaca', fontFamily: 'Inter, sans-serif' }}>
                {fieldError}
              </p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-70"
            style={{
              height: 50,
              border: 0,
              borderRadius: 10,
              marginTop: 4,
              background: 'linear-gradient(90deg, #e11d74, #7c3aed 55%, #2563eb)',
              color: '#fff',
              fontFamily: 'Inter, sans-serif',
              fontWeight: 700,
              fontSize: 15,
              cursor: loading ? 'default' : 'pointer',
              boxShadow: '0 10px 28px #7c3aed40',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
            }}
          >
            {loading ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white/90" />
                {isSetup ? 'Configurando...' : 'Ingresando...'}
              </>
            ) : isSetup ? (
              'Crear cuenta de administrador'
            ) : (
              'Iniciar sesión'
            )}
          </button>
        </div>
      </form>
    </div>
  )
}
