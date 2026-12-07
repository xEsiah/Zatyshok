import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

// Les icônes sont des PNG globés par Vite : on les neutralise pour le test.
vi.mock('../data/icons', () => ({
  ICONS: {},
  iconSlug: (reference?: string) => reference?.replace(/^.*\//, '').replace(/\.png$/i, ''),
  iconSrc: () => undefined
}))

import { T } from './T'

describe('T (rendu localisé)', () => {
  it('affiche une chaîne simple', () => {
    render(<T value="Connexion" />)
    expect(screen.getByText('Connexion')).toBeTruthy()
  })

  it('affiche le texte d’une entrée décorée (icône ignorée si indisponible)', () => {
    render(<T value={{ text: 'Bienvenue', icon: 'icons/user.png' }} />)
    expect(screen.getByText('Bienvenue')).toBeTruthy()
  })

  it('ne rend rien pour une valeur absente', () => {
    const { container } = render(<T value={null} />)
    expect(container.textContent).toBe('')
  })
})
