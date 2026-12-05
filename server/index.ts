import 'dotenv/config'
import app from './app.js'
import { connectDB } from './db.js'

const PORT = Number(process.env.PORT) || 3001

async function main() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Falta MONGODB_URI en .env')
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('Falta JWT_SECRET en .env')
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
