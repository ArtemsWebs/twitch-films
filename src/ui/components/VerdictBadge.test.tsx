import { describe, expect, it } from 'vitest'
import { renderWithProviders } from '../test-utils'
import { VerdictBadge } from './VerdictBadge'

describe('VerdictBadge', () => {
  it('показывает вердикт словом, а не только цветом', () => {
    const { getByText } = renderWithProviders(<VerdictBadge tier="public-domain" />)
    expect(getByText('Public domain')).toBeTruthy()
  })

  it('рендерит все тиры без падения', () => {
    for (const tier of [
      'public-domain',
      'needs-check',
      'no-bans-recorded',
      'risk',
      'blocked',
    ] as const) {
      const { container } = renderWithProviders(<VerdictBadge tier={tier} />)
      expect(container.textContent?.trim().length).toBeGreaterThan(0)
    }
  })
})
