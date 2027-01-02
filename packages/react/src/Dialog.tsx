import {
    DialogContent,
    DialogPortal,
    Dialog as Plain,
} from '@traderspost/ui/dialog'
import { cn } from 'cn'
import { type ComponentProps, useEffect, useRef, useState } from 'react'
import { NEWS, useTopPlace } from './place.ts'

interface DialogProps
    extends Omit<ComponentProps<typeof DialogContent>, 'showCloseButton'> {
    className?: string
    onClose: () => void
    /** Whether Escape closes it. */
    canClose?: boolean
    /** Whether a click beside it closes it. */
    isLight?: boolean
}

/** Those that are open, the one on top last. One that is not opened from inside of another knows nothing of it. */
const OPEN: object[] = []

/** A dialog, open for as long as it is drawn. It keeps the focus in it, and gives it back after. Its title is a `DialogTitle` of `@traderspost/ui/dialog`. */
export function Dialog({
    onClose,
    canClose = true,
    isLight = false,
    className,
    ...rest
}: DialogProps) {
    const [me] = useState(() => ({}))
    const box = useRef<HTMLDivElement>(null)
    useEffect(() => {
        OPEN.push(me)

        return () => {
            OPEN.splice(OPEN.indexOf(me), 1)
        }
    }, [me])

    return (
        <Plain
            open
            disablePointerDismissal={!isLight}
            onOpenChange={(_, details) => {
                // Only whoever draws it can take it away.
                details.cancel()
                const { target } = details.event
                const isNews =
                    target instanceof Element &&
                    target.closest(`.${NEWS}`) !== null &&
                    details.reason !== 'escape-key'
                if (canClose && !isNews && OPEN.at(-1) === me) {
                    onClose()
                }
            }}
        >
            <DialogPortal container={useTopPlace()}>
                <DialogContent
                    ref={box}
                    // A field with `autoFocus` has it already, and else the first that can have it gets it.
                    initialFocus={() => {
                        const focused = document.activeElement

                        return focused instanceof HTMLElement &&
                            box.current?.contains(focused)
                            ? focused
                            : true
                    }}
                    showCloseButton={false}
                    className={cn(
                        'tp:block tp:max-h-[calc(100dvh-2rem)] tp:w-110 tp:overflow-y-auto tp:p-5 tp:sm:max-w-[calc(100%-2rem)]',
                        // On a phone from the bottom, where the thumb is.
                        'tp:max-phone:top-auto tp:max-phone:bottom-0 tp:max-phone:left-0 tp:max-phone:w-full tp:max-phone:max-w-none tp:max-phone:translate-0 tp:max-phone:rounded-b-none',
                        className,
                    )}
                    {...rest}
                />
            </DialogPortal>
        </Plain>
    )
}
