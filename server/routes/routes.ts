import { Router } from 'express'
import Route, { type RouteDay, type RouteStatus } from '../models/Route.js'
import Product from '../models/Product.js'
import Sale from '../models/Sale.js'
import Customer from '../models/Customer.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

function isValidDay(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const d = new Date(date + 'T12:00:00')
  if (Number.isNaN(d.getTime())) return false
  const jsDay = d.getDay()
  return jsDay >= 2 && jsDay <= 6
}

function dayName(date: string): RouteDay {
  const names: RouteDay[] = ['martes', 'miércoles', 'jueves', 'viernes', 'sábado']
  const jsDay = new Date(date + 'T12:00:00').getDay()
  return names[jsDay - 2]
}

router.get('/', async (req, res) => {
  const status = req.query.status as RouteStatus | undefined
  const filter = status ? { status } : {}
  const routes = await Route.find(filter).sort({ date: -1 }).populate('truck.product load.product', 'name unitPrice')
  res.json(routes)
})

router.get('/active', async (_req, res) => {
  const route = await Route.findOne({ status: { $ne: 'cerrada' } })
    .sort({ date: -1 })
    .populate('truck.product load.product', 'name unitPrice presentation')
  res.json(route)
})

router.get('/:id', async (req, res) => {
  const route = await Route.findById(req.params.id).populate(
    'truck.product load.product returns.product',
    'name unitPrice presentation',
  )
  if (!route) {
    res.status(404).json({ error: 'Jornada no encontrada' })
    return
  }
  const sales = await Sale.find({ route: route._id })
    .sort({ createdAt: 1 })
    .populate('customer', 'name address phone')
    .populate('items.product', 'name unitPrice')
    .populate('empties.product', 'name')
  res.json({ route, sales })
})

router.post('/', async (req, res) => {
  const date: string = req.body?.date
  if (!date || !isValidDay(date)) {
    res.status(400).json({ error: 'Fecha inválida. El reparto es de martes a sábado' })
    return
  }
  const existing = await Route.findOne({ date })
  if (existing) {
    res.status(409).json({ error: 'Ya existe una jornada para esa fecha' })
    return
  }
  const route = await Route.create({
    date,
    day: dayName(date),
    status: 'carga',
    createdBy: req.user!.id,
  })
  res.status(201).json(route)
})

router.put('/:id/load', async (req, res) => {
  const route = await Route.findById(req.params.id)
  if (!route) {
    res.status(404).json({ error: 'Jornada no encontrada' })
    return
  }
  if (route.status !== 'carga') {
    res.status(400).json({ error: 'La jornada ya inició el reparto' })
    return
  }
  const items: { product: string; qty: number }[] = req.body?.items ?? []
  for (const it of items) {
    const qty = Number(it.qty)
    if (!Number.isInteger(qty) || qty < 0) {
      res.status(400).json({ error: 'Cantidades inválidas' })
      return
    }
  }
  const withStock = items.filter((it) => Number(it.qty) > 0)
  const products = await Product.find({
    _id: { $in: withStock.map((it) => it.product) },
    active: true,
  })
  if (products.length !== withStock.length) {
    res.status(400).json({ error: 'Algunos productos no existen' })
    return
  }
  for (const it of withStock) {
    const p = products.find((x) => String(x._id) === it.product)!
    if (Number(it.qty) > p.stockAlmacen) {
      res
        .status(400)
        .json({ error: `Stock insuficiente de "${p.name}": hay ${p.stockAlmacen} en almacén` })
      return
    }
  }
  route.set(
    'load',
    withStock.map((it) => ({ product: it.product, qty: Number(it.qty) })),
  )
  await route.save()
  const populated = await Route.findById(route._id).populate('load.product', 'name unitPrice presentation stockAlmacen')
  res.json(populated)
})

router.post('/:id/start', async (req, res) => {
  const route = await Route.findById(req.params.id)
  if (!route) {
    res.status(404).json({ error: 'Jornada no encontrada' })
    return
  }
  if (route.status !== 'carga') {
    res.status(400).json({ error: 'La jornada ya fue iniciada' })
    return
  }
  if (route.load.length === 0) {
    res.status(400).json({ error: 'Cargá al menos un producto antes de iniciar' })
    return
  }

  const applied: { product: string; qty: number }[] = []
  for (const item of route.load) {
    const updated = await Product.findOneAndUpdate(
      { _id: item.product, active: true, stockAlmacen: { $gte: item.qty } },
      { $inc: { stockAlmacen: -item.qty } },
      { new: true },
    )
    if (!updated) {
      for (const done of applied) {
        await Product.updateOne({ _id: done.product }, { $inc: { stockAlmacen: done.qty } })
      }
      const p = await Product.findById(item.product)
      res.status(400).json({
        error: `Stock insuficiente de "${p?.name ?? 'producto'}" para iniciar el reparto`,
      })
      return
    }
    applied.push({ product: String(item.product), qty: item.qty })
  }

  route.set(
    'truck',
    route.load.map((it) => ({
      product: it.product,
      loaded: it.qty,
      sold: 0,
      emptiesTaken: 0,
    })),
  )
  route.status = 'en_ruta'
  route.startedAt = new Date()
  await route.save()
  const populated = await Route.findById(route._id).populate(
    'truck.product load.product',
    'name unitPrice presentation',
  )
  res.json(populated)
})

router.post('/:id/sales', async (req, res) => {
  const route = await Route.findById(req.params.id)
  if (!route) {
    res.status(404).json({ error: 'Jornada no encontrada' })
    return
  }
  if (route.status !== 'en_ruta') {
    res.status(400).json({ error: 'El reparto no está activo' })
    return
  }
  const { customerId, items, empties, payment, note } = req.body ?? {}
  if (!customerId) {
    res.status(400).json({ error: 'Cliente requerido' })
    return
  }
  if (!['efectivo', 'transferencia', 'fiado'].includes(payment)) {
    res.status(400).json({ error: 'Forma de pago inválida' })
    return
  }
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Agregá al menos un producto' })
    return
  }

  const productIds = [
    ...items.map((i: { product: string }) => i.product),
    ...(Array.isArray(empties) ? empties.map((e: { product: string }) => e.product) : []),
  ]
  const products = await Product.find({ _id: { $in: productIds }, active: true })
  const productById = new Map(products.map((p) => [String(p._id), p]))

  const saleItems: { product: string; qty: number; unitPrice: number; subtotal: number }[] = []
  for (const it of items) {
    const p = productById.get(it.product)
    if (!p) {
      res.status(400).json({ error: 'Producto inválido' })
      return
    }
    const qty = Number(it.qty)
    if (!Number.isInteger(qty) || qty <= 0) {
      res.status(400).json({ error: 'Cantidad inválida' })
      return
    }
    saleItems.push({
      product: it.product,
      qty,
      unitPrice: p.unitPrice,
      subtotal: qty * p.unitPrice,
    })
  }

  const emptyItems: { product: string; qty: number }[] = []
  for (const e of Array.isArray(empties) ? empties : []) {
    const p = productById.get(e.product)
    if (!p) {
      res.status(400).json({ error: 'Producto de envases inválido' })
      return
    }
    const qty = Number(e.qty)
    if (!Number.isInteger(qty) || qty < 0) continue
    if (qty > 0) emptyItems.push({ product: e.product, qty })
  }

  for (const it of saleItems) {
    const truckItem = route.truck.find((t) => String(t.product) === it.product)
    if (!truckItem || truckItem.loaded - truckItem.sold < it.qty) {
      const p = productById.get(it.product)
      const available = truckItem ? truckItem.loaded - truckItem.sold : 0
      res.status(400).json({
        error: `Sin stock en el camión de "${p?.name}": quedan ${available}`,
      })
      return
    }
  }

  const total = saleItems.reduce((sum, it) => sum + it.subtotal, 0)

  const customer = await Customer.findOne({ _id: customerId, active: true })
  if (!customer) {
    res.status(404).json({ error: 'Cliente no encontrado' })
    return
  }

  for (const it of saleItems) {
    const ok = await Route.updateOne(
      { _id: route._id, status: 'en_ruta' },
      { $inc: { 'truck.$[e].sold': it.qty } },
      { arrayFilters: [{ 'e.product': it.product }] },
    )
    if (ok.matchedCount === 0) {
      res.status(400).json({ error: 'No se pudo actualizar el camión' })
      return
    }
  }
  for (const e of emptyItems) {
    await Route.updateOne(
      { _id: route._id },
      { $inc: { 'truck.$[e].emptiesTaken': e.qty } },
      { arrayFilters: [{ 'e.product': e.product }] },
    )
  }

  if (payment === 'fiado') {
    await Customer.updateOne({ _id: customer._id }, { $inc: { saldoCtaCte: total } })
  }

  const sale = await Sale.create({
    route: route._id,
    customer: customer._id,
    items: saleItems,
    empties: emptyItems,
    payment,
    total,
    note: note ?? '',
    createdBy: req.user!.id,
  })

  res.status(201).json(sale)
})

router.delete('/:id/sales/:saleId', async (req, res) => {
  const route = await Route.findById(req.params.id)
  if (!route) {
    res.status(404).json({ error: 'Jornada no encontrada' })
    return
  }
  if (route.status !== 'en_ruta') {
    res.status(400).json({ error: 'Solo se puede anular una venta durante el reparto activo' })
    return
  }
  const sale = await Sale.findOneAndDelete({ _id: req.params.saleId, route: route._id })
  if (!sale) {
    res.status(404).json({ error: 'Venta no encontrada' })
    return
  }
  for (const it of sale.items) {
    await Route.updateOne(
      { _id: route._id },
      { $inc: { 'truck.$[e].sold': -it.qty } },
      { arrayFilters: [{ 'e.product': String(it.product) }] },
    )
  }
  for (const e of sale.empties) {
    await Route.updateOne(
      { _id: route._id },
      { $inc: { 'truck.$[e].emptiesTaken': -e.qty } },
      { arrayFilters: [{ 'e.product': String(e.product) }] },
    )
  }
  if (sale.payment === 'fiado') {
    const { default: Customer } = await import('../models/Customer.js')
    await Customer.updateOne({ _id: sale.customer }, { $inc: { saldoCtaCte: -sale.total } })
  }
  res.json({ ok: true })
})

router.post('/:id/close', async (req, res) => {
  const route = await Route.findById(req.params.id)
  if (!route) {
    res.status(404).json({ error: 'Jornada no encontrada' })
    return
  }
  if (route.status !== 'en_ruta') {
    res.status(400).json({ error: 'El reparto no está activo' })
    return
  }
  const returns: { product: string; fullReturned: number; emptyReturned: number }[] =
    req.body?.returns ?? []
  for (const r of returns) {
    const full = Number(r.fullReturned)
    const empty = Number(r.emptyReturned)
    if (!Number.isInteger(full) || full < 0 || !Number.isInteger(empty) || empty < 0) {
      res.status(400).json({ error: 'Conteo inválido' })
      return
    }
  }

  const returnMap = new Map(returns.map((r) => [r.product, r]))
  const returnsData = route.truck.map((t) => {
    const r = returnMap.get(String(t.product))
    return {
      product: t.product,
      fullReturned: r ? Number(r.fullReturned) : 0,
      emptyReturned: r ? Number(r.emptyReturned) : 0,
    }
  })

  for (const r of returnsData) {
    if (r.fullReturned > 0) {
      await Product.updateOne({ _id: r.product }, { $inc: { stockAlmacen: r.fullReturned } })
    }
  }

  const sales = await Sale.find({ route: route._id }).populate('items.product', 'name unitPrice')
  const byPayment = { efectivo: 0, transferencia: 0, fiado: 0 }
  const soldBySale = new Map<string, number>()
  for (const s of sales) {
    byPayment[s.payment as 'efectivo' | 'transferencia' | 'fiado'] += s.total
    for (const it of s.items) {
      const pid = String(it.product._id ?? it.product)
      soldBySale.set(pid, (soldBySale.get(pid) ?? 0) + it.qty)
    }
  }
  const montoTotal = byPayment.efectivo + byPayment.transferencia + byPayment.fiado

  const productIds = route.truck.map((t) => String(t.product))
  const products = await Product.find({ _id: { $in: productIds } })
  const priceById = new Map(products.map((p) => [String(p._id), p.unitPrice]))

  let valorizacionVendida = 0
  const soldDiff: { product: string; name: string; fisico: number; ventas: number }[] = []
  for (const t of route.truck) {
    const pid = String(t.product)
    const r = returnsData.find((x) => String(x.product) === pid)!
    const fisico = t.loaded - r.fullReturned
    const ventas = soldBySale.get(pid) ?? 0
    valorizacionVendida += fisico * (priceById.get(pid) ?? 0)
    if (fisico !== ventas) {
      const p = products.find((x) => String(x._id) === pid)
      soldDiff.push({ product: pid, name: p?.name ?? 'Producto', fisico, ventas })
    }
  }

  const diferencia = montoTotal - valorizacionVendida
  const consistente = diferencia === 0 && soldDiff.length === 0

  route.set('returns', returnsData)
  route.status = 'cerrada'
  route.closedAt = new Date()
  route.totals = {
    ...byPayment,
    montoTotal,
    valorizacionVendida,
    diferencia,
    consistente,
  }
  await route.save()

  const populated = await Route.findById(route._id).populate(
    'truck.product load.product returns.product',
    'name unitPrice presentation',
  )
  res.json({ route: populated, soldDiff, salesCount: sales.length })
})

export default router
