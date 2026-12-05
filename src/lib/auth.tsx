import { useState, type ReactNode } from 'react'
import { api, clearSession, getSession, saveSession } from './api'
import { AuthContext, type AuthContextValue } from './auth-context'
import type { User } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => getSession()?.user ?? null)

  const value: AuthContextValue = {
    user,
    async login(username: string, password: string) {
      const res = await api<{ token: string; user: User }>('POST', '/auth/login', {
        username,
        password,
      })
      saveSession(res.token, res.user)
      setUser(res.user)
    },
    logout() {
      clearSession()
      setUser(null)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
