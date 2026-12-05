import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { connectDB } from './db.js'
import authRoutes from './routes/auth.js'
import productRoutes from './routes/products.js'
import customerRoutes from './routes/customers.js'
import routeRoutes from './routes/routes.js'

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/auth', authRoutes)
app.use('/api/products', productRoutes)
app.use('/api/customers', customerRoutes)
app.use('/api/routes', routeRoutes)

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use(
  (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    if (err.name === 'CastError') {
      res.status(400).json({ error: 'Identificador inválido' })
      return
    }
    if (err.name === 'ValidationError') {
      res.status(400).json({ error: err.message })
      return
    }
    console.error(err)
    res.status(500).json({ error: 'Error interno del servidor' })
  },
)

const PORT = Number(process.env.PORT) || 3001

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Falta MONGODB_URI en server/.env')
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('Falta JWT_SECRET en server/.env')
  }
  await connectDB(process.env.MONGODB_URI)
  app.listen(PORT, () => {
    console.log(`API escuchando en http://localhost:${PORT}`)
  })
}

main().catch((err) => {
  console.error('Error al iniciar el servidor:', err)
  process.exit(1)
})
