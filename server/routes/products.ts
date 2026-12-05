import { Router } from 'express'
import Product from '../models/Product.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

router.get('/', async (_req, res) => {
  const products = await Product.find({ active: true }).sort({ name: 1 })
  res.json(products)
})

router.post('/', requireRole('admin'), async (req, res) => {
  const { name, presentation, unitPrice, stockAlmacen } = req.body ?? {}
  if (!name || !presentation || unitPrice == null) {
    res.status(400).json({ error: 'Nombre, presentación y precio son requeridos' })
    return
  }
  const product = await Product.create({
    name,
    presentation,
    unitPrice: Number(unitPrice),
    stockAlmacen: Number(stockAlmacen) || 0,
  })
  res.status(201).json(product)
})

router.put('/:id', requireRole('admin'), async (req, res) => {
  const { name, presentation, unitPrice, stockAlmacen } = req.body ?? {}
  const product = await Product.findByIdAndUpdate(
    req.params.id,
    {
      name,
      presentation,
      unitPrice: Number(unitPrice),
      stockAlmacen: Number(stockAlmacen),
    },
    { new: true, runValidators: true },
  )
  if (!product) {
    res.status(404).json({ error: 'Producto no encontrado' })
    return
  }
  res.json(product)
})

router.delete('/:id', requireRole('admin'), async (req, res) => {
  const product = await Product.findByIdAndUpdate(req.params.id, { active: false }, { new: true })
  if (!product) {
    res.status(404).json({ error: 'Producto no encontrado' })
    return
  }
  res.json({ ok: true })
})

router.patch('/:id/stock', requireRole('admin'), async (req, res) => {
  const delta = Number(req.body?.delta)
  if (!Number.isFinite(delta) || delta === 0) {
    res.status(400).json({ error: 'Delta de stock inválido' })
    return
  }
  const product = await Product.findOneAndUpdate(
    { _id: req.params.id, stockAlmacen: { $gte: -delta } },
    { $inc: { stockAlmacen: delta } },
    { new: true },
  )
  if (!product) {
    res.status(404).json({ error: 'Producto no encontrado o stock insuficiente' })
    return
  }
  res.json(product)
})

export default router
