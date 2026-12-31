import type { Account } from '@traderspost/accounts'
import { plural } from '@traderspost/accounts/text'
import type { Results } from '@traderspost/analytics'
import { qualityTexts } from '@traderspost/analytics/text'
import { cx } from './looks.ts'
import { useStore } from './use-store.ts'

/** What is missing from the numbers, or nothing when all is known. Have it on every page that shows them. */
export function QualityNote({
    results,
    accounts = [],
    className = '',
}: {
    results: Results
    /** For their names. */
    accounts?: Account[]
    className?: string
}) {
    useStore(results)
    const quality = results.summary.now?.dataQuality
    if (quality === undefined) {
        return null
    }
    const { account } = results.filters
    const modes = new Set(quality.connections.map(({ mode }) => mode))
    const texts = [
        ...(account === null && modes.size > 1
            ? [
                  'Real money and paper are together here. Choose an account to see them apart.',
              ]
            : []),
        ...qualityTexts(quality, accounts),
    ]
    if (texts.length === 0) {
        return null
    }

    return (
        <details className={cx('tp-quality', className)}>
            <summary>
                {plural(texts.length, 'thing')} to know about these numbers
            </summary>
            <ul>
                {texts.map(text => (
                    <li key={text}>{text}</li>
                ))}
            </ul>
        </details>
    )
}
