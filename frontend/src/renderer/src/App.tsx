import { JSX, useState, useEffect, useCallback } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Login } from './components/Login'
import { ModalProvider, useModal } from './components/ModalContext'
import { UserProvider, useUser, Role } from './components/UserContext'
import { AppShell } from './components/AppShell'
import { T } from './components/T'
import { DashboardPage } from './pages/DashboardPage'
import { WritePage } from './pages/WritePage'
import { BudgetPage } from './pages/BudgetPage'
import { ProfilePage } from './pages/ProfilePage'

function AppContent(): JSX.Element {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false)
  const [isLoading, setIsLoading] = useState<boolean>(true)

  const { setUserRole, setUserId, setProfilePicture, setCurrentUsername, t } = useUser()
  const { showModal } = useModal()

  const loadSession = useCallback(async (): Promise<void> => {
    try {
      const token = await window.api.getStoreValue('user_token')
      const storedUserId = await window.api.getStoreValue('user_id')
      const storedRole = await window.api.getStoreValue('user_role')

      if (storedRole) {
        setUserRole(storedRole as Role)
        document.documentElement.setAttribute('data-theme', storedRole as string)
      }

      if (token && storedUserId) {
        const userId = Number(storedUserId)

        setUserId(String(userId))
        setCurrentUsername((await window.api.getStoreValue('username')) as string)

        const storedPdp = await window.api.getStoreValue('profile_picture')
        setProfilePicture(typeof storedPdp === 'string' ? storedPdp : null)

        setIsAuthenticated(true)
      } else {
        setIsAuthenticated(false)
      }
    } catch (error) {
      console.error('Erreur session:', error)
      setIsAuthenticated(false)
    } finally {
      setIsLoading(false)
    }
  }, [setUserRole, setUserId, setProfilePicture, setCurrentUsername])

  useEffect(() => {
    // Intentional session bootstrap: state is set after the async store reads resolve.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadSession()
  }, [loadSession])

  // Deep-links zatyshok://auth?token=... renvoyés par le callback OAuth Google.
  useEffect(() => {
    const unsubscribe = window.api.onProtocolLink((url) => {
      try {
        const parsed = new URL(url)
        if (parsed.host !== 'auth') return

        if (parsed.searchParams.get('pending') === '1') {
          showModal({
            title: t.login.modalWaitTitle,
            message: t.login.googlePendingMsg,
            type: 'alert'
          })
          return
        }

        const token = parsed.searchParams.get('token')
        const userId = parsed.searchParams.get('userId')
        if (!token || !userId) return

        window.api.setStoreValue('user_token', token)
        window.api.setStoreValue('user_id', userId)
        const username = parsed.searchParams.get('username')
        const role = parsed.searchParams.get('role')
        const profilePicture = parsed.searchParams.get('profilePicture')
        if (username) window.api.setStoreValue('username', username)
        if (role) window.api.setStoreValue('user_role', role)
        if (profilePicture) window.api.setStoreValue('profile_picture', profilePicture)

        loadSession()
      } catch {
        /* URL non conforme : ignorée */
      }
    })
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadSession, showModal])

  const handleLogout = (): void => {
    window.api.deleteStoreValue('user_token')
    window.api.deleteStoreValue('username')
    window.api.deleteStoreValue('user_id')
    window.api.deleteStoreValue('profile_picture')

    setIsAuthenticated(false)
    setUserId(null)
    setProfilePicture(null)
    setCurrentUsername(null)
  }

  if (isLoading) {
    return (
      <div className="w-full h-screen flex justify-center items-center bg-bg">
        <div className="bg-card rounded-card shadow-[8px_8px_16px_var(--shadow-dark),-8px_-8px_16px_var(--shadow-light)] border border-(--card-border) transition-all duration-300 w-[90vw] max-w-100 py-[5vh] px-[5vw] text-center">
          <h2>
            <T value={t?.app?.loading ?? 'Chargement...'} />
          </h2>
        </div>
      </div>
    )
  }

  if (!isAuthenticated || !t) {
    return <Login onLoginSuccess={loadSession} />
  }

  return (
    <HashRouter>
      <Routes>
        <Route element={<AppShell onLogout={handleLogout} />}>
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="write" element={<WritePage />} />
          <Route path="budget" element={<BudgetPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}

export default function App(): JSX.Element {
  return (
    <UserProvider>
      <ModalProvider>
        <AppContent />
      </ModalProvider>
    </UserProvider>
  )
}
