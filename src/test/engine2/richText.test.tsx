import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import RichText from '../../engine2/components/RichText'

const DATA_SHOWS = `- **Emotion:** Expectant anticipation dominant (55% of frames) with underlying detachment (16%), punctured by late micro-spikes of frustration reaching 89%.
- **Cognition:** Moderate to high working-memory effort (65.2% to 77.1%) paired with intact understanding (72%), reflecting active mental assembly under pressure.
- **Behavior:** Complete visual orientation toward the listener (attention 0.99) despite low voluntary interest (16%), backed by persistent brow tension (64% to 69.2%).
- **Narrative:** Verbal defense alternates between tactical self-justification ('when I was in the corner the team was performing much better') and dismissive brush-offs of opposing momentum ('just a lucky day').`

describe('RichText', () => {
  it('renders an Engine bullet list with bold labels, without Markdown markers', () => {
    const { container } = render(<RichText text={DATA_SHOWS} />)
    const items = container.querySelectorAll('ul > li')
    expect(items).toHaveLength(4)
    expect(items[0].querySelector('strong')?.textContent).toBe('Emotion:')
    expect(container.textContent).not.toMatch(/\*\*|^- /m)
    expect(items[3].textContent).toContain("('just a lucky day')")
  })

  it('keeps paragraphs, numbered lists, italics and code', () => {
    const { container } = render(<RichText text={'Intro line\nsame paragraph\n\n1. First\n2. *Second*\n\nUse `x` now'} />)
    const ps = container.querySelectorAll('p')
    expect(ps[0].textContent).toBe('Intro line same paragraph')
    expect(container.querySelectorAll('ol > li')).toHaveLength(2)
    expect(container.querySelector('em')?.textContent).toBe('Second')
    expect(container.querySelector('code')?.textContent).toBe('x')
  })

  it('leaves snake_case and stray asterisks as plain text', () => {
    const { container } = render(<RichText text={'Stress_intens rose 5 * 2 times'} />)
    expect(container.textContent).toBe('Stress_intens rose 5 * 2 times')
  })
})
