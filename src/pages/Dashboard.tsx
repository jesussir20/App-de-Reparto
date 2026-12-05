import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../lib/api'
import { ars, longDate } from '../lib/format'
import type { Customer, Product, Route } from '../lib/types'

export default function Dashboard() {
  const [active, setActive] = useState<Route | null | undefined>(undefined)
  const [products, setProducts] = useState<Product[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [lastClosed, setLastClosed] = useState<Route | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api<Route | null>('GET', '/routes/active'),
      api<Product[]>('GET', '/products'),
      api<Customer[]>('GET', '/customers'),
      api<Route[]>('GET', '/routes?status=cerrada'),
    ])
      .then(([a, p, c, r]) => {
        setActive(a)
        setProducts(p)
        setCustomers(c)
        setLastClosed(r[0] ?? null)
      })
      .catch((e) => setError(e.message))
  }, [])

  if (active === undefined) return <div className="spinner">Cargando…</div>

  const totalStock = products.reduce((s, p) => s + p.stockAlmacen, 0)
  const debtors = customers.filter((c) => c.saldoCtaCte > 0)
  const totalDebt = debtors.reduce((s, c) => s + c.saldoCtaCte, 0)

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Panel general</div>
          <div className="page-sub">Estado de la operación de reparto</div>
        </div>
        <Link to="/reparto" className="btn">
          {active ? 'Ir a la jornada' : 'Iniciar jornada'}
        </Link>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="stat-grid">
        <div className="stat">
          <div className="label">Jornada activa</div>
          <div className="value">
            {active ? (
              <span className={`badge ${active.status}`}>
                {active.status === 'carga' ? 'En carga' : 'En ruta'}
              </span>
            ) : (
              'Sin jornada'
            )}
          </div>
          <div className="sub">{active ? longDate(active.date) : 'Martes a sábado'}</div>
        </div>
        <div className="stat">
          <div className="label">Stock en almacén</div>
          <div className="value">{totalStock}</div>
          <div className="sub">unidades totales</div>
        </div>
        <div className="stat">
          <div className="label">Clientes con deuda</div>
          <div className="value" style={{ color: totalDebt > 0 ? 'var(--danger)' : undefined }}>
            {debtors.length}
          </div>
          <div className="sub">{ars(totalDebt)} en cuenta corriente</div>
        </div>
        <div className="stat">
          <div className="label">Última rendición</div>
          <div className="value" style={{ fontSize: '1.05rem' }}>
            {lastClosed ? ars(lastClosed.totals.montoTotal) : '—'}
          </div>
          <div className="sub">
            {lastClosed
              ? `${longDate(lastClosed.date)}${lastClosed.totals.consistente ? '' : ' · con diferencias'}`
              : 'Sin jornadas cerradas'}
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Accesos rápidos</h2>
        <div className="row">
          <Link to="/reparto" className="btn secondary">
            Cargar camión / ventas
          </Link>
          <Link to="/clientes" className="btn secondary">
            Clientes y cobranzas
          </Link>
          <Link to="/productos" className="btn secondary">
            Stock y precios
          </Link>
          <Link to="/historial" className="btn secondary">
            Historial de jornadas
          </Link>
        </div>
      </div>
    </div>
  )
}
