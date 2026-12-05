import 'dotenv/config'
import { connectDB } from './db.js'
import Route from './models/Route.js'
import Sale from './models/Sale.js'
import Product from './models/Product.js'
import Customer from './models/Customer.js'

async function reset() {
  if (!process.env.MONGODB_URI) throw new Error('Falta MONGODB_URI')
  await connectDB(process.env.MONGODB_URI)

  await Sale.deleteMany({})
  await Route.deleteMany({})

  const stocks: Record<string, number> = {
    'Bidón de Agua 12 Lts': 100,
    'Bidón de Agua 20 Lts': 100,
    'Sifón de Soda 1.5 Lts': 100,
    'Dispenser Natural': 50,
  }
  for (const [name, stockAlmacen] of Object.entries(stocks)) {
    await Product.updateOne({ name }, { $set: { stockAlmacen } })
  }
  await Customer.updateMany({}, { $set: { saldoCtaCte: 0 } })

  console.log('Datos de prueba limpiados: rutas/ventas borradas, stock y saldos restaurados')
  process.exit(0)
}

reset().catch((e) => {
  console.error(e)
  process.exit(1)
})
