// src/renderer/src/pages/ExpensesPage.tsx
// Módulo de Gastos (solo ADMIN): KPIs, filtros, tabla y registro/edición.
// Todo movimiento exige confirmación explícita (crear, editar y eliminar).

import React, { useMemo, useState } from 'react'
import { useThemeTokens } from '../lib/theme'
import { useToast } from '../hooks/useToast'
import { useEvents } from '../hooks/useEvents'
import {
  useExpenses,
  useExpenseSummary,
  useCreateExpense,
  useUpdateExpense,
  useDeleteExpense,
} from '../hooks/useExpenses'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { formatCOP } from '../lib/format'
import {
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_CATEGORY_OPTIONS,
  MONTH_OPTIONS,
} from '../lib/expenses'
import type { ExpenseCategory, ExpenseRecord } from '../../../../shared/types/ipc'
import type { CreateExpenseInput, UpdateExpenseInput } from '../../../../shared/schemas/expense.schema'

const CURRENT_DATE = new Date()
const CURRENT_YEAR = CURRENT_DATE.getFullYear()

function todayInputValue(): string {
  const y = CURRENT_DATE.getFullYear()
  const m = String(CURRENT_DATE.getMonth() + 1).padStart(2, '0')
  const d = String(CURRENT_DATE.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

interface ExpenseFormState {
  id: string | null
  description: string
  amount: string
  category: ExpenseCategory
  date: string
  method: string
  notes: string
  eventId: string
}

const EMPTY_FORM: ExpenseFormState = {
  id: null,
  description: '',
  amount: '',
  category: 'OTROS',
  date: todayInputValue(),
  method: '',
  notes: '',
  eventId: '',
}

interface ConfirmState {
  isOpen: boolean
  title: string
  message: string
  confirmLabel: string
  variant: 'danger' | 'warning' | 'info'
  onConfirm: () => void
}

export function ExpensesPage() {
  const t = useThemeTokens()
  const { success, error: toastError } = useToast()

  const [month, setMonth] = useState(CURRENT_DATE.getMonth() + 1)
  const [year, setYear] = useState(CURRENT_YEAR)
  const [filterEventId, setFilterEventId] = useState('')
  const [filterCategory, setFilterCategory] = useState<'' | ExpenseCategory>('')

  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState<ExpenseFormState>(EMPTY_FORM)
  const [confirm, setConfirm] = useState<ConfirmState>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmar',
    variant: 'warning',
    onConfirm: () => {},
  })

  const { data: eventsData } = useEvents({
    page: 1,
    pageSize: 200,
    sortBy: 'date',
    sortOrder: 'desc',
  })
  const events = eventsData?.items ?? []

  const listFilters = useMemo(
    () => ({
      month,
      year,
      ...(filterEventId ? { eventId: filterEventId } : {}),
      ...(filterCategory ? { category: filterCategory } : {}),
    }),
    [month, year, filterEventId, filterCategory]
  )

  const summaryFilters = useMemo(
    () => ({
      month,
      year,
      ...(filterCategory ? { category: filterCategory } : {}),
    }),
    [month, year, filterCategory]
  )

  const { data: expenses = [], isLoading } = useExpenses(listFilters)
  const { data: summary } = useExpenseSummary(summaryFilters)
  const createExpense = useCreateExpense()
  const updateExpense = useUpdateExpense()
  const deleteExpense = useDeleteExpense()

  const years = useMemo(() => {
    const base = [CURRENT_YEAR - 2, CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1]
    return Array.from(new Set([...base, year])).sort((a, b) => b - a)
  }, [year])

  const openCreate = () => {
    setForm({ ...EMPTY_FORM, date: todayInputValue() })
    setModalOpen(true)
  }

  const openEdit = (expense: ExpenseRecord) => {
    setForm({
      id: expense.id,
      description: expense.description,
      amount: String(expense.amount),
      category: expense.category,
      date: expense.date.slice(0, 10),
      method: expense.method ?? '',
      notes: expense.notes ?? '',
      eventId: expense.eventId ?? '',
    })
    setModalOpen(true)
  }

  const closeModal = () => {
    setModalOpen(false)
    setForm(EMPTY_FORM)
  }

  const requestSave = () => {
    const description = form.description.trim()
    const amount = Number(form.amount)

    if (!description) {
      toastError('Descripción requerida', 'Escribe qué se compró o pagó')
      return
    }
    if (!Number.isInteger(amount) || amount <= 0) {
      toastError('Monto inválido', 'El monto debe ser un entero en COP mayor a 0')
      return
    }

    const payload: CreateExpenseInput = {
      description,
      amount,
      category: form.category,
      date: form.date ? new Date(`${form.date}T12:00:00`).toISOString() : undefined,
      method: form.method.trim() || null,
      notes: form.notes.trim() || null,
      eventId: form.eventId || null,
    }

    setConfirm({
      isOpen: true,
      title: form.id ? 'Confirmar edición de gasto' : 'Confirmar registro de gasto',
      message: `${
        form.id ? 'Se actualizará' : 'Se registrará'
      } el gasto "${description}" por ${formatCOP(amount)} COP.${
        form.eventId ? ' Quedará vinculado al evento seleccionado.' : ''
      }`,
      confirmLabel: form.id ? 'Guardar cambios' : 'Registrar gasto',
      variant: 'warning',
      onConfirm: () => {
        setConfirm((c) => ({ ...c, isOpen: false }))
        if (form.id) {
          const updatePayload: UpdateExpenseInput = { id: form.id, ...payload }
          updateExpense.mutate(updatePayload, {
            onSuccess: () => {
              success('Gasto actualizado', 'Los totales se recalcularon')
              closeModal()
            },
            onError: (err) => toastError('Error al actualizar', err.message),
          })
        } else {
          createExpense.mutate(payload, {
            onSuccess: () => {
              success('Gasto registrado', 'Los totales se recalcularon')
              closeModal()
            },
            onError: (err) => toastError('Error al registrar', err.message),
          })
        }
      },
    })
  }

  const requestDelete = (expense: ExpenseRecord) => {
    setConfirm({
      isOpen: true,
      title: 'Eliminar gasto',
      message: `¿Eliminar el gasto "${expense.description}" por ${formatCOP(expense.amount)} COP? Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar',
      variant: 'danger',
      onConfirm: () => {
        setConfirm((c) => ({ ...c, isOpen: false }))
        deleteExpense.mutate(expense.id, {
          onSuccess: () => success('Gasto eliminado', 'Los totales se recalcularon'),
          onError: (err) => toastError('Error al eliminar', err.message),
        })
      },
    })
  }

  const inputClass = `w-full rounded-lg border px-3 py-2 text-sm ${t.input}`
  const selectClass = `${inputClass} ${t.textPrimary}`
  const labelClass = `text-xs font-medium uppercase tracking-wider ${t.textMuted}`

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className={`text-lg font-semibold ${t.textPrimary}`}>Gastos</h2>
          <p className={`text-sm ${t.textMuted}`}>
            Controla lo que sale del negocio y calcula tu utilidad real
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500"
        >
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Registrar gasto
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <KpiCard
          label="Total Gastos del Mes"
          value={formatCOP(summary?.monthTotal ?? 0)}
          unit="COP"
          color={t.dangerText}
        />
        <KpiCard
          label="Gastos en Eventos"
          value={formatCOP(summary?.eventsTotal ?? 0)}
          unit="COP"
          color={t.accent}
        />
        <KpiCard
          label="Gastos Operativos"
          value={formatCOP(summary?.operationalTotal ?? 0)}
          unit="COP"
          color={t.infoText}
        />
      </div>

      {/* Filtros */}
      <div className={`rounded-xl border p-4 ${t.border} ${t.cardBg}`}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className={labelClass}>Mes</label>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className={`mt-1 ${selectClass}`}
            >
              {MONTH_OPTIONS.map((name, index) => (
                <option key={name} value={index + 1}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Año</label>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className={`mt-1 ${selectClass}`}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Evento</label>
            <select
              value={filterEventId}
              onChange={(e) => setFilterEventId(e.target.value)}
              className={`mt-1 ${selectClass}`}
            >
              <option value="">Todos los eventos</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass}>Categoría</label>
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value as '' | ExpenseCategory)}
              className={`mt-1 ${selectClass}`}
            >
              <option value="">Todas las categorías</option>
              {EXPENSE_CATEGORY_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tabla */}
      <div className={`overflow-hidden rounded-xl border ${t.border} ${t.cardBg}`}>
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap">
            <thead>
              <tr className={`border-b ${t.border} ${t.tableHeadBg}`}>
                {['Fecha', 'Descripción', 'Categoría', 'Evento', 'Método', 'Monto (COP)', ''].map(
                  (h) => (
                    <th
                      key={h}
                      className={`px-4 py-3 text-left text-xs font-medium uppercase tracking-wider ${t.tableHeadText}`}
                    >
                      {h}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody className={`divide-y ${t.divider}`}>
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center">
                    <div className="mx-auto h-6 w-6 animate-spin rounded-full border-b-2 border-emerald-500" />
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className={`px-4 py-10 text-center text-sm ${t.textMuted}`}>
                    No hay gastos registrados en este período.
                  </td>
                </tr>
              ) : (
                expenses.map((expense) => (
                  <tr key={expense.id} className={`transition-colors ${t.rowHover}`}>
                    <td className={`px-4 py-3 text-sm ${t.textSecondary}`}>
                      {new Date(expense.date).toLocaleDateString('es-CO', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <p className={`text-sm font-medium ${t.textPrimary}`}>{expense.description}</p>
                      {expense.notes && (
                        <p className={`mt-0.5 max-w-xs truncate text-xs ${t.textMuted}`}>
                          {expense.notes}
                        </p>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-sm ${t.textSecondary}`}>
                      {EXPENSE_CATEGORY_LABELS[expense.category]}
                    </td>
                    <td className={`px-4 py-3 text-sm ${t.textSecondary}`}>
                      {expense.eventName ?? (
                        <span className={`text-xs italic ${t.textFaint}`}>Operativo</span>
                      )}
                    </td>
                    <td className={`px-4 py-3 text-sm ${t.textSecondary}`}>
                      {expense.method || '—'}
                    </td>
                    <td className={`px-4 py-3 text-right text-sm font-semibold ${t.dangerText}`}>
                      {formatCOP(expense.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openEdit(expense)}
                          title="Editar gasto"
                          className={`rounded p-1.5 transition-colors ${t.iconBtn}`}
                        >
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                        </button>
                        <button
                          onClick={() => requestDelete(expense)}
                          title="Eliminar gasto"
                          className={`rounded p-1.5 transition-colors ${t.iconBtn} ${t.iconBtnDanger}`}
                        >
                          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de registro / edición */}
      {modalOpen && (
        <>
          <div className={`fixed inset-0 z-[70] ${t.overlay}`} onClick={closeModal} />
          <div className="fixed inset-0 z-[75] flex items-center justify-center p-4">
            <div
              className={`w-full max-w-2xl overflow-hidden rounded-xl border shadow-2xl ${t.border} ${t.drawerBg}`}
            >
              <div className={`flex items-center justify-between border-b px-6 py-4 ${t.border}`}>
                <h3 className={`text-base font-semibold ${t.textPrimary}`}>
                  {form.id ? 'Editar gasto' : 'Registrar gasto'}
                </h3>
                <button
                  onClick={closeModal}
                  className={`rounded p-1.5 transition-colors ${t.iconBtn}`}
                  title="Cerrar"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="grid gap-4 px-6 py-5 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className={labelClass}>Descripción *</label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    placeholder="Ej: Impresión de 40 fotos 10x15"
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
                      value={form.amount}
                      onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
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
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value as ExpenseCategory }))
                    }
                    className={`mt-1 ${selectClass}`}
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
                    value={form.date}
                    onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                    className={`mt-1 ${inputClass}`}
                  />
                </div>

                <div>
                  <label className={labelClass}>Evento (opcional)</label>
                  <select
                    value={form.eventId}
                    onChange={(e) => setForm((f) => ({ ...f, eventId: e.target.value }))}
                    className={`mt-1 ${selectClass}`}
                  >
                    <option value="">Gasto operativo (sin evento)</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>Método de pago</label>
                  <input
                    type="text"
                    value={form.method}
                    onChange={(e) => setForm((f) => ({ ...f, method: e.target.value }))}
                    placeholder="Efectivo, Nequi, transferencia..."
                    className={`mt-1 ${inputClass}`}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>Notas</label>
                  <textarea
                    rows={2}
                    value={form.notes}
                    onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                    placeholder="Detalle adicional (opcional)"
                    className={`mt-1 ${inputClass}`}
                  />
                </div>
              </div>

              <div className={`flex justify-end gap-3 border-t px-6 py-4 ${t.border}`}>
                <button
                  onClick={closeModal}
                  className={`rounded-lg border px-4 py-2 text-sm font-medium transition-colors ${t.btnGhost}`}
                >
                  Cancelar
                </button>
                <button
                  onClick={requestSave}
                  disabled={createExpense.isPending || updateExpense.isPending}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500 disabled:opacity-50"
                >
                  {createExpense.isPending || updateExpense.isPending ? 'Guardando...' : 'Guardar gasto'}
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
    </div>
  )
}

function KpiCard({
  label,
  value,
  unit,
  color,
}: {
  label: string
  value: string
  unit: string
  color: string
}) {
  const t = useThemeTokens()
  return (
    <div className={`rounded-xl border p-4 ${t.border} ${t.cardBg}`}>
      <p className={`text-xs font-medium uppercase tracking-wider ${t.textMuted}`}>{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color}`}>
        {value}
        <span className={`ml-2 text-xs font-semibold ${t.textMuted}`}>{unit}</span>
      </p>
    </div>
  )
}
