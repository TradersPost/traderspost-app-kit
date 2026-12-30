// @vitest-environment jsdom
import { fireEvent, render } from '@testing-library/react'
import { expect, test } from 'vitest'
import { BrokerLogo } from '../src/BrokerLogo.tsx'

test('takes a logo from TradersPost, or the first letter when it has none', () => {
    const { container, rerender } = render(
        <BrokerLogo name="My Funded Futures" />,
    )
    const logo = () => container.querySelector('img')
    expect(logo()?.src).toMatch(/\/images\/icons\/My%20Funded%20Futures\.svg$/)

    fireEvent.error(logo() as HTMLImageElement)
    expect(logo()).toBeNull()
    expect(container.textContent).toBe('M')

    rerender(<BrokerLogo name="Topstep" />)
    expect(logo()?.src).toMatch(/\/Topstep\.svg$/)
})
