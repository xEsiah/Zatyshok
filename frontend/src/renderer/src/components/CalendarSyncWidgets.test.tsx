import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

vi.mock('../data/icons', () => ({
  ICONS: {},
  iconSlug: (reference?: string) => reference?.replace(/^.*\//, '').replace(/\.png$/i, ''),
  iconSrc: () => undefined
}))

import { UserProvider } from './UserContext'
import { ModalProvider } from './ModalContext'
import { AppleCalendarWidget, GoogleCalendarWidget } from './CalendarSyncWidgets'

const fetchMock = vi.fn()
const openMock = vi.fn()

const jsonResponse = (status: number, body: unknown): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body
  }) as unknown as Response

beforeEach(() => {
  vi.stubGlobal('fetch', fetchMock)
  vi.stubGlobal('open', openMock)
  ;(window as unknown as { api: unknown }).api = {
    getStoreValue: vi.fn().mockResolvedValue(null),
    setStoreValue: vi.fn(),
    deleteStoreValue: vi.fn(),
    setLayout: vi.fn(),
    closeWindow: vi.fn(),
    minimizeWindow: vi.fn(),
    onProtocolLink: vi.fn(() => () => undefined)
  }
  fetchMock.mockReset()
  openMock.mockReset()
})

afterEach(() => {
  cleanup()
})

const renderWidget = (widget: React.ReactNode): void => {
  render(
    <UserProvider>
      <ModalProvider>{widget}</ModalProvider>
    </UserProvider>
  )
}

describe('GoogleCalendarWidget', () => {
  it('propose la liaison Google quand aucun compte n’est lié', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { linked: false }))

    renderWidget(<GoogleCalendarWidget />)

    const button = await screen.findByText('Connect Google')
    fireEvent.click(button)

    expect(openMock).toHaveBeenCalledWith('http://localhost:3000/google/link', '_blank')
  })

  it('affiche le calendrier choisi, la dernière synchro et les actions', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, {
        linked: true,
        calendarId: 'cal-123',
        calendarName: 'Perso',
        lastSync: null
      })
    )

    renderWidget(<GoogleCalendarWidget />)

    expect(await screen.findByText('Perso')).toBeTruthy()
    expect(screen.getByText(/Last sync/)).toBeTruthy()
    expect(screen.getByText('Sync now')).toBeTruthy()
    expect(screen.getByText('Disconnect')).toBeTruthy()
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(String(fetchMock.mock.calls[0][0])).toContain('/google/status')
  })
})

describe('AppleCalendarWidget', () => {
  it('connecte iCloud avec le formulaire intégré au widget', async () => {
    fetchMock.mockImplementation((url: unknown) => {
      const u = String(url)
      if (u.includes('/apple/connect')) {
        return Promise.resolve(jsonResponse(200, { success: true }))
      }
      if (u.includes('/apple/status')) {
        return Promise.resolve(jsonResponse(200, { linked: false }))
      }
      return Promise.resolve(jsonResponse(500, { error: 'inattendu' }))
    })

    renderWidget(<AppleCalendarWidget />)

    const appleId = (await screen.findByPlaceholderText('Apple ID (email)')) as HTMLInputElement
    const password = screen.getByPlaceholderText('App-specific password') as HTMLInputElement
    const connect = screen.getByText('Connect iCloud') as HTMLButtonElement

    expect(connect.disabled).toBe(true)

    fireEvent.change(appleId, { target: { value: 'esiah@icloud.com' } })
    fireEvent.change(password, { target: { value: 'abcd-efgh-ijkl-mnop' } })
    expect(connect.disabled).toBe(false)

    fireEvent.click(connect)

    await waitFor(() => {
      const call = fetchMock.mock.calls.find((c) => String(c[0]).includes('/apple/connect'))
      expect(call).toBeTruthy()
      const body = JSON.parse(String((call as [string, RequestInit])[1].body))
      expect(body).toEqual({
        username: 'esiah@icloud.com',
        password: 'abcd-efgh-ijkl-mnop'
      })
    })

    expect(await screen.findByText('iCloud is linked! Choose your calendar below.')).toBeTruthy()
  })

  it('affiche la bulle d’aide du mot de passe spécifique', async () => {
    fetchMock.mockResolvedValue(jsonResponse(200, { linked: false }))

    renderWidget(<AppleCalendarWidget />)

    const helpButton = await screen.findByText("What's an app-specific password?")
    fireEvent.click(helpButton)

    expect(await screen.findByText(/generate an app-specific password/i)).toBeTruthy()
    expect(screen.getByText('Open account.apple.com')).toBeTruthy()
  })

  it('propose de se reconnecter quand l’accès Apple a été révoqué', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { linked: true, calendarName: 'Travail', authError: true })
    )

    renderWidget(<AppleCalendarWidget />)

    expect(await screen.findByText(/Apple access was revoked/i)).toBeTruthy()
    expect(screen.getByText('Connect iCloud')).toBeTruthy()
  })
})

describe('GoogleCalendarWidget — accès révoqué', () => {
  it('réaffiche le bouton de liaison quand Google a été révoqué', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(200, { linked: true, calendarName: 'Perso', authError: true })
    )

    renderWidget(<GoogleCalendarWidget />)

    expect(await screen.findByText(/Google access was revoked/i)).toBeTruthy()
    expect(screen.getByText('Connect Google')).toBeTruthy()
  })
})
