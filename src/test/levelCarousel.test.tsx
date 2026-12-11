import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import { useState } from 'react'
import LevelCarousel from '../engine2/components/LevelCarousel'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}))

const items = [1, 2, 3, 4, 5].map((l) => ({ pid: `p${l}`, name: `Pressure L${l} - Title ${l} - 1 Question` }))

function Harness({ initial = 'p1' }: { initial?: string }) {
  const [pid, setPid] = useState(initial)
  return (
    <>
      <span data-testid="selected">{pid}</span>
      <LevelCarousel items={items} selectedPid={pid} onChange={setPid} labelledBy="x" />
    </>
  )
}

const selected = () => screen.getByTestId('selected').textContent

describe('LevelCarousel', () => {
  afterEach(() => vi.useRealTimers())

  it('rotates with the arrow buttons and wraps around', () => {
    render(<Harness />)
    fireEvent.click(screen.getByLabelText('engine2.previousLevel'))
    expect(selected()).toBe('p5')
    fireEvent.click(screen.getByLabelText('engine2.nextLevel'))
    expect(selected()).toBe('p1')
  })

  it('rotates with the keyboard and the mouse wheel', () => {
    render(<Harness />)
    const listbox = screen.getByRole('listbox')
    fireEvent.keyDown(listbox, { key: 'ArrowDown' })
    expect(selected()).toBe('p2')
    fireEvent.wheel(listbox, { deltaY: 100 })
    expect(selected()).toBe('p3')
  })

  it('Random spins and lands on a different level', () => {
    vi.useFakeTimers()
    render(<Harness initial="p3" />)
    fireEvent.click(screen.getByText('engine2.randomLevel'))
    act(() => {
      vi.runAllTimers()
    })
    expect(selected()).not.toBe('p3')
    expect(screen.getByRole('listbox').getAttribute('aria-busy')).toBe('false')
  })
})
