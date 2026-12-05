import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { connectDB } from './db.js'
import User from './models/User.js'
import Product from './models/Product.js'
import Customer from './models/Customer.js'

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('Falta MONGODB_URI en server/.env')
  await connectDB(process.env.MONGODB_URI)

  const passwordHash = await bcrypt.hash('admin123', 10)
  const repHash = await bcrypt.hash('rep123', 10)

  await User.bulkWrite([
    {
      updateOne: {
        filter: { username: 'admin' },
        update: {
          $set: {
            username: 'admin',
            passwordHash,
            role: 'admin',
            name: 'Administrador',
            active: true,
          },
        },
        upsert: true,
      },
    },
    {
      updateOne: {
        filter: { username: 'rep01' },
        update: {
          $set: {
            username: 'rep01',
            passwordHash: repHash,
            role: 'repartidor',
            name: 'Repartidor 01',
            active: true,
          },
        },
        upsert: true,
      },
    },
  ])

  const products = [
    {
      name: 'Bidón de Agua 12 Lts',
      presentation: 'Envase retornable 12 litros',
      unitPrice: 3500,
      stockAlmacen: 100,
    },
    {
      name: 'Bidón de Agua 20 Lts',
      presentation: 'Envase retornable 20 litros',
      unitPrice: 5000,
      stockAlmacen: 100,
    },
    {
      name: 'Sifón de Soda 1.5 Lts',
      presentation: 'Envase retornable 1,5 litros',
      unitPrice: 900,
      stockAlmacen: 100,
    },
    {
      name: 'Dispenser Natural',
      presentation: 'Equipo dispenser de mesa/pie',
      unitPrice: 45000,
      stockAlmacen: 50,
    },
  ]

  for (const p of products) {
    await Product.updateOne({ name: p.name }, { $set: p }, { upsert: true })
  }

  const customers = [
    { name: 'Almacén Los Pinos', phone: '351-4440001', address: 'Av. Los Pinos 123' },
    { name: 'Casa Martínez', phone: '351-4440002', address: 'Calle Falsa 45' },
    { name: 'Kiosco El Sol', phone: '351-4440003', address: 'Av. Principal 678' },
  ]
  for (const c of customers) {
    await Customer.updateOne({ name: c.name }, { $set: { ...c, active: true } }, { upsert: true })
  }

  console.log('Seed completado:')
  console.log('  - Usuarios: admin/admin123 (admin), rep01/rep123 (repartidor)')
  console.log(`  - Productos: ${products.length}`)
  console.log(`  - Clientes: ${customers.length}`)
  process.exit(0)
}

seed().catch((err) => {
  console.error(err)
  process.exit(1)
})
