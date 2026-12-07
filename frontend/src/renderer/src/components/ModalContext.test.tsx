import { afterEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { ModalProvider, useModal } from './ModalContext'

afterEach(() => {
  cleanup()
})

describe('ModalProvider', () => {
  it('garde une identité stable pour showModal quand le modal s’ouvre', () => {
    const { result } = renderHook(() => useModal(), { wrapper: ModalProvider })

    const first = result.current.showModal

    act(() => {
      result.current.showModal({ title: 'Erreur', message: 'Backend down', type: 'alert' })
    })

    // Sans identité stable, les useEffect qui dépendent de showModal bouclent.
    expect(result.current.showModal).toBe(first)
  })
})
