import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { ars } from '../lib/format'
import { useAuth } from '../lib/auth-context'
import type { Product } from '../lib/types'
import Modal from '../components/Modal'
import { EditIcon, PlusIcon, TrashIcon } from '../components/icons'

const EMPTY = { name: '', presentation: '', unitPrice: '', stockAlmacen: '' }

export default function Productos() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState<'create' | 'edit' | 'stock' | null>(null)
  const [current, setCurrent] = useState<Product | null>(null)
  const [form, setForm] = useState(EMPTY)
  const [stockDelta, setStockDelta] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    try {
      setProducts(await api<Product[]>('GET', '/products'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    api<Product[]>('GET', '/products')
      .then((p) => {
        if (!cancelled) setProducts(p)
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

  function openEdit(p: Product) {
    setCurrent(p)
    setForm({
      name: p.name,
      presentation: p.presentation,
      unitPrice: String(p.unitPrice),
      stockAlmacen: String(p.stockAlmacen),
    })
    setModal('edit')
  }

  function openStock(p: Product) {
    setCurrent(p)
    setStockDelta('')
    setModal('stock')
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const body = {
        name: form.name.trim(),
        presentation: form.presentation.trim(),
        unitPrice: Number(form.unitPrice),
        stockAlmacen: Number(form.stockAlmacen) || 0,
      }
      if (modal === 'create') {
        await api('POST', '/products', body)
      } else if (modal === 'edit' && current) {
        await api('PUT', `/products/${current._id}`, body)
      }
      setModal(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar')
    } finally {
      setSaving(false)
    }
  }

  async function saveStock(e: FormEvent) {
    e.preventDefault()
    const delta = Number(stockDelta)
    if (!delta) return
    setSaving(true)
    setError('')
    try {
      await api('PATCH', `/products/${current!._id}/stock`, { delta })
      setModal(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al actualizar stock')
    } finally {
      setSaving(false)
    }
  }

  async function remove(p: Product) {
    if (!confirm(`¿Eliminar "${p.name}" del catálogo?`)) return
    try {
      await api('DELETE', `/products/${p._id}`)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al eliminar')
    }
  }

  if (loading) return <div className="spinner">Cargando productos…</div>

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Stock y productos</div>
          <div className="page-sub">
            {isAdmin
              ? 'Catálogo, precios e ingreso de producción al almacén'
              : 'Disponibilidad en almacén (solo lectura)'}
          </div>
        </div>
        {isAdmin && (
          <button className="btn" onClick={openCreate}>
            <PlusIcon width="16" height="16" />
            Nuevo producto
          </button>
        )}
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Producto</th>
                <th>Presentación</th>
                <th className="num">Precio</th>
                <th className="num">Stock almacén</th>
                {isAdmin && <th style={{ width: 170 }}>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p._id}>
                  <td>
                    <strong>{p.name}</strong>
                  </td>
                  <td className="muted small">{p.presentation}</td>
                  <td className="num">{ars(p.unitPrice)}</td>
                  <td className="num">
                    <strong style={{ color: p.stockAlmacen === 0 ? 'var(--danger)' : undefined }}>
                      {p.stockAlmacen}
                    </strong>
                  </td>
                  {isAdmin && (
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button className="btn small secondary" onClick={() => openStock(p)}>
                          + Stock
                        </button>
                        <button className="btn small secondary" onClick={() => openEdit(p)}>
                          <EditIcon width="13" height="13" />
                        </button>
                        <button className="btn small danger" onClick={() => remove(p)}>
                          <TrashIcon width="13" height="13" />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={5}>
                    <div className="empty">Sin productos cargados</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(modal === 'create' || modal === 'edit') && (
        <Modal title={modal === 'create' ? 'Nuevo producto' : 'Editar producto'} onClose={() => setModal(null)}>
          <form onSubmit={save}>
            <div className="field">
              <label>Nombre</label>
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="field">
              <label>Presentación</label>
              <input
                value={form.presentation}
                onChange={(e) => setForm({ ...form, presentation: e.target.value })}
                placeholder="Envase retornable 12 litros"
                required
              />
            </div>
            <div className="row">
              <div className="field">
                <label>Precio unitario ($)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.unitPrice}
                  onChange={(e) => setForm({ ...form, unitPrice: e.target.value })}
                  required
                />
              </div>
              <div className="field">
                <label>Stock inicial en almacén</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.stockAlmacen}
                  onChange={(e) => setForm({ ...form, stockAlmacen: e.target.value })}
                  required
                />
              </div>
            </div>
            <button className="btn block" disabled={saving}>
              {saving ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
        </Modal>
      )}

      {modal === 'stock' && current && (
        <Modal title={`Ingresar stock — ${current.name}`} onClose={() => setModal(null)}>
          <div className="alert info">
            Stock actual en almacén: <strong>{current.stockAlmacen}</strong> unidades
          </div>
          <form onSubmit={saveStock}>
            <div className="field">
              <label>Cantidad a sumar (usa negativo para egreso)</label>
              <input
                type="number"
                step="1"
                value={stockDelta}
                onChange={(e) => setStockDelta(e.target.value)}
                placeholder="Ej: 50"
                autoFocus
                required
              />
              <span className="hint">Ejemplo: ingreso de producción = +50</span>
            </div>
            <button className="btn block" disabled={saving || !Number(stockDelta)}>
              {saving ? 'Aplicando…' : 'Aplicar'}
            </button>
          </form>
        </Modal>
      )}
    </div>
  )
}
