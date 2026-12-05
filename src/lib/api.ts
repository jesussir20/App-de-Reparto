const TOKEN_KEY = 'reparto_token'
const USER_KEY = 'reparto_user'

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function getSession(): { token: string; user: import('./types').User } | null {
  const token = localStorage.getItem(TOKEN_KEY)
  const raw = localStorage.getItem(USER_KEY)
  if (!token || !raw) return null
  try {
    return { token, user: JSON.parse(raw) }
  } catch {
    return null
  }
}

export function saveSession(token: string, user: import('./types').User): void {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function api<T>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && !path.startsWith('/auth/login')) {
    clearSession()
    window.location.href = '/login'
    throw new ApiError('Sesión expirada', 401)
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(
      (data as { error?: string } | null)?.error ?? 'Error inesperado',
      res.status,
    )
  }
  return data as T
}
