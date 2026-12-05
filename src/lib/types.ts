export type Role = 'admin' | 'repartidor'

export interface User {
  id: string
  username: string
  role: Role
  name: string
}

export interface Product {
  _id: string
  name: string
  presentation: string
  unitPrice: number
  stockAlmacen: number
  active: boolean
}

export interface Customer {
  _id: string
  name: string
  phone: string
  address: string
  saldoCtaCte: number
  active: boolean
}

export type Payment = 'efectivo' | 'transferencia' | 'fiado'
export type RouteStatus = 'carga' | 'en_ruta' | 'cerrada'

export interface LoadItem {
  product: Product | string
  qty: number
}

export interface TruckItem {
  product: Product | string
  loaded: number
  sold: number
  emptiesTaken: number
}

export interface ReturnItem {
  product: Product | string
  fullReturned: number
  emptyReturned: number
}

export interface RouteTotals {
  efectivo: number
  transferencia: number
  fiado: number
  montoTotal: number
  valorizacionVendida: number
  diferencia: number
  consistente: boolean
}

export interface Route {
  _id: string
  date: string
  day: string
  status: RouteStatus
  load: LoadItem[]
  truck: TruckItem[]
  returns: ReturnItem[]
  totals: RouteTotals
  startedAt?: string
  closedAt?: string
}

export interface SaleItem {
  product: Product | string
  qty: number
  unitPrice: number
  subtotal: number
}

export interface Sale {
  _id: string
  route: string
  customer: Customer | string
  items: SaleItem[]
  empties: { product: Product | string; qty: number }[]
  payment: Payment
  total: number
  note?: string
  createdAt: string
}

export interface SoldDiff {
  product: string
  name: string
  fisico: number
  ventas: number
}

export interface CloseResponse {
  route: Route
  soldDiff: SoldDiff[]
  salesCount: number
}
