import type { Account, Instrument } from '@traderspost/accounts'
import type { ChartTools } from '@traderspost/chart'
import { useEffect, useId } from 'react'
import { CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { cx, HEADER, PART, ROW, TITLE } from './looks.ts'
import { SymbolPicker } from './SymbolPicker.tsx'
import { useStore } from './use-store.ts'

const BOX = 'compare-symbol'

/** Draws other symbols on a chart as lines, to see which did better. */
export function CompareDialog({
    tools,
    account,
    find,
    onClose,
}: {
    /** `tools` of the chart. */
    tools: ChartTools
    /** Whose symbols the box offers. */
    account: Account
    /** `find` of a `SymbolSearch`. */
    find: (text: string, account: Account) => Promise<Instrument[]>
    onClose: () => void
}) {
    useStore(tools)
    const id = useId()
    // Not the ×, which would be the first.
    useEffect(() => document.getElementById(BOX)?.focus(), [])

    return (
        <Dialog
            isLight
            aria-labelledby={id}
            // The suggestions are below the box, and need the room.
            className="tp-compare tp:min-h-90 tp:max-w-100"
            onClose={onClose}
        >
            <header className={cx(HEADER, 'tp:mb-3')}>
                <h2 id={id} className={TITLE}>
                    Compare
                </h2>
                <CloseButton label="Close the comparison" onClick={onClose} />
            </header>
            <SymbolPicker
                id={BOX}
                label="Add a symbol to compare"
                account={account}
                symbol=""
                find={find}
                onPick={one => tools.compare(one)}
            />
            <p className="tp:mx-0 tp:mt-1.5 tp:mb-0 tp:text-[13px] tp:text-muted-foreground">
                All are drawn in percent, from the first bar you see.
            </p>
            {tools.compared.length > 0 && (
                <>
                    <h3 className={PART}>On the chart</h3>
                    {tools.compared.map(one => (
                        <div
                            key={one.id}
                            className={cx(ROW, 'tp:items-center')}
                        >
                            <span className="tp:flex tp:items-center tp:gap-2">
                                <span
                                    aria-hidden="true"
                                    className="tp:h-0.75 tp:w-4 tp:rounded-full"
                                    style={{ background: one.color }}
                                />
                                {one.symbol}
                            </span>
                            <CloseButton
                                label={`Remove ${one.symbol}`}
                                className="tp:mr-0"
                                onClick={() => tools.remove(one.id)}
                            />
                        </div>
                    ))}
                </>
            )}
        </Dialog>
    )
}
