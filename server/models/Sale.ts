import mongoose from 'mongoose'

export const PAYMENT_METHODS = ['efectivo', 'transferencia', 'fiado'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

const itemSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    subtotal: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const emptySchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    qty: { type: Number, required: true, min: 0 },
  },
  { _id: false },
)

const saleSchema = new mongoose.Schema(
  {
    route: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true },
    items: { type: [itemSchema], validate: (v: unknown[]) => v.length > 0 },
    empties: [emptySchema],
    payment: { type: String, enum: PAYMENT_METHODS, required: true },
    total: { type: Number, required: true, min: 0 },
    note: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true },
)

export default mongoose.model('Sale', saleSchema)
