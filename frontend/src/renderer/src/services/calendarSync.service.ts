import { API_URL, getHeaders, checkAuthError } from './apiClient'

export interface ProviderStatus {
  linked: boolean
  email?: string | null
  username?: string | null
  calendarId?: string | null
  calendarName?: string | null
  lastSync?: string | null
  channelActive?: boolean
  authError?: boolean
}

export interface ProviderCalendar {
  id?: string
  href?: string
  name: string
  primary?: boolean
}

/* ------------------------------ Google ------------------------------ */

export const getGoogleLoginUrl = (): string => `${API_URL}/google/login`

export const getGoogleLinkUrl = (): string => `${API_URL}/google/link`

export const getGoogleStatus = async (): Promise<ProviderStatus> => {
  const headers = await getHeaders()
  const res = await fetch(`${API_URL}/google/status`, { headers })
  checkAuthError(res)
  if (!res.ok) return { linked: false }
  return res.json()
}

export const getGoogleCalendars = async (): Promise<ProviderCalendar[]> => {
  const headers = await getHeaders()
  const res = await fetch(`${API_URL}/google/calendars`, { headers })
  checkAuthError(res)
  if (!res.ok) throw new Error('Impossible de lister les calendriers Google')
  return res.json()
}

export const selectGoogleCalendar = async (
  calendarId: string,
  name: string
): Promise<{ success?: boolean; warning?: string }> => {
  const headers = await getHeaders(true)
  const res = await fetch(`${API_URL}/google/select-calendar`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ calendarId, name })
  })
  checkAuthError(res)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Sélection du calendrier impossible')
  return data
}

export const disconnectGoogle = async (): Promise<void> => {
  const headers = await getHeaders(true)
  const res = await fetch(`${API_URL}/google/disconnect`, { method: 'POST', headers })
  checkAuthError(res)
}

export const syncGoogleNow = async (): Promise<void> => {
  const headers = await getHeaders(true)
  const res = await fetch(`${API_URL}/google/sync-now`, { method: 'POST', headers })
  checkAuthError(res)
  if (!res.ok) throw new Error('Synchronisation Google impossible')
}

/* ------------------------------ Apple ------------------------------- */

export const getAppleStatus = async (): Promise<ProviderStatus> => {
  const headers = await getHeaders()
  const res = await fetch(`${API_URL}/apple/status`, { headers })
  checkAuthError(res)
  if (!res.ok) return { linked: false }
  return res.json()
}

export const connectApple = async (
  username: string,
  password: string
): Promise<{ success?: boolean }> => {
  const headers = await getHeaders(true)
  const res = await fetch(`${API_URL}/apple/connect`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ username, password })
  })
  checkAuthError(res)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Connexion iCloud impossible')
  return data
}

export const getAppleCalendars = async (): Promise<ProviderCalendar[]> => {
  const headers = await getHeaders()
  const res = await fetch(`${API_URL}/apple/calendars`, { headers })
  checkAuthError(res)
  if (!res.ok) throw new Error('Impossible de lister les calendriers iCloud')
  return res.json()
}

export const selectAppleCalendar = async (
  href: string,
  name: string
): Promise<{ success?: boolean; warning?: string }> => {
  const headers = await getHeaders(true)
  const res = await fetch(`${API_URL}/apple/select-calendar`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ href, name })
  })
  checkAuthError(res)
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Sélection du calendrier impossible')
  return data
}

export const disconnectApple = async (): Promise<void> => {
  const headers = await getHeaders(true)
  const res = await fetch(`${API_URL}/apple/disconnect`, { method: 'POST', headers })
  checkAuthError(res)
}

export const syncAppleNow = async (): Promise<void> => {
  const headers = await getHeaders(true)
  const res = await fetch(`${API_URL}/apple/sync-now`, { method: 'POST', headers })
  checkAuthError(res)
  if (!res.ok) throw new Error('Synchronisation Apple impossible')
}
