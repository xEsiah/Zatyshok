import { createContext, useCallback, useContext, useMemo, useState, JSX, ReactNode } from 'react'
import { Localized } from '../data/localized'
import { Modal } from './Modal'

interface ModalOptions {
  title: Localized
  message: Localized
  type?: 'alert' | 'confirm'
  onConfirm?: () => void
  onCancel?: () => void
}

interface ModalContextType {
  showModal: (options: ModalOptions) => void
  hideModal: () => void
}

const ModalContext = createContext<ModalContextType | undefined>(undefined)

export function ModalProvider({ children }: { children: ReactNode }): JSX.Element {
  const [isOpen, setIsOpen] = useState(false)
  const [config, setConfig] = useState<ModalOptions>({
    title: '',
    message: '',
    type: 'alert'
  })

  // Identités stables : sinon les useEffect qui dépendent de showModal
  // (chargement de données) se rejouent à chaque ouverture/fermeture du modal,
  // provoquant une boucle de fetch → modal → fetch quand le backend est down.
  const showModal = useCallback((options: ModalOptions): void => {
    setConfig(options)
    setIsOpen(true)
  }, [])

  const hideModal = useCallback((): void => {
    setIsOpen(false)
  }, [])

  const handleConfirm = useCallback((): void => {
    if (config.onConfirm) config.onConfirm()
    setIsOpen(false)
  }, [config])

  const handleCancel = useCallback((): void => {
    if (config.onCancel) config.onCancel()
    setIsOpen(false)
  }, [config])

  const value = useMemo(() => ({ showModal, hideModal }), [showModal, hideModal])

  return (
    <ModalContext.Provider value={value}>
      {children}
      <Modal
        isOpen={isOpen}
        title={config.title}
        message={config.message}
        type={config.type}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    </ModalContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export const useModal = (): ModalContextType => {
  const context = useContext(ModalContext)
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider')
  }
  return context
}
