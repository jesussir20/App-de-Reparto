import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { ars, shortDate, timeOf } from '../lib/format'
import { useAuth } from '../lib/auth-context'
import type { Customer, Sale } from '../lib/types'
import Modal from '../components/Modal'
import { EditIcon, PlusIcon, TrashIcon } from '../components/icons'

const EMPTY = { name: '', phone: '', address: '' }

interface Detail {
  customer: Customer
  sales: Sale[]
}

export default function Clientes() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [modal, setModal] = useState<'create' | 'edit' | 'pay' | 'detail' | null>(null)
  const [current, setCurrent] = useState<Customer | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [payAmount, setPayAmount] = useState('')
  const [detail, setDetail] = useState<Detail | null>(null)
  const [saving, setSaving] = useState(false)

  async function load() {
    try {
      setCustomers(await api<Customer[]>('GET', '/customers'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    api<Customer[]>('GET', '/customers')
      .then((c) => {
        if (!cancelled) setCustomers(c)
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  function openCreate() {
    setForm(EMPTY)
    setModal('create')
  }

  function openEdit(c: Customer) {
    setCurrent(c)
    setForm({ name: c.name, phone: c.phone, address: c.address })
    setModal('edit')
  }

  function openPay(c: Customer) {
    setCurrent(c)
    setPayAmount('')
    setModal('pay')
  }

  async function openDetail(c: Customer) {
    setCurrent(c)
    setDetail(null)
    setModal('detail')
    try {
      const res = await api<Detail>('GET', `/customers/${c._id}`)
      setDetail(res)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
      setModal(null)
    }
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const body = {
        name: form.name.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
      }
      if (modal === 'create') {
        await api('POST', '/customers', body)
      } else if (modal === 'edit' && current) {
        await api('PUT', `/customers/${current._id}`, body)
      }
      setModal(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  async function savePay(e: FormEvent) {
    e.preventDefault()
    const amount = Number(payAmount)
    if (!amount || amount <= 0) return
    setSaving(true)
    setError('')
    try {
      await api('POST', `/customers/${current!._id}/pay`, { amount })
      setModal(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar cobranza')
    } finally {
      setSaving(false)
    }
  }

  async function remove(c: Customer) {
    if (!confirm(`¿Eliminar cliente "${c.name}"? Solo lo puede hacer el administrador.`)) return
    try {
      await api('DELETE', `/customers/${c._id}`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.address.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.includes(search),
  )

  if (loading) return <div className="spinner">Cargando clientes…</div>

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Clientes</div>
          <div className="page-sub">Ruta, cuenta corriente y cobranzas</div>
        </div>
        <button className="btn" onClick={openCreate}>
          <PlusIcon width="16" height="16" />
          Nuevo cliente
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <div className="field" style={{ maxWidth: 320 }}>
          <label>Buscar</label>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nombre, dirección o teléfono"
          />
        </div>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Contacto</th>
                <th className="num">Saldo cta. cte.</th>
                <th style={{ width: 210 }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c._id}>
                  <td>
                    <a
                      href="#"
                      onClick={(e) => {
                        e.preventDefault()
                        openDetail(c)
                      }}
                      style={{ fontWeight: 600 }}
                    >
                      {c.name}
                    </a>
                    <div className="muted small">{c.address || '—'}</div>
                  </td>
                  <td className="small">{c.phone || '—'}</td>
                  <td className="num">
                    {c.saldoCtaCte > 0 ? (
                      <span className="badge deuda">{ars(c.saldoCtaCte)}</span>
                    ) : (
                      <span className="badge ok">al día</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {c.saldoCtaCte > 0 && (
                        <button className="btn small success" onClick={() => openPay(c)}>
                          Cobrar
                        </button>
                      )}
                      <button className="btn small secondary" onClick={() => openEdit(c)}>
                        <EditIcon width="13" height="13" />
                      </button>
                      {isAdmin && (
                        <button className="btn small danger" onClick={() => remove(c)}>
                          <TrashIcon width="13" height="13" />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={4}>
                    <div className="empty">No se encontraron clientes</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(modal === 'create' || modal === 'edit') && (
        <Modal title={modal === 'create' ? 'Nuevo cliente' : 'Editar cliente'} onClose={() => setModal(null)}>
          <form onSubmit={save}>
            <div className="field">
              <label>Nombre / Razón social</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                autoFocus
                required
              />
            </div>
            <div className="field">
              <label>Teléfono</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="field">
              <label>Dirección</label>
              <input
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
            <button className="btn block" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
        </Modal>
      )}

      {modal === 'pay' && current && (
        <Modal title={`Cobrar a ${current.name}`} onClose={() => setModal(null)}>
          <div className="alert info">
            Saldo actual en cuenta corriente: <strong>{ars(current.saldoCtaCte)}</strong>
          </div>
          <form onSubmit={savePay}>
            <div className="field">
              <label>Monto a cobrar ($)</label>
              <input
                type="number"
                min="1"
                max={current.saldoCtaCte}
                step="1"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                autoFocus
                required
              />
            </div>
            <button className="btn success block" disabled={saving}>
              {saving ? 'Registrando…' : 'Registrar cobranza'}
            </button>
          </form>
        </Modal>
      )}

      {modal === 'detail' && current && (
        <Modal title={current.name} onClose={() => setModal(null)}>
          <div className="row mb">
            <div className="stat">
              <div className="label">Saldo</div>
              <div
                className="value"
                style={{ color: current.saldoCtaCte > 0 ? 'var(--danger)' : 'var(--success)' }}
              >
                {ars(current.saldoCtaCte)}
              </div>
            </div>
            <div className="stat">
              <div className="label">Teléfono</div>
              <div className="value" style={{ fontSize: '1rem' }}>
                {current.phone || '—'}
              </div>
              <div className="sub">{current.address || 'Sin dirección'}</div>
            </div>
          </div>
          <h2 className="mb">Últimos movimientos</h2>
          {!detail ? (
            <div className="spinner">Cargando…</div>
          ) : detail.sales.length === 0 ? (
            <div className="empty">Sin ventas registradas</div>
          ) : (
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Detalle</th>
                    <th>Pago</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detail.sales.map((s) => (
                    <tr key={s._id}>
                      <td className="small">
                        {shortDate(
                          typeof s.route === 'object' && s.route && 'date' in s.route
                            ? (s.route as { date: string }).date
                            : new Date(s.createdAt).toISOString().slice(0, 10),
                        )}{' '}
                        {timeOf(s.createdAt)}
                      </td>
                      <td className="small">
                        {s.items
                          .map((i) => {
                            const name =
                              typeof i.product === 'object' ? i.product.name : 'Producto'
                            return `${i.qty}× ${name}`
                          })
                          .join(', ')}
                      </td>
                      <td>
                        <span className={`badge ${s.payment}`}>{s.payment}</span>
                      </td>
                      <td className="num">{ars(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Modal>
      )}
    </div>
  )
}
