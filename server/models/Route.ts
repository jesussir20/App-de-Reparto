import mongoose from 'mongoose'

export const ROUTE_STATUSES = ['carga', 'en_ruta', 'cerrada'] as const
export type RouteStatus = (typeof ROUTE_STATUSES)[number]

export const ROUTE_DAYS = [
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
] as const
export type RouteDay = (typeof ROUTE_DAYS)[number]

const loadItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const truckItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    loaded: { type: Number, required: true, min: 0 },
    sold: { type: Number, required: true, min: 0, default: 0 },
    emptiesTaken: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false },
)

const returnItemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    fullReturned: { type: Number, required: true, min: 0, default: 0 },
    emptyReturned: { type: Number, required: true, min: 0, default: 0 },
  },
  { _id: false },
)

const totalsSchema = new mongoose.Schema(
  {
    efectivo: { type: Number, default: 0 },
    transferencia: { type: Number, default: 0 },
    fiado: { type: Number, default: 0 },
    montoTotal: { type: Number, default: 0 },
    valorizacionVendida: { type: Number, default: 0 },
    diferencia: { type: Number, default: 0 },
    consistente: { type: Boolean, default: true },
  },
  { _id: false },
)

const routeSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, unique: true },
    day: { type: String, enum: ROUTE_DAYS, required: true },
    status: { type: String, enum: ROUTE_STATUSES, default: 'carga' },
    load: [loadItemSchema],
    truck: [truckItemSchema],
    returns: [returnItemSchema],
    totals: { type: totalsSchema, default: () => ({}) },
    startedAt: { type: Date },
    closedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

export default mongoose.model('Route', routeSchema)
