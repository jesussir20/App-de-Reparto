import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { ars, longDate, shortDate } from '../lib/format'
import type { Route } from '../lib/types'
import ReporteCierre from '../components/ReporteCierre'

export default function Historial() {
  const [routes, setRoutes] = useState<Route[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<Route | null>(null)

  useEffect(() => {
    api<Route[]>('GET', '/routes')
      .then(setRoutes)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  async function open(r: Route) {
    try {
      const res = await api<{ route: Route }>('GET', `/routes/${r._id}`)
      setSelected(res.route)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error')
    }
  }

  if (loading) return <div className="spinner">Cargando historial…</div>

  if (selected) {
    return (
      <div>
        <div className="page-header">
          <div>
            <div className="page-title">Detalle de jornada</div>
            <div className="page-sub">{longDate(selected.date)}</div>
          </div>
          <button className="btn secondary" onClick={() => setSelected(null)}>
            Volver al historial
          </button>
        </div>
        <ReporteCierre route={selected} />
      </div>
    )
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Historial de jornadas</div>
          <div className="page-sub">Rendiciones y cierres anteriores</div>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}

      <div className="card">
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Estado</th>
                <th className="num">Efectivo</th>
                <th className="num">Transferencia</th>
                <th className="num">Fiado</th>
                <th className="num">Total</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {routes.map((r) => (
                <tr key={r._id}>
                  <td>
                    <strong>{shortDate(r.date)}</strong>
                    <div className="muted small" style={{ textTransform: 'capitalize' }}>
                      {r.day}
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${r.status}`}>
                      {r.status === 'carga'
                        ? 'En carga'
                        : r.status === 'en_ruta'
                          ? 'En ruta'
                          : 'Cerrada'}
                    </span>
                    {!r.totals.consistente && r.status === 'cerrada' && (
                      <div className="badge fiado" style={{ marginLeft: 4 }}>
                        Con diferencias
                      </div>
                    )}
                  </td>
                  <td className="num">{r.status === 'cerrada' ? ars(r.totals.efectivo) : '—'}</td>
                  <td className="num">
                    {r.status === 'cerrada' ? ars(r.totals.transferencia) : '—'}
                  </td>
                  <td className="num">{r.status === 'cerrada' ? ars(r.totals.fiado) : '—'}</td>
                  <td className="num">
                    <strong>{r.status === 'cerrada' ? ars(r.totals.montoTotal) : '—'}</strong>
                  </td>
                  <td>
                    <button className="btn small secondary" onClick={() => open(r)}>
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
              {routes.length === 0 && (
                <tr>
                  <td colSpan={7}>
                    <div className="empty">Sin jornadas registradas</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
