import dns from 'dns'
import mongoose from 'mongoose'

function fixDNS(): void {
  const system = dns.getServers().filter((s) => s !== '127.0.0.1' && s !== '::1')
  dns.setServers([...system, '8.8.8.8', '1.1.1.1'])
}

const globalCached = globalThis as typeof globalThis & { _mongoPromise?: Promise<void> }

export function connectDB(uri: string): Promise<void> {
  if (!globalCached._mongoPromise) {
    fixDNS()
    mongoose.set('strictQuery', true)
    globalCached._mongoPromise = mongoose
      .connect(uri)
      .then(() => {
        console.log('MongoDB conectado:', mongoose.connection.name)
      })
      .catch((err) => {
        globalCached._mongoPromise = undefined
        throw err
      })
  }
  return globalCached._mongoPromise
}
