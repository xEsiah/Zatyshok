import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  connectApple,
  getGoogleCalendars,
  getGoogleLoginUrl,
  getGoogleStatus,
  selectAppleCalendar,
  selectGoogleCalendar
} from './calendarSync.service'

const getStoreValue = vi.fn()

const fakeWindowApi = {
  setStoreValue: vi.fn(),
  getStoreValue,
  deleteStoreValue: vi.fn(),
  setLayout: vi.fn(),
  closeWindow: vi.fn(),
  minimizeWindow: vi.fn(),
  onProtocolLink: vi.fn()
}

const fetchMock = vi.fn()

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  ;(window as unknown as { api: typeof fakeWindowApi }).api = fakeWindowApi
  getStoreValue.mockResolvedValue('jwt-token')
  fetchMock.mockReset()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const jsonResponse = (status: number, body: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  }) as unknown as Response

describe('URLs OAuth', () => {
  it('expose l’URL de connexion Google', () => {
    expect(getGoogleLoginUrl()).toMatch(/\/google\/login$/)
  })
})

describe('getGoogleStatus', () => {
  it('envoie les trois couches d’en-têtes de l’app', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { linked: true, calendarName: 'Perso' }))

    const status = await getGoogleStatus()

    expect(status.linked).toBe(true)
    expect(status.calendarName).toBe('Perso')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/google\/status$/)
    expect((init.headers as Record<string, string>)['X-App-Token']).toBeTruthy()
    expect((init.headers as Record<string, string>)['X-App-Version']).toBeTruthy()
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer jwt-token')
  })

  it('renvoie { linked: false } si le serveur répond en erreur', async () => {
    fetchMock.mockResolvedValue(jsonResponse(500, { error: 'boom' }))
    const status = await getGoogleStatus()
    expect(status).toEqual({ linked: false })
  })
})

describe('getGoogleCalendars', () => {
  it('renvoie la liste des calendriers', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, [
        { id: 'a@group.calendar.google.com', name: 'Perso', primary: true },
        { id: 'b@group.calendar.google.com', name: 'Travail' }
      ])
    )
    const calendars = await getGoogleCalendars()
    expect(calendars).toHaveLength(2)
    expect(calendars[0].primary).toBe(true)
  })

  it('lève une erreur si la liste échoue', async () => {
    fetchMock.mockResolvedValue(jsonResponse(403, { error: 'Google non lié' }))
    await expect(getGoogleCalendars()).rejects.toThrow()
  })
})

describe('selectGoogleCalendar', () => {
  it('envoie le calendrier choisi en JSON', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true }))

    await selectGoogleCalendar('cal-123', 'Perso')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/google\/select-calendar$/)
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json')
    expect(JSON.parse(String(init.body))).toEqual({ calendarId: 'cal-123', name: 'Perso' })
  })

  it('lève une erreur métier renvoyée par le serveur', async () => {
    fetchMock.mockResolvedValue(jsonResponse(400, { error: 'calendarId manquant' }))
    await expect(selectGoogleCalendar('', '')).rejects.toThrow('calendarId manquant')
  })
})

describe('Apple (CalDAV)', () => {
  it('connecte avec le mot de passe spécifique d’app', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true }))

    await connectApple('esiah@icloud.com', 'abcd-efgh-ijkl-mnop')

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(url).toMatch(/\/apple\/connect$/)
    expect(JSON.parse(String(init.body))).toEqual({
      username: 'esiah@icloud.com',
      password: 'abcd-efgh-ijkl-mnop'
    })
  })

  it('sélectionne un calendrier CalDAV par href', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { success: true }))

    await selectAppleCalendar('https://caldav.icloud.com/123/calendars/perso/', 'Perso')

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(String(init.body))).toEqual({
      href: 'https://caldav.icloud.com/123/calendars/perso/',
      name: 'Perso'
    })
  })

  it('relaie une erreur 401 (identifiants invalides)', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(401, {
        error: 'Identifiants iCloud invalides. Utilise un mot de passe spécifique d’app.'
      })
    )
    await expect(connectApple('x@icloud.com', 'mauvais')).rejects.toThrow('mot de passe spécifique')
  })
})
