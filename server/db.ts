import dns from 'dns'
import mongoose from 'mongoose'

function fixDNS(): void {
  const system = dns.getServers().filter((s) => s !== '127.0.0.1' && s !== '::1')
  dns.setServers([...system, '8.8.8.8', '1.1.1.1'])
}

export async function connectDB(uri: string): Promise<void> {
  fixDNS()
  mongoose.set('strictQuery', true)
  await mongoose.connect(uri)
  console.log('MongoDB conectado:', mongoose.connection.name)
}
