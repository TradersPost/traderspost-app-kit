import type { Menu } from '@traderspost/orders/text'
import {
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuPortal,
    DropdownMenuTrigger,
    DropdownMenu as Plain,
} from '@traderspost/ui/dropdown-menu'
import { useState } from 'react'
import { SideBadge } from './OrderHead.tsx'
import { useTopPlace } from './place.ts'

/** A list of actions at a place of the page, as `positionMenu` of `@traderspost/orders/text` gives them. It stays on the page by itself. */
export function ActionMenu({
    menu: { title, actions, placed },
    onClose,
}: {
    menu: Menu
    onClose: () => void
}) {
    const [focused] = useState(() => document.activeElement)
    const [left, top] = placed(0, 0)

    return (
        <Plain
            open
            // What is beside it can be used at once: a click there closes it too.
            modal={false}
            onOpenChange={isOpen => !isOpen && onClose()}
        >
            {/* It opens at a place, and not at a button. */}
            <DropdownMenuTrigger
                nativeButton={false}
                render={<span />}
                aria-hidden="true"
                tabIndex={-1}
                className="tp:pointer-events-none tp:fixed tp:size-0"
                style={{ left, top }}
            />
            <DropdownMenuPortal container={useTopPlace()}>
                <DropdownMenuContent
                    aria-label="Actions"
                    className="tp:w-auto tp:min-w-42.5 tp:p-1.5"
                    sideOffset={0}
                    finalFocus={() =>
                        focused instanceof HTMLElement ? focused : null
                    }
                >
                    <DropdownMenuGroup>
                        <DropdownMenuLabel className="tp:px-2 tp:text-[length:inherit] tp:font-normal tp:tabular-nums">
                            {title}
                        </DropdownMenuLabel>
                        {actions.map(({ label, side, why = '', run }) => (
                            <DropdownMenuItem
                                key={`${side} ${label}`}
                                // Closed first, as what it runs can open something.
                                closeOnClick={false}
                                disabled={why !== ''}
                                className="tp:block tp:px-2 tp:py-1.5 tp:pointer-coarse:py-3"
                                onClick={() => {
                                    onClose()
                                    run()
                                }}
                            >
                                {side !== undefined && (
                                    <SideBadge side={side} />
                                )}
                                {label}
                                {why !== '' && (
                                    <span className="tp:block tp:max-w-60 tp:text-[12px]">
                                        {why}
                                    </span>
                                )}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenuPortal>
        </Plain>
    )
}
