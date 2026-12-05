import type { IncomingMessage, ServerResponse } from 'http'
import app from '../server/app.js'
import { connectDB } from '../server/db.js'

function sendError(res: ServerResponse, status: number, message: string): void {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ error: message }))
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (!process.env.MONGODB_URI || !process.env.JWT_SECRET) {
    sendError(
      res,
      500,
      'Faltan variables de entorno MONGODB_URI y JWT_SECRET en Vercel (Settings → Environment Variables)',
    )
    return
  }

  try {
    await connectDB(process.env.MONGODB_URI)
  } catch {
    sendError(res, 500, 'No se pudo conectar con la base de datos')
    return
  }

  await app(req, res)
}
