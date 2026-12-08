// src/renderer/src/components/events/EventExpensesPanel.tsx
// Bloque "Gastos del Evento" dentro del detalle de un evento.
// Permite registrar gastos pre-vinculados al eventId y muestra la utilidad neta.

import React, { useMemo, useState } from 'react'
import { useThemeTokens } from '../../lib/theme'
import { useToast } from '../../hooks/useToast'
import { useExpenses, useCreateExpense, useDeleteExpense } from '../../hooks/useExpenses'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { formatCOP } from '../../lib/format'
import { EXPENSE_CATEGORY_LABELS, EXPENSE_CATEGORY_OPTIONS } from '../../lib/expenses'
import type { ExpenseCategory, ExpenseRecord } from '../../../../../shared/types/ipc'

interface EventExpensesPanelProps {
  eventId: string
  collected: number
  readOnly: boolean
}

function todayInputValue(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

interface ConfirmState {
  isOpen: boolean
  title: string
  message: string
  confirmLabel: string
  variant: 'danger' | 'warning' | 'info'
  onConfirm: () => void
}

export function EventExpensesPanel({ eventId, collected, readOnly }: EventExpensesPanelProps) {
  const t = useThemeTokens()
  const { success, error: toastError } = useToast()

  const { data: expenses = [], isLoading } = useExpenses({ eventId })
  const createExpense = useCreateExpense()
  const deleteExpense = useDeleteExpense()

  const [modalOpen, setModalOpen] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [category, setCategory] = useState<ExpenseCategory>('OTROS')
  const [date, setDate] = useState(todayInputValue())
  const [method, setMethod] = useState('')
  const [notes, setNotes] = useState('')
  const [confirm, setConfirm] = useState<ConfirmState>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmar',
    variant: 'warning',
    onConfirm: () => {},
  })

  const totalExpenses = useMemo(
    () => expenses.reduce((sum, e) => sum + e.amount, 0),
    [expenses]
  )
  const netProfit = collected - totalExpenses

  const openCreate = () => {
    setDescription('')
    setAmount('')
    setCategory('OTROS')
    setDate(todayInputValue())
    setMethod('')
    setNotes('')
    setModalOpen(true)
  }

  const requestSave = () => {
    const desc = description.trim()
    const value = Number(amount)
    if (!desc) {
      toastError('Descripción requerida', 'Escribe qué se compró o pagó para este evento')
      return
    }
    if (!Number.isInteger(value) || value <= 0) {
      toastError('Monto inválido', 'El monto debe ser un entero en COP mayor a 0')
      return
    }

    setConfirm({
      isOpen: true,
      title: 'Confirmar gasto del evento',
      message: `Se registrará "${desc}" por ${formatCOP(value)} COP vinculado a este evento.`,
      confirmLabel: 'Registrar gasto',
      variant: 'warning',
      onConfirm: () => {
        setConfirm((c) => ({ ...c, isOpen: false }))
        createExpense.mutate(
          {
            description: desc,
            amount: value,
            category,
            eventId,
            date: date ? new Date(`${date}T12:00:00`).toISOString() : undefined,
            method: method.trim() || null,
            notes: notes.trim() || null,
          },
          {
            onSuccess: () => {
              success('Gasto registrado', 'La utilidad del evento se actualizó')
              setModalOpen(false)
            },
            onError: (err) => toastError('Error al registrar', err.message),
          }
        )
      },
    })
  }

  const requestDelete = (expense: ExpenseRecord) => {
    setConfirm({
      isOpen: true,
      title: 'Eliminar gasto del evento',
      message: `¿Eliminar "${expense.description}" por ${formatCOP(expense.amount)} COP?`,
      confirmLabel: 'Eliminar',
      variant: 'danger',
      onConfirm: () => {
        setConfirm((c) => ({ ...c, isOpen: false }))
        deleteExpense.mutate(expense.id, {
          onSuccess: () => success('Gasto eliminado', 'La utilidad del evento se actualizó'),
          onError: (err) => toastError('Error al eliminar', err.message),
        })
      },
    })
  }

  const inputClass = `w-full rounded-lg border px-3 py-2 text-sm ${t.input}`
  const labelClass = `text-xs font-medium uppercase tracking-wider ${t.textMuted}`

  return (
    <section className={`overflow-hidden rounded-xl border ${t.border} ${t.cardBg}`}>
      {/* Barra compacta: siempre visible, sin empujar la tabla de participantes. */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            <h3 className={`font-semibold ${t.textPrimary}`}>Gastos del Evento</h3>
            <span className={t.textMuted}>·</span>
            <span className={t.textMuted}>
              {expenses.length} gasto{expenses.length === 1 ? '' : 's'}
            </span>
            <span className={t.textMuted}>·</span>
            <span className={t.textMuted}>{formatCOP(totalExpenses)} COP</span>
            <span className={t.textMuted}>·</span>
            <span className={`font-semibold ${netProfit >= 0 ? t.okText : t.dangerText}`}>
              Utilidad neta: {formatCOP(netProfit)} COP
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {!readOnly && (
            <button
              onClick={openCreate}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-emerald-500"
            >
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Agregar gasto
            </button>
          )}
          <button
            onClick={() => setExpanded((value) => !value)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${t.btnGhost}`}
            aria-expanded={expanded}
          >
            {expanded ? 'Ocultar detalle' : 'Ver detalle'}
            <svg
              className={`h-3.5 w-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
        </div>
      </div>

      {expanded && (
        <div className={`border-t ${t.border}`}>
          <div className="max-h-56 overflow-y-auto">
            {isLoading ? (
              <div className="flex justify-center py-6">
                <div className="h-5 w-5 animate-spin rounded-full border-b-2 border-emerald-500" />
              </div>
            ) : expenses.length === 0 ? (
              <p className={`px-4 py-5 text-sm ${t.textMuted}`}>
                Aún no hay gastos registrados para este evento.
              </p>
            ) : (
              <ul className={`divide-y ${t.divider}`}>
                {expenses.map((expense) => (
                  <li key={expense.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <p className={`truncate text-sm ${t.textPrimary}`}>{expense.description}</p>
                      <p className={`text-xs ${t.textMuted}`}>
                        {new Date(expense.date).toLocaleDateString('es-CO', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}{' '}
                        · {EXPENSE_CATEGORY_LABELS[expense.category]}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`text-sm font-semibold ${t.dangerText}`}>
                        {formatCOP(expense.amount)}
                      </span>
                      {!readOnly && (
                        <button
                          onClick={() => requestDelete(expense)}
                          title="Eliminar gasto"
                          className={`rounded p-1 transition-colors ${t.iconBtn} ${t.iconBtnDanger}`}
                        >
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {modalOpen && (
        <>
          <div className={`fixed inset-0 z-[70] ${t.overlay}`} onClick={() => setModalOpen(false)} />
          <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
            <div className={`w-full max-w-lg rounded-xl border shadow-2xl ${t.border} ${t.drawerBg}`}>
              <div className={`flex items-center justify-between border-b px-5 py-4 ${t.border}`}>
                <div>
                  <h3 className={`text-base font-semibold ${t.textPrimary}`}>Agregar gasto al evento</h3>
                  <p className={`text-xs ${t.textMuted}`}>Quedará vinculado automáticamente a este evento.</p>
                </div>
                <button
                  onClick={() => setModalOpen(false)}
                  className={`rounded p-1.5 transition-colors ${t.iconBtn}`}
                  title="Cerrar"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid gap-3 px-5 py-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className={labelClass}>Descripción *</label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Ej: Alquiler de lentes"
                    className={`mt-1 ${inputClass}`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Monto (COP) *</label>
                  <div className="relative mt-1">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder="0"
                      className={`${inputClass} pr-14`}
                    />
                    <span className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-medium ${t.textMuted}`}>
                      COP
                    </span>
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Categoría</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                    className={`mt-1 ${inputClass}`}
                  >
                    {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Fecha</label>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className={`mt-1 ${inputClass}`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Método de pago</label>
                  <input
                    type="text"
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    placeholder="Efectivo, Nequi..."
                    className={`mt-1 ${inputClass}`}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className={labelClass}>Notas</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Detalle adicional (opcional)"
                    className={`mt-1 ${inputClass}`}
                  />
                </div>
              </div>

              <div className={`flex justify-end gap-3 border-t px-5 py-4 ${t.border}`}>
                <button
                  onClick={() => setModalOpen(false)}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${t.btnGhost}`}
                >
                  Cancelar
                </button>
                <button
                  onClick={requestSave}
                  disabled={createExpense.isPending}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
                >
                  {createExpense.isPending ? 'Guardando...' : 'Guardar gasto'}
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      <ConfirmDialog
        isOpen={confirm.isOpen}
        title={confirm.title}
        message={confirm.message}
        confirmLabel={confirm.confirmLabel}
        variant={confirm.variant}
        onConfirm={confirm.onConfirm}
        onCancel={() => setConfirm((c) => ({ ...c, isOpen: false }))}
      />
    </section>
  )
}
