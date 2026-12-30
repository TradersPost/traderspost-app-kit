import type { Account } from '@traderspost/accounts'
import {
    type FocusEvent,
    Fragment,
    type KeyboardEvent,
    useEffect,
    useId,
    useRef,
    useState,
} from 'react'
import { BrokerLogo } from './BrokerLogo.tsx'
import { CONNECT_PAGE } from './brokers.ts'

const MODES = [
    ['live', 'Live accounts'],
    ['paper', 'Paper accounts'],
] as const

/** The menu of the accounts, each with the logo of its broker. It works as a `<select>` does, which can show no pictures. */
export function AccountMenu({
    accounts,
    chosen,
    onChoose,
    name = 'Account',
}: {
    accounts: Account[]
    /** Null for a menu that adds an account: it shows its name in place of one. */
    chosen: Account | null
    onChoose: (account: Account) => void
    /** What the menu is called. */
    name?: string
}) {
    const id = useId()
    /** In the order they are shown. */
    const rows = MODES.flatMap(([mode]) =>
        accounts.filter(one => one.mode === mode),
    )
    /** The one the keyboard is at, or null while the menu is closed. */
    const [active, setActive] = useState<number | null>(null)
    const isOpen = active !== null
    const button = useRef<HTMLButtonElement>(null)
    useEffect(() => {
        if (active !== null) {
            document
                .getElementById(`${id}-${active}`)
                ?.scrollIntoView({ block: 'nearest' })
        }
    }, [active, id])

    const at = chosen === null ? -1 : rows.indexOf(chosen)
    const open = () => setActive(Math.max(at, 0))
    const close = () => setActive(null)
    const choose = (account: Account | undefined) => {
        close()
        if (account !== undefined && account !== chosen) {
            onChoose(account)
        }
    }
    /** The next account that starts with a letter. */
    const find = (letter: string) => {
        const from = (active ?? at) + 1
        const next = [...rows.keys()]
            .map(step => (from + step) % rows.length)
            .find(index =>
                rows[index]?.label
                    .toLowerCase()
                    .startsWith(letter.toLowerCase()),
            )
        if (next !== undefined) {
            setActive(next)
        }
    }
    const press = (event: KeyboardEvent) => {
        const { key } = event
        const last = rows.length - 1
        const moves: Record<string, number> = {
            ArrowDown: Math.min((active ?? 0) + 1, last),
            ArrowUp: Math.max((active ?? 0) - 1, 0),
            Home: 0,
            End: last,
        }
        const move = moves[key]
        if (move !== undefined) {
            event.preventDefault()
            isOpen ? setActive(move) : open()
        } else if (key === 'Enter' || key === ' ') {
            event.preventDefault()
            isOpen ? choose(rows[active]) : open()
        } else if (/^[\p{L}\p{N}]$/u.test(key) && !event.metaKey) {
            find(key)
        }
    }

    return (
        // biome-ignore lint/a11y/noStaticElementInteractions: it only closes the menu, for what is in it.
        <div
            className="tp-account"
            onBlur={({ currentTarget, relatedTarget }: FocusEvent) => {
                if (!currentTarget.contains(relatedTarget as Node | null)) {
                    close()
                }
            }}
            onKeyDown={event => {
                if (event.key === 'Escape' && isOpen) {
                    event.preventDefault()
                    close()
                    button.current?.focus()
                }
            }}
        >
            <span id={`${id}-label`} className="tp-hint">
                {name}
            </span>
            <button
                ref={button}
                type="button"
                role="combobox"
                className="tp-account-button"
                aria-labelledby={`${id}-label`}
                data-empty={chosen === null || undefined}
                aria-haspopup="listbox"
                aria-expanded={isOpen}
                aria-controls={`${id}-list`}
                aria-activedescendant={isOpen ? `${id}-${active}` : undefined}
                onClick={({ currentTarget }) => {
                    // Safari does not do that by itself.
                    currentTarget.focus()
                    isOpen ? close() : open()
                }}
                onKeyDown={press}
            >
                {chosen !== null && <BrokerLogo name={chosen.broker} />}
                <span className="tp-account-name">{chosen?.label ?? name}</span>
            </button>
            {isOpen && (
                // biome-ignore lint/a11y/noStaticElementInteractions: it only keeps the focus at the button, without which the menu closes.
                <div
                    className="tp-account-menu"
                    onMouseDown={event => event.preventDefault()}
                >
                    <div id={`${id}-list`} role="listbox" aria-label="Accounts">
                        {MODES.map(([mode, title]) => (
                            <Fragment key={mode}>
                                {rows.some(one => one.mode === mode) && (
                                    <div
                                        className="tp-account-title"
                                        role="presentation"
                                    >
                                        {title}
                                    </div>
                                )}
                                {rows.map(
                                    (one, index) =>
                                        one.mode === mode && (
                                            // biome-ignore lint/a11y/useFocusableInteractive lint/a11y/useKeyWithClickEvents: the focus and the keys stay at the button.
                                            <div
                                                key={one.key}
                                                id={`${id}-${index}`}
                                                className="tp-account-option"
                                                role="option"
                                                aria-selected={one === chosen}
                                                data-active={
                                                    index === active ||
                                                    undefined
                                                }
                                                onPointerMove={() =>
                                                    setActive(index)
                                                }
                                                onClick={() => choose(one)}
                                            >
                                                <BrokerLogo name={one.broker} />
                                                <span className="tp-account-name">
                                                    {one.label}
                                                </span>
                                            </div>
                                        ),
                                )}
                            </Fragment>
                        ))}
                    </div>
                    <a
                        className="tp-account-connect"
                        href={CONNECT_PAGE}
                        target="_blank"
                        rel="noreferrer"
                    >
                        Connect another broker
                    </a>
                </div>
            )}
        </div>
    )
}
