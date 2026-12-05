import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth-context'
import {
  BoxIcon,
  HistoryIcon,
  HomeIcon,
  LogoutIcon,
  TruckIcon,
  UsersIcon,
  WaterDropIcon,
} from './icons'

const NAV = [
  { to: '/', label: 'Inicio', icon: HomeIcon, end: true },
  { to: '/reparto', label: 'Reparto', icon: TruckIcon },
  { to: '/clientes', label: 'Clientes', icon: UsersIcon },
  { to: '/productos', label: 'Stock', icon: BoxIcon },
  { to: '/historial', label: 'Historial', icon: HistoryIcon },
]

export default function Layout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  function handleLogout() {
    logout()
    navigate('/login')
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <WaterDropIcon width="20" height="20" />
          Reparto Soda y Agua
        </div>
        <div className="user">
          <strong>{user?.name}</strong>
          <button
            onClick={handleLogout}
            style={{
              background: 'none',
              border: '1px solid rgba(255,255,255,.5)',
              color: '#fff',
              borderRadius: 6,
              padding: '2px 8px',
              fontSize: '.72rem',
              marginTop: 2,
            }}
          >
            Salir
          </button>
        </div>
      </header>

      <aside className="sidebar">
        <div className="brand">
          <WaterDropIcon width="22" height="22" />
          Reparto Soda y Agua
        </div>
        <nav>
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-user">
          <div>
            <strong>{user?.name}</strong>
            <div style={{ opacity: 0.75, fontSize: '.78rem' }}>
              {user?.role === 'admin' ? 'Administrador' : 'Repartidor'}
            </div>
          </div>
          <button
            className="btn secondary small"
            onClick={handleLogout}
            style={{ display: 'flex', gap: 6 }}
          >
            <LogoutIcon width="14" height="14" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>

      <nav className="bottom-nav">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end}>
            <Icon />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
