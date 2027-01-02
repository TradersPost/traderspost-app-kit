import type { Account, Instrument } from '@traderspost/accounts'
import type { Backtest } from '@traderspost/runner'
import { cn } from 'cn'
import { XIcon } from 'lucide-react'
import { Button } from './Button.tsx'
import { SymbolPicker } from './SymbolPicker.tsx'
import { useStore } from './use-store.ts'

/** More symbols that a test trades at the same time, with the money of the same account. */
export function OtherSymbols({
    test,
    account,
    find,
    className = '',
}: {
    test: Backtest
    /** Whose symbols are found. */
    account: Account
    /** `find` of a `SymbolSearch`. */
    find: (text: string, account: Account) => Promise<Instrument[]>
    className?: string
}) {
    useStore(test)
    const { ticker, others = [] } = test.plan

    return (
        <section aria-label="More symbols" className={cn(className)}>
            <SymbolPicker
                id="more-symbols"
                label="Add a symbol"
                account={account}
                symbol=""
                // One account cannot add up shares and contracts.
                find={async (typed, one) =>
                    (await find(typed, one)).filter(
                        ({ assetClass }) => assetClass === ticker.assetClass,
                    )
                }
                onPick={picked => {
                    const isThere = [ticker, ...others].some(
                        ({ symbol }) => symbol === picked.symbol,
                    )
                    if (!isThere) {
                        test.change({ others: [...others, picked] })
                    }
                }}
            />
            {others.length > 0 && (
                <ul className="tp-result-chips">
                    {others.map(({ symbol }) => (
                        <li key={symbol}>
                            <Button
                                size="small"
                                className="tp:rounded-full tp:border-link tp:font-normal"
                                aria-label={`Remove ${symbol}`}
                                onClick={() =>
                                    test.change({
                                        others: others.filter(
                                            one => one.symbol !== symbol,
                                        ),
                                    })
                                }
                            >
                                {symbol}
                                <XIcon className="tp:text-muted-foreground" />
                            </Button>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}
