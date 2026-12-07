import { describe, it, expect } from 'vitest'
import { hasIcon, iconOf, textOf } from './localized'

describe('textOf', () => {
  it('restitue une chaîne simple telle quelle', () => {
    expect(textOf('Bonjour')).toBe('Bonjour')
  })

  it('extrait le texte des entrées décorées', () => {
    expect(textOf({ text: 'Titre', icon: 'icons/user.png' })).toBe('Titre')
  })

  it('renvoie une chaîne vide pour null/undefined ou texte absent', () => {
    expect(textOf(null)).toBe('')
    expect(textOf(undefined)).toBe('')
    expect(textOf({ icon: 'icons/user.png' })).toBe('')
  })
})

describe('iconOf', () => {
  it('extrait l’icône des entrées décorées', () => {
    expect(iconOf({ text: 'Titre', icon: 'icons/user.png' })).toBe('icons/user.png')
  })

  it('renvoie undefined pour une chaîne simple ou null', () => {
    expect(iconOf('simple')).toBeUndefined()
    expect(iconOf(null)).toBeUndefined()
    expect(iconOf(undefined)).toBeUndefined()
  })
})

describe('hasIcon', () => {
  it('détecte la présence d’une icône', () => {
    expect(hasIcon({ text: 'Titre', icon: 'icons/user.png' })).toBe(true)
    expect(hasIcon('simple')).toBe(false)
  })
})
