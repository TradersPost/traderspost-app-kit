import type { Instrument, OptionChain, StrikeRow } from '@traderspost/accounts'
import {
    awayText,
    chainText,
    contractText,
    expirationText,
    priceText,
    strikeText,
} from '@traderspost/accounts/text'
import type { OptionStrike, OptionType, OrderSide } from '@traderspost/sdk'
import { DialogTitle } from '@traderspost/ui/dialog'
import { cn } from 'cn'
import { Fragment, useEffect, useLayoutEffect, useRef } from 'react'
import { AccountLine } from './AccountLine.tsx'
import { Button, CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { HEADER, TITLE } from './looks.ts'
import { Pending } from './Pending.tsx'
import { useStore } from './use-store.ts'

/** The quotes of all strikes come at once, and none is read before the next. */
const DRAW_MS = 50

/** As many as there is room for while they are read. */
const SOME_DATES = [1, 2, 3, 4, 5, 6, 7]

type Pick = (contract: Instrument, side: OrderSide, price: string) => void

const DATES =
    'tp:-mx-5 tp:flex tp:flex-none tp:gap-1.5 tp:overflow-x-auto tp:px-5 tp:pt-0.5 tp:pb-3 tp:[scrollbar-color:var(--border)_transparent] tp:[scrollbar-width:thin]'
const DATE =
    'tp:relative tp:grid tp:min-w-19 tp:flex-none tp:rounded-lg tp:border tp:border-solid tp:border-border tp:px-3 tp:py-1.5 tp:text-center tp:whitespace-nowrap'

/** The option chain: choose an expiration, then a price to buy or sell a contract at. It has the prices of the stream for as long as it is there. */
export function ChainDialog({
    chain,
    price,
    onPick,
    onClose,
}: {
    chain: OptionChain
    /** Of the stock or the index now, or null while it is not known. */
    price: number | null
    /** `price` is as text, and empty while the contract has none. */
    onPick: Pick
    onClose: () => void
}) {
    useStore(chain)
    useEffect(() => chain.open(), [chain])
    const { ticker, account, dates, rows, hasMore, isLoading } = chain

    return (
        <Dialog
            id="chain"
            className="tp:flex tp:w-150 tp:flex-col tp:gap-0"
            isLight
            onClose={onClose}
        >
            <header className={HEADER}>
                <DialogTitle className={TITLE}>
                    {ticker.symbol} options
                </DialogTitle>
                <span>{price === null ? '' : priceText(price)}</span>
                <CloseButton label="Close the options" onClick={onClose} />
            </header>
            <AccountLine account={account} />
            {dates.length === 0 && isLoading && (
                <div className={DATES} aria-hidden="true">
                    {SOME_DATES.map(key => (
                        <div key={key} className={DATE}>
                            <b>
                                <Pending />
                            </b>
                            <span className="tp:text-[12px]">
                                <Pending />
                            </span>
                        </div>
                    ))}
                </div>
            )}
            {dates.length > 0 && (
                <div
                    className={DATES}
                    role="radiogroup"
                    aria-label="Expiration"
                >
                    {dates.map(({ expirationDate, daysToExpiration }) => (
                        <label
                            key={expirationDate}
                            className={cn(
                                DATE,
                                'tp:cursor-pointer tp:hover:not-has-checked:border-edge tp:has-checked:border-link tp:has-checked:bg-link/20 tp:has-focus-visible:outline-2 tp:has-focus-visible:outline-offset-1 tp:has-focus-visible:outline-link tp:has-focus-visible:outline-solid',
                            )}
                        >
                            <input
                                type="radio"
                                name="expiration"
                                value={expirationDate}
                                checked={expirationDate === chain.date}
                                onChange={() => chain.choose(expirationDate)}
                                className="tp:absolute tp:inset-0 tp:m-0 tp:cursor-pointer tp:opacity-0"
                            />
                            <b className="tp:font-semibold">
                                {expirationText(
                                    expirationDate,
                                    daysToExpiration,
                                )}
                            </b>
                            <span className="tp:text-[12px] tp:text-muted-foreground">
                                {awayText(daysToExpiration)}
                            </span>
                        </label>
                    ))}
                </div>
            )}
            {rows.length === 0 ? (
                <div id="chain-rows" className="tp-chain">
                    <p className="tp:m-0 tp:grid tp:h-full tp:place-items-center tp:p-6 tp:text-center tp:text-muted-foreground">
                        {chainText(chain)}
                    </p>
                </div>
            ) : (
                <Strikes
                    // Another date starts in the middle again.
                    key={rows[0]?.call.symbol}
                    chain={chain}
                    price={price}
                    onPick={onPick}
                />
            )}
            <footer className="tp:flex tp:items-center tp:justify-between tp:gap-4 tp:pt-3.5">
                <p className="tp:m-0 tp:text-[13px] tp:text-pretty tp:text-muted-foreground">
                    Choose an ask to buy or a bid to sell, and review the order
                    before it is sent. Shaded contracts are in the money.
                </p>
                {/* Its room stays, for the words beside it not to move. */}
                <Button
                    className={cn(
                        'tp:flex-none',
                        !(hasMore || isLoading) && 'tp:invisible',
                    )}
                    disabled={isLoading}
                    onClick={() => chain.showMore()}
                >
                    More strikes
                </Button>
            </footer>
        </Dialog>
    )
}

function Strikes({
    chain,
    price,
    onPick,
}: {
    chain: OptionChain
    price: number | null
    onPick: Pick
}) {
    const { rows, state, ticker, prices } = chain
    useStore(prices, DRAW_MS)
    const box = useRef<HTMLDivElement>(null)
    useLayoutEffect(() => {
        if (box.current !== null && rows.length > 0) {
            center(box.current)
        }
    }, [rows])
    // The price of the stock is a row between the strikes.
    const above =
        price === null ? null : rows.findIndex(({ strike }) => strike >= price)
    const now = price !== null && (
        <tr data-now>
            <td colSpan={5}>
                <span>
                    {ticker.symbol} {priceText(price)}
                </span>
            </td>
        </tr>
    )

    return (
        <div
            ref={box}
            id="chain-rows"
            className="tp-chain"
            inert={state === 'busy'}
        >
            <table>
                <thead>
                    <tr>
                        <th scope="colgroup" colSpan={2}>
                            Calls
                        </th>
                        <th />
                        <th scope="colgroup" colSpan={2}>
                            Puts
                        </th>
                    </tr>
                    <tr>
                        <th scope="col">Bid</th>
                        <th scope="col">Ask</th>
                        <th scope="col">Strike</th>
                        <th scope="col">Bid</th>
                        <th scope="col">Ask</th>
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, index) => (
                        <Fragment key={strikeText(row)}>
                            {index === above && now}
                            <Strike
                                chain={chain}
                                row={row}
                                price={price}
                                onPick={onPick}
                            />
                        </Fragment>
                    ))}
                    {above === -1 && now}
                </tbody>
            </table>
        </div>
    )
}

/** Scrolls to the strikes around the price, with a whole row at the top. */
function center(box: HTMLElement): void {
    const table = box.querySelector('table')
    const rows = [...(table?.tBodies[0]?.rows ?? [])]
    const middle =
        rows.find(row => 'now' in row.dataset) ??
        rows[Math.floor(rows.length / 2)]
    if (middle === undefined) {
        return
    }
    const headHeight = table?.tHead?.offsetHeight ?? 0
    const half = (box.clientHeight - headHeight) / 2
    const top = rows.find(row => middle.offsetTop - row.offsetTop <= half)
    box.scrollTop = (top?.offsetTop ?? 0) - headHeight
}

function Strike({
    chain,
    row,
    price,
    onPick,
}: {
    chain: OptionChain
    row: StrikeRow
    price: number | null
    onPick: Pick
}) {
    const { strike, call, put } = row
    const inMoney =
        price === null || strike === price
            ? undefined
            : strike < price
              ? 'call'
              : 'put'
    const cells = (contract: OptionStrike | undefined, type: OptionType) =>
        (['bid', 'ask'] as const).map(kind => (
            <td key={kind} data-in-money={type === inMoney || undefined}>
                {contract?.symbol != null && (
                    <PriceButton
                        chain={chain}
                        contract={contract}
                        type={type}
                        kind={kind}
                        onPick={onPick}
                    />
                )}
            </td>
        ))

    return (
        <tr>
            {cells(call, 'call')}
            <th scope="row">{strikeText(row)}</th>
            {cells(put, 'put')}
        </tr>
    )
}

/** The bid sells the contract and the ask buys it. */
function PriceButton({
    chain,
    contract,
    type,
    kind,
    onPick,
}: {
    chain: OptionChain
    contract: OptionStrike
    type: OptionType
    kind: 'bid' | 'ask'
    onPick: Pick
}) {
    const price = chain.prices.of(contract, kind)
    const side = kind === 'ask' ? 'buy' : 'sell'
    const about = contractText(chain, contract, type)

    return (
        <button
            type="button"
            data-side={price === null ? undefined : side}
            title={`${side === 'buy' ? 'Buy' : 'Sell'} ${about}`}
            onClick={() =>
                onPick(
                    {
                        symbol: contract.symbol ?? '',
                        assetClass:
                            chain.ticker.assetClass === 'index'
                                ? 'index_options'
                                : 'option',
                        about,
                    },
                    side,
                    price ?? '',
                )
            }
        >
            {price === null ? '–' : priceText(price)}
        </button>
    )
}
