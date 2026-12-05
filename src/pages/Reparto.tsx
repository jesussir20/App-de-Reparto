import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../lib/api'
import { ars, isWorkDay, longDate, timeOf, todayISO } from '../lib/format'
import type { CloseResponse, Payment, Product, Route, Sale } from '../lib/types'
import ReporteCierre from '../components/ReporteCierre'

interface Detail {
  route: Route
  sales: Sale[]
}

function prodName(p: unknown): string {
  return typeof p === 'object' && p && 'name' in p
    ? String((p as { name: string }).name)
    : 'Producto'
}

function prodObj(p: unknown): Product | null {
  return typeof p === 'object' && p && '_id' in p ? (p as Product) : null
}

export default function Reparto() {
  const [activeId, setActiveId] = useState<string | null | undefined>(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    api<Route | null>('GET', '/routes/active')
      .then((r) => setActiveId(r?._id ?? null))
      .catch((e) => setError(e.message))
  }, [])

  if (activeId === undefined) return <div className="spinner">Cargando jornada…</div>

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Jornada de reparto</div>
          <div className="page-sub">Carga, ventas en ruta y cierre (martes a sábado)</div>
        </div>
      </div>
      {error && <div className="alert error">{error}</div>}
      {activeId === null ? (
        <NuevaJornada onCreated={setActiveId} onError={setError} />
      ) : (
        <Jornada
          key={activeId}
          routeId={activeId}
          onFinished={() => setActiveId(null)}
          onError={setError}
        />
      )}
    </div>
  )
}

function NuevaJornada({
  onCreated,
  onError,
}: {
  onCreated: (id: string) => void
  onError: (m: string) => void
}) {
  const [date, setDate] = useState(todayISO())
  const [saving, setSaving] = useState(false)

  async function create(e: FormEvent) {
    e.preventDefault()
    if (!isWorkDay(date)) {
      onError('El reparto es solo de martes a sábado')
      return
    }
    setSaving(true)
    try {
      const r = await api<Route>('POST', '/routes', { date })
      onCreated(r._id)
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Error al crear la jornada')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card" style={{ maxWidth: 480 }}>
      <h2>Nueva jornada</h2>
      <form onSubmit={create}>
        <div className="field">
          <label>Día del reparto</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          <span className="hint">Solo martes, miércoles, jueves, viernes y sábado</span>
        </div>
        <button className="btn block" disabled={saving}>
          {saving ? 'Creando…' : 'Crear jornada y cargar camión'}
        </button>
      </form>
    </div>
  )
}

function Jornada({
  routeId,
  onFinished,
  onError,
}: {
  routeId: string
  onFinished: () => void
  onError: (m: string) => void
}) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [closed, setClosed] = useState<CloseResponse | null>(null)
  const [loading, setLoading] = useState(true)

  async function refresh() {
    try {
      setDetail(await api<Detail>('GET', `/routes/${routeId}`))
    } catch (e) {
      onError(e instanceof Error ? e.message : 'Error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let cancelled = false
    api<Detail>('GET', `/routes/${routeId}`)
      .then((d) => {
        if (!cancelled) setDetail(d)
      })
      .catch((e) => {
        if (!cancelled) onError(e instanceof Error ? e.message : 'Error')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeId])

  if (closed) {
    return (
      <div>
        <ReporteCierre route={closed.route} soldDiff={closed.soldDiff} />
        <div className="mt">
          <button className="btn" onClick={onFinished}>
            Iniciar nueva jornada
          </button>
        </div>
      </div>
    )
  }

  if (loading || !detail) return <div className="spinner">Cargando…</div>

  const route = detail.route
  if (route.status === 'carga') {
    return <EtapaCarga route={route} onRefresh={refresh} onError={onError} />
  }
  if (route.status === 'en_ruta') {
    return (
      <EtapaRuta
        route={route}
        sales={detail.sales}
        onRefresh={refresh}
        onClosed={setClosed}
        onError={onError}
      />
    )
  }
  return (
    <div>
      <ReporteCierre route={route} />
      <div className="mt">
        <button className="btn" onClick={onFinished}>
          Iniciar nueva jornada
        </button>
      </div>
    </div>
  )
}

function EtapaCarga({
  route,
  onRefresh,
  onError,
}: {
  route: Route
  onRefresh: () => Promise<void>
  onError: (m: string) => void
}) {
  const [qtys, setQtys] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const item of route.load) {
      initial[String(prodObj(item.product)?._id ?? item.product)] = String(item.qty)
    }
    return initial
  })
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [products, setProducts] = useState<Product[]>([])

  useEffect(() => {
    let cancelled = false
    api<Product[]>('GET', '/products')
      .then((p) => {
        if (!cancelled) setProducts(p)
      })
      .catch((e) => {
        if (!cancelled) onError(e instanceof Error ? e.message : 'Error')
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function items() {
    return Object.entries(qtys)
      .filter(([, v]) => Number(v) > 0)
      .map(([product, qty]) => ({ product, qty: Number(qty) }))
  }

  async function save(): Promise<boolean> {
    setSaving(true)
    setMsg('')
    try {
      await api('PUT', `/routes/${route._id}/load`, { items: items() })
      await onRefresh()
      return true
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Error al guardar'
      setMsg(m)
      onError(m)
      return false
    } finally {
      setSaving(false)
    }
  }

  async function start() {
    if (items().length === 0) {
      setMsg('Cargá al menos un producto antes de iniciar el reparto')
      return
    }
    if (!confirm('¿Iniciar reparto? El stock se descontará del almacén.')) return
    const saved = await save()
    if (!saved) return
    setSaving(true)
    try {
      await api('POST', `/routes/${route._id}/start`)
      await onRefresh()
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Error al iniciar'
      setMsg(m)
      onError(m)
    } finally {
      setSaving(false)
    }
  }

  const allProducts = products

  return (
    <div className="card">
      <div className="flex-between mb">
        <div>
          <h2>Etapa 1 — Carga del camión</h2>
          <div className="muted small">{longDate(route.date)} · {route.day}</div>
        </div>
        <span className="badge carga">En carga</span>
      </div>

      {msg && <div className="alert error">{msg}</div>}

      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Stock almacén</th>
              <th className="num">A cargar</th>
            </tr>
          </thead>
          <tbody>
            {allProducts.length === 0 && (
              <tr>
                <td colSpan={3}>
                  <div className="empty">Cargando productos…</div>
                </td>
              </tr>
            )}
            {allProducts.map((p) => (
              <tr key={p._id}>
                <td>
                  <strong>{p.name}</strong>
                  <div className="muted small">{p.presentation}</div>
                </td>
                <td className="num">{p.stockAlmacen}</td>
                <td className="num">
                  <input
                    className="qty-input"
                    type="number"
                    min={0}
                    max={p.stockAlmacen}
                    value={qtys[p._id] ?? ''}
                    onChange={(e) => setQtys({ ...qtys, [p._id]: e.target.value })}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="row mt">
        <button className="btn secondary" onClick={save} disabled={saving}>
          {saving ? 'Guardando…' : 'Guardar carga'}
        </button>
        <button className="btn success" onClick={start} disabled={saving}>
          Iniciar reparto
        </button>
      </div>
      <div className="muted small mt">
        Al iniciar, las cantidades se descuentan automáticamente del stock del almacén.
      </div>
    </div>
  )
}

function EtapaRuta({
  route,
  sales,
  onRefresh,
  onClosed,
  onError,
}: {
  route: Route
  sales: Sale[]
  onRefresh: () => Promise<void>
  onClosed: (r: CloseResponse) => void
  onError: (m: string) => void
}) {
  const [tab, setTab] = useState<'ventas' | 'camion' | 'cerrar'>('ventas')

  return (
    <div>
      <div className="flex-between mb">
        <div>
          <h2>Etapa 2 — Reparto en ruta</h2>
          <div className="muted small">{longDate(route.date)} · {route.day}</div>
        </div>
        <span className="badge en_ruta">En ruta</span>
      </div>

      <div className="tabs">
        <button className={tab === 'ventas' ? 'active' : ''} onClick={() => setTab('ventas')}>
          Ventas ({sales.length})
        </button>
        <button className={tab === 'camion' ? 'active' : ''} onClick={() => setTab('camion')}>
          Camión
        </button>
        <button className={tab === 'cerrar' ? 'active' : ''} onClick={() => setTab('cerrar')}>
          Finalizar
        </button>
      </div>

      {tab === 'ventas' && (
        <EtapaVentas route={route} sales={sales} onRefresh={onRefresh} onError={onError} />
      )}
      {tab === 'camion' && <CamionView route={route} />}
      {tab === 'cerrar' && (
        <EtapaCierre route={route} onClosed={onClosed} onError={onError} />
      )}
    </div>
  )
}

function CamionView({ route }: { route: Route }) {
  return (
    <div className="card">
      <h2>Inventario activo del camión</h2>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Cargado</th>
              <th className="num">Vendido</th>
              <th className="num">Disponible</th>
              <th className="num">Vacíos tomados</th>
            </tr>
          </thead>
          <tbody>
            {route.truck.map((t) => (
              <tr key={String(t.product)}>
                <td>{prodName(t.product)}</td>
                <td className="num">{t.loaded}</td>
                <td className="num">{t.sold}</td>
                <td className="num">
                  <strong
                    style={{ color: t.loaded - t.sold === 0 ? 'var(--danger)' : undefined }}
                  >
                    {t.loaded - t.sold}
                  </strong>
                </td>
                <td className="num">{t.emptiesTaken}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function EtapaVentas({
  route,
  sales,
  onRefresh,
  onError,
}: {
  route: Route
  sales: Sale[]
  onRefresh: () => Promise<void>
  onError: (m: string) => void
}) {
  const [qtys, setQtys] = useState<Record<string, string>>({})
  const [empties, setEmpties] = useState<Record<string, string>>({})
  const [customerId, setCustomerId] = useState('')
  const [payment, setPayment] = useState<Payment>('efectivo')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')
  const [showNewCustomer, setShowNewCustomer] = useState(false)
  const [nc, setNc] = useState({ name: '', phone: '', address: '' })
  const [customers, setCustomers] = useState<{ _id: string; name: string }[]>([])

  useEffect(() => {
    api<{ _id: string; name: string }[]>('GET', '/customers')
      .then(setCustomers)
      .catch((e) => onError(e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const truckProducts = route.truck
    .map((t) => ({ item: t, product: prodObj(t.product) }))
    .filter((x): x is { item: Route['truck'][number]; product: Product } => !!x.product)

  const total = truckProducts.reduce((sum, { product }) => {
    const q = Number(qtys[product._id] ?? 0) || 0
    return sum + q * product.unitPrice
  }, 0)

  async function createCustomer() {
    if (!nc.name.trim()) {
      setMsg('Ingresá el nombre del cliente nuevo')
      return null
    }
    const c = await api<{ _id: string; name: string }>('POST', '/customers', {
      name: nc.name.trim(),
      phone: nc.phone.trim(),
      address: nc.address.trim(),
    })
    setCustomers((prev) => [...prev, { _id: c._id, name: c.name }])
    setNc({ name: '', phone: '', address: '' })
    setShowNewCustomer(false)
    return c._id
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setMsg('')
    let cid = customerId
    if (showNewCustomer) {
      try {
        const created = await createCustomer()
        if (!created) return
        cid = created
      } catch (err) {
        setMsg(err instanceof Error ? err.message : 'Error al crear cliente')
        return
      }
    }
    if (!cid) {
      setMsg('Seleccioná o creá un cliente')
      return
    }
    const items = truckProducts
      .map(({ product }) => ({ product: product._id, qty: Number(qtys[product._id] ?? 0) || 0 }))
      .filter((i) => i.qty > 0)
    if (items.length === 0) {
      setMsg('Cargá al menos un producto entregado')
      return
    }
    const emptyList = truckProducts
      .map(({ product }) => ({
        product: product._id,
        qty: Number(empties[product._id] ?? 0) || 0,
      }))
      .filter((i) => i.qty > 0)

    setSaving(true)
    try {
      await api('POST', `/routes/${route._id}/sales`, {
        customerId: cid,
        items,
        empties: emptyList,
        payment,
      })
      setQtys({})
      setEmpties({})
      setCustomerId('')
      setShowNewCustomer(false)
      await onRefresh()
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Error al registrar la venta')
    } finally {
      setSaving(false)
    }
  }

  async function removeSale(sale: Sale) {
    if (!confirm('¿Anular esta venta? Se devolverá el stock al camión.')) return
    try {
      await api('DELETE', `/routes/${route._id}/sales/${sale._id}`)
      await onRefresh()
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Error al anular')
    }
  }

  return (
    <div className="row" style={{ alignItems: 'flex-start' }}>
      <div className="card" style={{ flex: '1 1 340px' }}>
        <h2>Registrar venta</h2>
        {msg && <div className="alert error">{msg}</div>}
        <form onSubmit={submit}>
          <div className="field">
            <label>Cliente</label>
            <select
              value={showNewCustomer ? '' : customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              disabled={showNewCustomer}
              required={!showNewCustomer}
            >
              <option value="">— Seleccionar cliente —</option>
              {customers.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="btn small secondary mt"
              onClick={() => setShowNewCustomer(!showNewCustomer)}
              style={{ marginTop: 6, alignSelf: 'flex-start' }}
            >
              {showNewCustomer ? 'Usar cliente existente' : 'Cliente nuevo (venta al paso)'}
            </button>
          </div>

          {showNewCustomer && (
            <div className="mb" style={{ background: 'var(--bg)', padding: 12, borderRadius: 8 }}>
              <div className="field">
                <label>Nombre</label>
                <input
                  value={nc.name}
                  onChange={(e) => setNc({ ...nc, name: e.target.value })}
                  required
                />
              </div>
              <div className="row">
                <div className="field">
                  <label>Teléfono</label>
                  <input
                    value={nc.phone}
                    onChange={(e) => setNc({ ...nc, phone: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label>Dirección</label>
                  <input
                    value={nc.address}
                    onChange={(e) => setNc({ ...nc, address: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          <label style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--muted)' }}>
            Llenos entregados
          </label>
          <div className="table-wrap">
            <table className="data">
              <tbody>
                {truckProducts.map(({ item, product }) => {
                  const available = item.loaded - item.sold
                  return (
                    <tr key={product._id}>
                      <td>
                        {product.name}
                        <div className="muted small">disp. {available} · {ars(product.unitPrice)}</div>
                      </td>
                      <td className="num">
                        <div className="stepper" style={{ justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            onClick={() =>
                              setQtys({
                                ...qtys,
                                [product._id]: String(
                                  Math.max(0, (Number(qtys[product._id] ?? 0) || 0) - 1),
                                ),
                              })
                            }
                          >
                            −
                          </button>
                          <input
                            type="number"
                            min={0}
                            max={available}
                            value={qtys[product._id] ?? ''}
                            onChange={(e) => setQtys({ ...qtys, [product._id]: e.target.value })}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const cur = Number(qtys[product._id] ?? 0) || 0
                              if (cur >= available) return
                              setQtys({ ...qtys, [product._id]: String(cur + 1) })
                            }}
                          >
                            +
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <label
            className="mt"
            style={{ fontSize: '.8rem', fontWeight: 600, color: 'var(--muted)' }}
          >
            Envases vacíos retirados
          </label>
          <div className="table-wrap">
            <table className="data">
              <tbody>
                {truckProducts.map(({ product }) => (
                  <tr key={product._id}>
                    <td className="small">{product.name}</td>
                    <td className="num">
                      <input
                        className="qty-input"
                        type="number"
                        min={0}
                        value={empties[product._id] ?? ''}
                        onChange={(e) => setEmpties({ ...empties, [product._id]: e.target.value })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="field mt">
            <label>Forma de pago</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {(['efectivo', 'transferencia', 'fiado'] as Payment[]).map((p) => (
                <label
                  key={p}
                  style={{
                    flex: 1,
                    border: `1px solid ${payment === p ? 'var(--primary)' : 'var(--border)'}`,
                    background: payment === p ? 'var(--primary-light)' : '#fff',
                    borderRadius: 8,
                    padding: '8px 6px',
                    textAlign: 'center',
                    fontWeight: 600,
                    fontSize: '.85rem',
                    textTransform: 'capitalize',
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="radio"
                    name="payment"
                    checked={payment === p}
                    onChange={() => setPayment(p)}
                    style={{ display: 'none' }}
                  />
                  {p}
                </label>
              ))}
            </div>
            {payment === 'fiado' && (
              <span className="hint">El importe quedará como saldo deuda del cliente</span>
            )}
          </div>

          <div className="total-box">
            <span>Total de la operación</span>
            <span className="amount">{ars(total)}</span>
          </div>

          <button className="btn block" disabled={saving}>
            {saving ? 'Registrando…' : 'Registrar venta'}
          </button>
        </form>
      </div>

      <div className="card" style={{ flex: '1 1 300px' }}>
        <h2>Ventas del día</h2>
        {sales.length === 0 ? (
          <div className="empty">Sin ventas registradas todavía</div>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Hora</th>
                  <th>Cliente</th>
                  <th>Pago</th>
                  <th className="num">Total</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sales.map((s) => (
                  <tr key={s._id}>
                    <td className="small">{timeOf(s.createdAt)}</td>
                    <td className="small">
                      {typeof s.customer === 'object' ? s.customer.name : 'Cliente'}
                      <div className="muted" style={{ fontSize: '.72rem' }}>
                        {s.items
                          .map((i) => `${i.qty}× ${prodName(i.product)}`)
                          .join(', ')}
                      </div>
                    </td>
                    <td>
                      <span className={`badge ${s.payment}`}>{s.payment}</span>
                    </td>
                    <td className="num">{ars(s.total)}</td>
                    <td>
                      <button
                        className="btn small danger"
                        onClick={() => removeSale(s)}
                        title="Anular venta"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="muted small mt">
          Total recaudado:{' '}
          <strong>
            {ars(
              sales
                .filter((s) => s.payment !== 'fiado')
                .reduce((sum, s) => sum + s.total, 0),
            )}
          </strong>{' '}
          en mano ·{' '}
          <strong>{ars(sales.filter((s) => s.payment === 'fiado').reduce((s, x) => s + x.total, 0))}</strong>{' '}
          fiado
        </div>
      </div>
    </div>
  )
}

function EtapaCierre({
  route,
  onClosed,
  onError,
}: {
  route: Route
  onClosed: (r: CloseResponse) => void
  onError: (m: string) => void
}) {
  const [returns, setReturns] = useState<Record<string, { full: string; empty: string }>>({})
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  const truckProducts = route.truck
    .map((t) => ({ item: t, product: prodObj(t.product) }))
    .filter((x): x is { item: Route['truck'][number]; product: Product } => !!x.product)

  async function close() {
    const payload = truckProducts.map(({ product }) => {
      const r = returns[product._id] ?? { full: '', empty: '' }
      return {
        product: product._id,
        fullReturned: Number(r.full) || 0,
        emptyReturned: Number(r.empty) || 0,
      }
    })
    if (
      !confirm(
        '¿Finalizar el reparto? Se calculará la rendición y se reintegrará la mercadería al almacén.',
      )
    )
      return
    setSaving(true)
    setMsg('')
    try {
      const res = await api<CloseResponse>('POST', `/routes/${route._id}/close`, {
        returns: payload,
      })
      onClosed(res)
    } catch (e) {
      const m = e instanceof Error ? e.message : 'Error al cerrar'
      setMsg(m)
      onError(m)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="card">
      <h2>Etapa 3 — Retorno y cierre</h2>
      <p className="muted small mb">
        Ingresá el conteo físico de lo que volvió en el camión. El sistema calculará los vendidos
        (cargado − llenos devueltos) y reintegrará los llenos al almacén.
      </p>
      {msg && <div className="alert error">{msg}</div>}
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Cargado</th>
              <th className="num">Vendido</th>
              <th className="num">Llenos devueltos</th>
              <th className="num">Vacíos devueltos</th>
            </tr>
          </thead>
          <tbody>
            {truckProducts.map(({ item, product }) => {
              const r = returns[product._id] ?? { full: '', empty: '' }
              return (
                <tr key={product._id}>
                  <td>{product.name}</td>
                  <td className="num">{item.loaded}</td>
                  <td className="num">{item.sold}</td>
                  <td className="num">
                    <input
                      className="qty-input"
                      type="number"
                      min={0}
                      max={item.loaded - item.sold}
                      value={r.full}
                      onChange={(e) =>
                        setReturns({ ...returns, [product._id]: { ...r, full: e.target.value } })
                      }
                    />
                  </td>
                  <td className="num">
                    <input
                      className="qty-input"
                      type="number"
                      min={0}
                      value={r.empty}
                      onChange={(e) =>
                        setReturns({ ...returns, [product._id]: { ...r, empty: e.target.value } })
                      }
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="mt">
        <button className="btn success" onClick={close} disabled={saving}>
          {saving ? 'Calculando…' : 'Finalizar reparto y rendir caja'}
        </button>
      </div>
    </div>
  )
}
