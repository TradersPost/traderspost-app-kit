import { type Account, type Instrument, SymbolBox } from '@traderspost/accounts'
import { CLASS_NAMES } from '@traderspost/accounts/text'
import { Input } from '@traderspost/ui/input'
import { cn } from 'cn'
import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { HINT, TOUCH } from './looks.ts'
import { useStore } from './use-store.ts'

/**
 * The symbol box: suggestions while typing, and the asset class comes with the one picked. It looks as the combobox of `@traderspost/ui`, but what it does is in
 * `SymbolBox`: Enter never takes a suggestion for what was typed before, which would be another symbol.
 */
export function SymbolPicker({
    account,
    symbol,
    find,
    onPick,
    label = 'Symbol',
    id = 'symbol',
    isWide = false,
}: {
    account: Account
    /** What the box shows, or empty for one that adds a symbol to something. */
    symbol: string
    /** What it is for, for a screen reader, and as its placeholder when it is empty. */
    label?: string
    /** Its own on the page, for a second one. */
    id?: string
    /** As wide as what it is in, and its suggestions too. */
    isWide?: boolean
    /** `find` of a `SymbolSearch`. */
    find: (text: string, account: Account) => Promise<Instrument[]>
    onPick: (row: Instrument) => void
}) {
    const [box] = useState(() => new SymbolBox(account, find))
    useStore(box)
    const { typed, rows, active } = box
    const input = useRef<HTMLInputElement>(null)
    const list = useRef<HTMLDivElement>(null)
    useEffect(() => {
        box.account = account
        box.find = find
    }, [box, account, find])
    useEffect(() => {
        if (rows !== null) {
            list.current?.children[active]?.scrollIntoView({ block: 'nearest' })
        }
    }, [rows, active])
    useEffect(() => () => box.close(), [box])

    const pick = (row: Instrument) => {
        input.current?.blur()
        onPick(row)
    }
    const press = async (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            input.current?.blur()
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault()
            box.move(event.key === 'ArrowDown' ? 1 : -1)
        } else if (event.key === 'Enter') {
            event.preventDefault()
            const row = await box.take(symbol)
            if (row !== null) {
                pick(row)
            }
        }
    }

    return (
        <div className="tp-symbols" data-wide={isWide || undefined}>
            <label htmlFor={id} className={HINT}>
                {label}
            </label>
            <Input
                ref={input}
                className={cn(
                    'tp:uppercase',
                    isWide
                        ? 'tp:font-bold tp:placeholder:font-normal tp:placeholder:normal-case'
                        : 'tp:w-[10em] tp:text-[16px] tp:font-bold tp:max-phone:w-[9em]',
                    TOUCH,
                )}
                type="text"
                id={id}
                role="combobox"
                aria-expanded={rows !== null}
                aria-controls={`${id}-suggestions`}
                aria-autocomplete="list"
                aria-activedescendant={
                    rows === null ? undefined : `${id}-suggestion-${active}`
                }
                autoComplete="off"
                spellCheck={false}
                placeholder={symbol === '' ? label : 'Search symbols'}
                value={typed ?? symbol}
                onChange={({ target }) => box.type(target.value)}
                onFocus={({ target }) => {
                    target.select()
                    box.open()
                }}
                onBlur={() => box.close()}
                onKeyDown={press}
            />
            {rows !== null && (
                <div
                    ref={list}
                    id={`${id}-suggestions`}
                    className="tp-symbols-list tp:overflow-y-auto tp:rounded-lg tp:bg-popover tp:p-1 tp:text-popover-foreground tp:shadow-md tp:ring-1 tp:ring-foreground/10"
                    role="listbox"
                    aria-label="Symbols"
                    // The box keeps the focus: without it the list closes.
                    onMouseDown={event => event.preventDefault()}
                >
                    {rows.map((row, index) => (
                        <Suggestion
                            key={`${row.symbol} ${row.assetClass}`}
                            id={`${id}-suggestion-${index}`}
                            row={row}
                            isActive={index === active}
                            onClick={() => pick(row)}
                        />
                    ))}
                    {rows.length === 0 && (
                        <div className="tp:px-2 tp:py-1.5 tp:text-muted-foreground">
                            Nothing in {account.label} starts with “
                            {typed?.trim()}”. Another account may have it.
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

const Suggestion = ({
    id,
    row: { symbol, root, about, assetClass },
    isActive,
    onClick,
}: {
    id: string
    row: Instrument
    isActive: boolean
    onClick: () => void
}) => (
    // biome-ignore lint/a11y/useFocusableInteractive lint/a11y/useKeyWithClickEvents: the focus and the keys stay in the box.
    <div
        id={id}
        className="tp:flex tp:cursor-pointer tp:items-baseline tp:gap-2 tp:rounded-md tp:px-2 tp:py-1.75 tp:text-muted-foreground tp:hover:bg-accent tp:aria-selected:bg-accent"
        role="option"
        aria-selected={isActive}
        onClick={onClick}
    >
        <span className="tp:font-bold tp:whitespace-nowrap tp:text-foreground">
            {symbol}
        </span>
        <span className="tp:flex-1 tp:truncate">
            {root ? `${root}: ${about}` : about}
        </span>
        <span className="tp:text-[12px] tp:whitespace-nowrap">
            {CLASS_NAMES[assetClass] ?? assetClass}
        </span>
    </div>
)
