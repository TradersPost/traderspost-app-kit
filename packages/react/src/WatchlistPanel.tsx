import {
    type Account,
    type Instrument,
    isSameInstrument,
    type Watchlist,
} from '@traderspost/accounts'
import { changeText, priceText } from '@traderspost/accounts/text'
import { cn } from 'cn'
import { Button, CloseButton } from './Button.tsx'
import { WAY } from './looks.ts'
import { Pending } from './Pending.tsx'
import { SymbolPicker } from './SymbolPicker.tsx'
import { useStore } from './use-store.ts'

/** Ticks come faster than anyone reads. */
const DRAW_MS = 100

/** The symbols of a `Watchlist` with the price of each and its change today, a box to add one, and an × to take one away. */
export function WatchlistPanel({
    watchlist,
    account,
    find,
    chosen,
    onSymbol,
    className = '',
}: {
    watchlist: Watchlist
    /** Whose symbols the box offers. */
    account: Account
    /** `find` of a `SymbolSearch`. */
    find: (text: string, account: Account) => Promise<Instrument[]>
    /** The one that is charted. */
    chosen?: Pick<Instrument, 'symbol' | 'assetClass'>
    /** A click on one, as to show its chart. */
    onSymbol: (instrument: Instrument) => void
    className?: string
}) {
    useStore(watchlist, DRAW_MS)
    const { symbols } = watchlist

    return (
        <section
            aria-label="Watchlist"
            className={cn('tp-watchlist', className)}
        >
            <SymbolPicker
                isWide
                id="watchlist-symbol"
                label="Add a symbol"
                account={account}
                symbol=""
                find={find}
                onPick={one => watchlist.add(one)}
            />
            {symbols.length === 0 ? (
                <p className="tp-watchlist-none">
                    Add the symbols you want to keep an eye on.
                </p>
            ) : (
                <ul>
                    {symbols.map(one => (
                        <Row
                            key={`${one.assetClass} ${one.symbol}`}
                            one={one}
                            watchlist={watchlist}
                            isChosen={
                                chosen !== undefined &&
                                isSameInstrument(one, chosen)
                            }
                            onSymbol={onSymbol}
                        />
                    ))}
                </ul>
            )}
        </section>
    )
}

function Row({
    one,
    watchlist,
    isChosen,
    onSymbol,
}: {
    one: Instrument
    watchlist: Watchlist
    isChosen: boolean
    onSymbol: (instrument: Instrument) => void
}) {
    const price = watchlist.priceOf(one)
    const change = watchlist.changeOf(one)
    const isLoading = watchlist.isLoading(one)

    return (
        <li data-chosen={isChosen || undefined}>
            <span className="tp-watchlist-what">
                <Button
                    look="link"
                    // It stays where it is under the finger: the row it covers would be gone.
                    className="tp-watchlist-symbol tp:font-bold tp:text-foreground tp:no-underline tp:hover:no-underline tp:active:not-aria-[haspopup]:translate-none"
                    aria-current={isChosen || undefined}
                    onClick={() => onSymbol(one)}
                >
                    {one.symbol}
                </Button>
                <span className="tp-watchlist-about">
                    {one.about}
                    {watchlist.isDelayed(one) && ' (delayed)'}
                </span>
            </span>
            <span className="tp-watchlist-price">
                {price !== null ? (
                    <strong>{priceText(price)}</strong>
                ) : isLoading ? (
                    <Pending width="7ch" />
                ) : (
                    '–'
                )}
                <span
                    className={cn(WAY, 'tp-watchlist-change')}
                    data-way={change?.way}
                >
                    {price !== null && change !== null ? (
                        changeText({ ...change, price })
                    ) : isLoading ? (
                        <Pending width="11ch" />
                    ) : null}
                </span>
            </span>
            <CloseButton
                label={`Remove ${one.symbol}`}
                className="tp:m-0"
                onClick={() => watchlist.remove(one)}
            />
        </li>
    )
}
