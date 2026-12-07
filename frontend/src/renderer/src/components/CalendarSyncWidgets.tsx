import { JSX, useCallback, useEffect, useState } from 'react'
import { api, ProviderCalendar, ProviderStatus } from '../services'
import { textOf } from '../data/localized'
import { useUser } from './UserContext'
import { useModal } from './ModalContext'
import { Icon } from './Icon'
import { T } from './T'
import { Dropdown } from './ui/Dropdown'

const formatLastSync = (iso: string | null | undefined, never: string): string => {
  if (!iso) return never
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return never
  return d.toLocaleString()
}

const inputClass =
  'w-full bg-(--field-bg) border-0 px-3 py-1.5 rounded-xl text-profond shadow-[inset_3px_3px_6px_var(--shadow-dark),inset_-3px_-3px_6px_var(--shadow-light)] outline-hidden box-border text-[0.85rem]'

const smallBtnClass =
  'border-0 rounded-xl px-3 py-1.5 font-semibold cursor-pointer bg-lilas text-white! shadow-[inset_4px_4px_8px_rgba(0,0,0,0.15)] hover:brightness-115 disabled:opacity-60 disabled:cursor-wait'

/* ------------------------------ Google ------------------------------ */

export function GoogleCalendarWidget(): JSX.Element {
  const { t } = useUser()
  const { showModal } = useModal()

  const [status, setStatus] = useState<ProviderStatus | null>(null)
  const [calendars, setCalendars] = useState<ProviderCalendar[]>([])
  const [busy, setBusy] = useState<string | null>(null)

  const fetchStatus = useCallback(async (): Promise<void> => {
    try {
      setStatus(await api.getGoogleStatus())
    } catch {
      /* statut indisponible : on garde l'état précédent */
    }
  }, [])

  const loadCalendars = useCallback(async (): Promise<void> => {
    setBusy('calendars')
    try {
      setCalendars(await api.getGoogleCalendars())
    } catch (err) {
      showModal({
        title: t.login.modalErrorTitle,
        message: err instanceof Error ? err.message : t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      setBusy(null)
    }
  }, [showModal, t.login])

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchStatus()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchStatus])

  // Rafraîchit l'état pour détecter une révocation côté fournisseur.
  useEffect(() => {
    const id = setInterval(() => void fetchStatus(), 60_000)
    return () => clearInterval(id)
  }, [fetchStatus])

  // Retour du navigateur après la liaison Google.
  useEffect(() => {
    const unsubscribe = window.api.onProtocolLink((url) => {
      try {
        if (new URL(url).host !== 'google-auth-success') return
        showModal({
          title: t.integrations.googleSection,
          message: t.integrations.googleLinkSuccess,
          type: 'alert'
        })
        void fetchStatus()
      } catch {
        /* ignorée */
      }
    })
    return unsubscribe
  }, [fetchStatus, showModal, t.integrations])

  // Lié mais aucun calendrier choisi : on charge la liste automatiquement.
  useEffect(() => {
    if (status?.linked && !status.calendarId && calendars.length === 0 && busy === null) {
      const timer = setTimeout(() => {
        void loadCalendars()
      }, 0)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [status, calendars.length, busy, loadCalendars])

  const selectCalendar = async (calendarId: string): Promise<void> => {
    if (!calendarId) return
    const cal = calendars.find((c) => c.id === calendarId)
    setBusy('select')
    try {
      const res = await api.selectGoogleCalendar(calendarId, cal?.name ?? calendarId)
      if (res.warning) {
        showModal({ title: t.login.modalOops, message: res.warning, type: 'alert' })
      }
      await fetchStatus()
    } catch (err) {
      showModal({
        title: t.login.modalErrorTitle,
        message: err instanceof Error ? err.message : t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      setBusy(null)
    }
  }

  const syncNow = async (): Promise<void> => {
    setBusy('sync')
    try {
      await api.syncGoogleNow()
    } catch {
      showModal({
        title: t.login.modalErrorTitle,
        message: t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      await fetchStatus()
      setBusy(null)
    }
  }

  const disconnect = async (): Promise<void> => {
    setBusy('disconnect')
    try {
      await api.disconnectGoogle()
      setCalendars([])
      await fetchStatus()
    } catch {
      showModal({
        title: t.login.modalErrorTitle,
        message: t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      setBusy(null)
    }
  }

  if (!status?.linked || status.authError) {
    return (
      <div className="flex flex-col items-center gap-2 w-full">
        {status?.authError && (
          <small className="text-[0.75rem] text-rose">
            {textOf(t.integrations.authErrorGoogle)}
          </small>
        )}
        <button
          className="w-full text-[0.8rem] rounded-[20px] bg-lilas-doux border-0 text-white py-1.5 cursor-pointer hover:brightness-110"
          onClick={() => window.open(api.getGoogleLinkUrl(), '_blank')}
        >
          {t.integrations.connectGoogle}
        </button>
      </div>
    )
  }

  if (!status.calendarId) {
    return (
      <div className="flex flex-col items-center gap-2 w-full">
        <div className="text-[0.8rem] opacity-80 truncate max-w-full">{status.email ?? ''}</div>
        <div className="flex gap-2 w-full">
          <Dropdown
            options={calendars.map((c) => ({
              value: c.id ?? '',
              label: c.primary ? `${c.name} (principal)` : c.name
            }))}
            value=""
            onChange={(v) => void selectCalendar(v)}
            placeholder={busy === 'calendars' ? '...' : textOf(t.integrations.chooseCalendar)}
            disabled={busy === 'calendars'}
            size="compact"
            className="flex-1"
          />
          <button
            className="border-0 rounded-lg px-2.5 bg-card text-lilas-doux cursor-pointer shadow-[3px_3px_6px_var(--shadow-dark),-3px_-3px_6px_var(--shadow-light)]"
            onClick={() => void loadCalendars()}
            disabled={busy === 'calendars'}
          >
            <Icon name="refresh" size={16} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div className="font-bold text-[1.1rem] text-lilas truncate max-w-full">
        {status.calendarName ?? status.calendarId}
      </div>
      <small className="text-[0.75rem] opacity-70">
        {textOf(t.integrations.lastSync)}:{' '}
        {formatLastSync(status.lastSync, textOf(t.integrations.never))}
      </small>
      <div className="flex gap-2.5 justify-center">
        <button className={smallBtnClass} onClick={() => void syncNow()} disabled={busy === 'sync'}>
          {t.integrations.syncNow}
        </button>
        <button
          className="border-0 rounded-xl px-3 py-1.5 font-semibold cursor-pointer bg-rose text-white shadow-[4px_4px_8px_var(--shadow-dark),-4px_-4px_8px_var(--shadow-light)] hover:brightness-110 disabled:opacity-60 disabled:cursor-wait"
          onClick={() => void disconnect()}
          disabled={busy === 'disconnect'}
        >
          {t.integrations.disconnect}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------ Apple ------------------------------- */

export function AppleCalendarWidget(): JSX.Element {
  const { t } = useUser()
  const { showModal } = useModal()

  const [status, setStatus] = useState<ProviderStatus | null>(null)
  const [calendars, setCalendars] = useState<ProviderCalendar[]>([])
  const [appleId, setAppleId] = useState('')
  const [applePassword, setApplePassword] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)

  const fetchStatus = useCallback(async (): Promise<void> => {
    try {
      setStatus(await api.getAppleStatus())
    } catch {
      /* statut indisponible */
    }
  }, [])

  const loadCalendars = useCallback(async (): Promise<void> => {
    setBusy('calendars')
    try {
      setCalendars(await api.getAppleCalendars())
    } catch (err) {
      showModal({
        title: t.login.modalErrorTitle,
        message: err instanceof Error ? err.message : t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      setBusy(null)
    }
  }, [showModal, t.login])

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchStatus()
    }, 0)
    return () => clearTimeout(timer)
  }, [fetchStatus])

  // Rafraîchit l'état pour détecter une révocation côté fournisseur.
  useEffect(() => {
    const id = setInterval(() => void fetchStatus(), 60_000)
    return () => clearInterval(id)
  }, [fetchStatus])

  useEffect(() => {
    if (status?.linked && !status.calendarName && calendars.length === 0 && busy === null) {
      const timer = setTimeout(() => {
        void loadCalendars()
      }, 0)
      return () => clearTimeout(timer)
    }
    return undefined
  }, [status, calendars.length, busy, loadCalendars])

  const connect = async (): Promise<void> => {
    if (!appleId.trim() || !applePassword.trim()) return
    setBusy('connect')
    try {
      await api.connectApple(appleId.trim(), applePassword)
      setApplePassword('')
      await fetchStatus()
      showModal({
        title: t.integrations.appleSection,
        message: t.integrations.appleLinkSuccess,
        type: 'alert'
      })
    } catch (err) {
      showModal({
        title: t.login.modalErrorTitle,
        message: err instanceof Error ? err.message : t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      setBusy(null)
    }
  }

  const selectCalendar = async (href: string): Promise<void> => {
    if (!href) return
    const cal = calendars.find((c) => c.href === href)
    setBusy('select')
    try {
      const res = await api.selectAppleCalendar(href, cal?.name ?? href)
      if (res.warning) {
        showModal({ title: t.login.modalOops, message: res.warning, type: 'alert' })
      }
      await fetchStatus()
    } catch (err) {
      showModal({
        title: t.login.modalErrorTitle,
        message: err instanceof Error ? err.message : t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      setBusy(null)
    }
  }

  const syncNow = async (): Promise<void> => {
    setBusy('sync')
    try {
      await api.syncAppleNow()
    } catch {
      showModal({
        title: t.login.modalErrorTitle,
        message: t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      await fetchStatus()
      setBusy(null)
    }
  }

  const disconnect = async (): Promise<void> => {
    setBusy('disconnect')
    try {
      await api.disconnectApple()
      setCalendars([])
      await fetchStatus()
    } catch {
      showModal({
        title: t.login.modalErrorTitle,
        message: t.login.modalErrorUnexpected,
        type: 'alert'
      })
    } finally {
      setBusy(null)
    }
  }

  if (!status?.linked || status.authError) {
    return (
      <div className="flex flex-col items-center gap-2 w-full">
        {status?.authError && (
          <small className="text-[0.75rem] text-rose">
            {textOf(t.integrations.authErrorApple)}
          </small>
        )}
        <input
          type="email"
          className={inputClass}
          placeholder={textOf(t.integrations.appleId)}
          value={appleId}
          onChange={(e) => setAppleId(e.target.value)}
        />
        <input
          type="password"
          className={inputClass}
          placeholder={textOf(t.integrations.appPassword)}
          value={applePassword}
          onChange={(e) => setApplePassword(e.target.value)}
        />
        <button
          className="w-full text-[0.8rem] rounded-[20px] bg-lilas-doux border-0 text-white py-1.5 cursor-pointer hover:brightness-110 disabled:opacity-60 disabled:cursor-wait"
          onClick={() => void connect()}
          disabled={busy === 'connect' || !appleId.trim() || !applePassword.trim()}
        >
          {t.integrations.connectApple}
        </button>
        <button
          type="button"
          className="flex items-center gap-1.5 bg-transparent border-0 text-[0.75rem] text-lilas-doux cursor-pointer opacity-80 hover:opacity-100"
          onClick={() => setHelpOpen(true)}
        >
          <Icon name="thought-bubble" size={15} />
          {textOf(t.integrations.appleHelpTitle)}
        </button>

        {helpOpen && (
          <div
            className="fixed inset-0 z-990 flex items-start justify-end bg-[rgba(70,47,95,0.35)] p-[75px_24px_24px_24px] backdrop-blur-[3px]"
            onClick={() => setHelpOpen(false)}
          >
            <div
              className="bg-card rounded-(--radius-bento) shadow-[8px_8px_16px_var(--shadow-dark),-8px_-8px_16px_var(--shadow-light)] border border-(--card-border) transition-all duration-300 box-border flex max-h-[75vh] w-80 flex-col p-5 animate-[notifSlide_0.25s_ease-out]"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="m-0 text-[0.95rem] text-lilas">
                  <T value={t.integrations.appleHelpTitle} />
                </h3>
                <button
                  className="flex h-8.75 w-8.75 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent shadow-[3px_3px_6px_var(--shadow-dark),-3px_-3px_6px_var(--shadow-light)] hover:-translate-y-px hover:text-profond hover:shadow-[6px_6px_12px_var(--shadow-dark)]"
                  onClick={() => setHelpOpen(false)}
                >
                  <Icon name="close" size={18} />
                </button>
              </div>
              <p className="m-0 text-[0.85rem] leading-normal opacity-80">
                {textOf(t.integrations.appleHelpText)}
              </p>
              <button
                className="mt-4 border-0 rounded-xl px-4 py-2.5 font-semibold cursor-pointer bg-lilas text-white! shadow-[inset_4px_4px_8px_rgba(0,0,0,0.15)] hover:brightness-115"
                onClick={() => window.open('https://account.apple.com', '_blank')}
              >
                {textOf(t.integrations.appleHelpLink)}
              </button>
            </div>
          </div>
        )}
      </div>
    )
  }

  if (!status.calendarName) {
    return (
      <div className="flex flex-col items-center gap-2 w-full">
        <div className="text-[0.8rem] opacity-80 truncate max-w-full">{status.username ?? ''}</div>
        <div className="flex gap-2 w-full">
          <Dropdown
            options={calendars.map((c) => ({ value: c.href ?? '', label: c.name }))}
            value=""
            onChange={(v) => void selectCalendar(v)}
            placeholder={busy === 'calendars' ? '...' : textOf(t.integrations.chooseCalendar)}
            disabled={busy === 'calendars'}
            size="compact"
            className="flex-1"
          />
          <button
            className="border-0 rounded-lg px-2.5 bg-card text-lilas-doux cursor-pointer shadow-[3px_3px_6px_var(--shadow-dark),-3px_-3px_6px_var(--shadow-light)]"
            onClick={() => void loadCalendars()}
            disabled={busy === 'calendars'}
          >
            <Icon name="refresh" size={16} />
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      <div className="font-bold text-[1.1rem] text-lilas truncate max-w-full">
        {status.calendarName}
      </div>
      <small className="text-[0.75rem] opacity-70">
        {textOf(t.integrations.lastSync)}:{' '}
        {formatLastSync(status.lastSync, textOf(t.integrations.never))}
      </small>
      <div className="flex gap-2.5 justify-center">
        <button className={smallBtnClass} onClick={() => void syncNow()} disabled={busy === 'sync'}>
          {t.integrations.syncNow}
        </button>
        <button
          className="border-0 rounded-xl px-3 py-1.5 font-semibold cursor-pointer bg-rose text-white shadow-[4px_4px_8px_var(--shadow-dark),-4px_-4px_8px_var(--shadow-light)] hover:brightness-110 disabled:opacity-60 disabled:cursor-wait"
          onClick={() => void disconnect()}
          disabled={busy === 'disconnect'}
        >
          {t.integrations.disconnect}
        </button>
      </div>
    </div>
  )
}
