# App de Gestión de Reparto de Soda y Agua

Aplicación web/mobile para gestionar la operación diaria de distribución de agua envasada, soda y dispensers: control de stock en almacén, carga de camión por ruta (martes a sábado), ventas cliente por cliente y rendición financiera al cierre de cada jornada.

## Funcionalidades

- **Roles y permisos**: Administrador (catálogo, precios, stock, eliminar clientes) y Repartidor (operación en calle)
- **Catálogo de productos** con precios configurables por el administrador
- **Etapa 1 — Carga del camión**: selección de día (mar–sáb), carga por producto con validación de stock, descuento automático del almacén al iniciar
- **Etapa 2 — Ventas en ruta**: entrega de llenos, retiro de envases vacíos y forma de pago (efectivo, transferencia o fiado → cuenta corriente del cliente); venta al paso con alta rápida de cliente
- **Etapa 3 — Cierre**: conteo físico de retorno, cálculo de vendidos (`cargado − llenos devueltos`) y reintegra automático al almacén
- **Rendición financiera**: totales por forma de pago + control de consistencia que alerta si la recaudación no coincide con las unidades vendidas
- **Clientes**: CRUD, saldos de cuenta corriente y registro de cobranzas
- **Historial** de jornadas con reportes de cierre
- **Responsive**: usable en celular (durante el reparto) y escritorio

## Stack

- **Frontend**: React 19 + TypeScript + Vite + React Router
- **Backend**: Node.js + Express + Mongoose + JWT (bcrypt)
- **Base de datos**: MongoDB Atlas
- **Estilos**: CSS propio mobile-first

## Requisitos

- Node.js 20+
- pnpm
- Una base de datos MongoDB (Atlas o local)

## Puesta en marcha

```bash
# 1. Instalar dependencias (una sola vez)
pnpm install

# 2. Configurar variables de entorno
#    Copiar .env.example a .env y completar MONGODB_URI y JWT_SECRET

# 3. Cargar datos iniciales (usuarios, productos y clientes de ejemplo)
pnpm seed

# 4. Levantar backend + frontend juntos
pnpm dev
```

- App: http://localhost:5173
- API: http://localhost:3001

## Comandos

| Comando | Descripción |
|---|---|
| `pnpm dev` | Backend + frontend juntos |
| `pnpm server` | Solo el backend (con watch) |
| `pnpm seed` | Datos iniciales |
| `pnpm reset` | Limpia datos de prueba (rutas, ventas, stock y saldos) |
| `pnpm typecheck` | Valida TypeScript de frontend y backend |
| `pnpm lint` | ESLint |
| `pnpm build` | Build de producción |

## Usuarios de prueba

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `admin123` | Administrador |
| `rep01` | `rep123` | Repartidor |

## Estructura

```
├── src/                 # Frontend React
│   ├── components/      # UI reutilizable (Layout, Modal, reportes)
│   ├── pages/           # Pantallas (Dashboard, Reparto, Clientes…)
│   └── lib/             # Cliente API, auth, formato, tipos
├── server/              # Backend Express
│   ├── index.ts         # Entrada del API
│   ├── models/          # Esquemas Mongoose
│   ├── routes/          # Endpoints REST
│   ├── middleware/      # JWT + control de roles
│   ├── seed.ts          # Datos iniciales
│   └── reset.ts         # Limpieza de datos de prueba
└── .env                 # Secretos (NO se commitea)
```

## Seguridad

- Las credenciales de MongoDB y el secreto JWT viven en `.env`, que está excluido de git mediante `.gitignore`
- Contraseñas hasheadas con bcrypt
- Endpoints protegidos por JWT y matriz de permisos por rol
