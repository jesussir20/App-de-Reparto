import { ars, longDate, timeOf } from '../lib/format'
import type { Route, SoldDiff } from '../lib/types'

interface Props {
  route: Route
  soldDiff?: SoldDiff[]
}

function prodName(p: unknown): string {
  return typeof p === 'object' && p && 'name' in p ? String((p as { name: string }).name) : 'Producto'
}

export default function ReporteCierre({ route, soldDiff = [] }: Props) {
  const t = route.totals
  return (
    <div>
      <div className="flex-between mb">
        <div>
          <h2>Rendición del {longDate(route.date)}</h2>
          <div className="muted small">
            {route.day} · cerrada{' '}
            {route.closedAt ? `a las ${timeOf(route.closedAt)}` : ''}
          </div>
        </div>
        <span className="badge cerrada">Cerrada</span>
      </div>

      {t.consistente ? (
        <div className="alert success">
          Control de consistencia OK: la recaudación coincide exactamente con la valorización de
          las unidades vendidas.
        </div>
      ) : (
        <div className="alert error">
          <strong>Diferencia detectada.</strong> Recaudado {ars(t.montoTotal)} vs valorización
          de vendidos {ars(t.valorizacionVendida)} → diferencia de {ars(t.diferencia)}.
          {soldDiff.length > 0 && (
            <div className="mt small">
              <strong>Ventas registradas vs conteo físico:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                {soldDiff.map((d) => (
                  <li key={d.product}>
                    {d.name}: físico {d.fisico} vs ventas {d.ventas}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      <div className="card mb">
        <h2>Rendición financiera</h2>
        <div className="report-total">
          <span>1. Pago con efectivo</span>
          <strong>{ars(t.efectivo)}</strong>
        </div>
        <div className="report-total">
          <span>2. Pago con transferencia</span>
          <strong>{ars(t.transferencia)}</strong>
        </div>
        <div className="report-total">
          <span>3. Ventas fiado (cta. cte.)</span>
          <strong>{ars(t.fiado)}</strong>
        </div>
        <div className="report-total grand">
          <span>MONTO TOTAL DEL REPARTO</span>
          <span>{ars(t.montoTotal)}</span>
        </div>
        <div className="report-total muted small">
          <span>Valorización de unidades vendidas (control)</span>
          <span>{ars(t.valorizacionVendida)}</span>
        </div>
      </div>

      <div className="card">
        <h2>Control de mercadería</h2>
        <div className="table-wrap">
          <table className="data">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="num">Cargado</th>
                <th className="num">Llenos devueltos</th>
                <th className="num">Vacíos devueltos</th>
                <th className="num">Vendido (físico)</th>
              </tr>
            </thead>
            <tbody>
              {route.truck.map((item) => {
                const ret = route.returns.find(
                  (r) => String(r.product) === String(item.product),
                )
                const full = ret?.fullReturned ?? 0
                const empty = ret?.emptyReturned ?? 0
                return (
                  <tr key={String(item.product)}>
                    <td>{prodName(item.product)}</td>
                    <td className="num">{item.loaded}</td>
                    <td className="num">{full}</td>
                    <td className="num">{empty}</td>
                    <td className="num">
                      <strong>{item.loaded - full}</strong>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="muted small mt">
          Stock final almacén = stock tras carga + unidades llenas devueltos (reintegrado
          automáticamente).
        </div>
      </div>
    </div>
  )
}
