import { Router } from 'express'
import Customer from '../models/Customer.js'
import Sale from '../models/Sale.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

router.get('/', async (_req, res) => {
  const customers = await Customer.find({ active: true }).sort({ name: 1 })
  res.json(customers)
})

router.get('/:id', async (req, res) => {
  const customer = await Customer.findById(req.params.id)
  if (!customer || !customer.active) {
    res.status(404).json({ error: 'Cliente no encontrado' })
    return
  }
  const sales = await Sale.find({ customer: customer._id })
    .sort({ createdAt: -1 })
    .limit(50)
    .populate('route', 'date day status')
    .populate('items.product', 'name')
  res.json({ customer, sales })
})

router.post('/', async (req, res) => {
  const { name, phone, address } = req.body ?? {}
  if (!name?.trim()) {
    res.status(400).json({ error: 'El nombre es requerido' })
    return
  }
  const customer = await Customer.create({
    name: name.trim(),
    phone: phone ?? '',
    address: address ?? '',
  })
  res.status(201).json(customer)
})

router.put('/:id', async (req, res) => {
  const { name, phone, address } = req.body ?? {}
  const customer = await Customer.findOneAndUpdate(
    { _id: req.params.id, active: true },
    { name: name?.trim(), phone, address },
    { new: true, runValidators: true },
  )
  if (!customer) {
    res.status(404).json({ error: 'Cliente no encontrado' })
    return
  }
  res.json(customer)
})

router.delete('/:id', requireRole('admin'), async (req, res) => {
  const customer = await Customer.findByIdAndUpdate(
    req.params.id,
    { active: false },
    { new: true },
  )
  if (!customer) {
    res.status(404).json({ error: 'Cliente no encontrado' })
    return
  }
  res.json({ ok: true })
})

router.post('/:id/pay', async (req, res) => {
  const amount = Number(req.body?.amount)
  if (!Number.isFinite(amount) || amount <= 0) {
    res.status(400).json({ error: 'Monto inválido' })
    return
  }
  const customer = await Customer.findOneAndUpdate(
    { _id: req.params.id, active: true },
    { $inc: { saldoCtaCte: -amount } },
    { new: true },
  )
  if (!customer) {
    res.status(404).json({ error: 'Cliente no encontrado' })
    return
  }
  res.json(customer)
})

export default router
