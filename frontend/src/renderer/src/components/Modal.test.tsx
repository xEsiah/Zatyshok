import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('../data/icons', () => ({
  ICONS: {},
  iconSlug: (reference?: string) => reference?.replace(/^.*\//, '').replace(/\.png$/i, ''),
  iconSrc: () => undefined
}))

import { Modal } from './Modal'

afterEach(() => {
  cleanup()
})

describe('Modal (fermeture)', () => {
  it('se ferme avec Échap (annulation pour un confirm)', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()

    render(
      <Modal
        isOpen
        title="Titre"
        message="Message"
        type="confirm"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    )

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('se ferme en cliquant en dehors de la carte', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()

    render(
      <Modal
        isOpen
        title="Titre"
        message="Message"
        type="alert"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    )

    fireEvent.click(document.querySelector('.fixed.inset-0') as Element)
    expect(onCancel).toHaveBeenCalled()
  })

  it('ne ferme pas quand on clique dans la carte', () => {
    const onConfirm = vi.fn()
    const onCancel = vi.fn()

    render(
      <Modal
        isOpen
        title="Titre"
        message="Message"
        type="alert"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    )

    fireEvent.click(screen.getByText('Message'))
    expect(onCancel).not.toHaveBeenCalled()
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
