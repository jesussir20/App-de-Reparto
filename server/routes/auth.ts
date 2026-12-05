import { Router } from 'express'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { authenticate, signToken } from '../middleware/auth.js'

const router = Router()

router.post('/login', async (req, res) => {
  const { username, password } = req.body ?? {}
  if (!username || !password) {
    res.status(400).json({ error: 'Usuario y contraseña son requeridos' })
    return
  }
  const user = await User.findOne({ username, active: true })
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    res.status(401).json({ error: 'Usuario o contraseña incorrectos' })
    return
  }
  const authUser = {
    id: String(user._id),
    username: user.username,
    role: user.role,
    name: user.name,
  }
  res.json({ token: signToken(authUser), user: authUser })
})

router.get('/me', authenticate, async (req, res) => {
  const user = await User.findById(req.user!.id).select('username role name active')
  if (!user || !user.active) {
    res.status(401).json({ error: 'Usuario no encontrado' })
    return
  }
  res.json({ id: user._id, username: user.username, role: user.role, name: user.name })
})

export default router
