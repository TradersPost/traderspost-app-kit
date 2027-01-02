import { DialogTitle } from '@traderspost/ui/dialog'
import { Kbd } from '@traderspost/ui/kbd'
import { CloseButton } from './Button.tsx'
import { Dialog } from './Dialog.tsx'
import { HEADER, PART, TITLE } from './looks.ts'

const isMac =
    typeof navigator !== 'undefined' &&
    /mac|iphone|ipad/i.test(navigator.userAgent)
const ALT = isMac ? '⌥' : 'Alt'

const SHORTCUTS: Record<string, [keys: string, what: string][]> = {
    Chart: [
        ['/', 'Indicators'],
        [`${ALT} C`, 'Compare symbols'],
        [`${ALT} S`, 'Save a picture'],
        [`${ALT} Enter`, 'Full screen'],
        ['+  −', 'Zoom'],
        ['←  →', 'Move bar by bar'],
        ['0', 'Reset the view'],
    ],
    Drawing: [
        [`${ALT} T`, 'Trend line'],
        [`${ALT} H`, 'Horizontal line'],
        [`${ALT} V`, 'Vertical line'],
        [isMac ? '⌘ Z' : 'Ctrl Z', 'Undo'],
        [isMac ? '⇧ ⌘ Z' : 'Ctrl Shift Z', 'Redo'],
    ],
    Replay: [
        [`${ALT} R`, 'Start, or go back to live'],
        ['Space', 'Play or pause'],
        ['.', 'Next bar'],
    ],
}

/** The keys that `ChartToolbar` knows. */
export function ShortcutDialog({ onClose }: { onClose: () => void }) {
    return (
        <Dialog isLight className="tp:w-90" onClose={onClose}>
            <header className={HEADER}>
                <DialogTitle className={TITLE}>Keyboard shortcuts</DialogTitle>
                <CloseButton label="Close the shortcuts" onClick={onClose} />
            </header>
            <p className="tp:mx-0 tp:mt-1.5 tp:mb-0 tp:text-[13px] tp:text-muted-foreground">
                Click the chart first. None of them sends an order.
            </p>
            {Object.entries(SHORTCUTS).map(([part, keys]) => (
                <section key={part}>
                    <h3 className={PART}>{part}</h3>
                    <dl className="tp:m-0 tp:grid tp:grid-cols-[1fr_auto] tp:gap-y-1.5">
                        {keys.map(([key, what]) => (
                            <div key={key} className="tp:contents">
                                <dt>{what}</dt>
                                <dd className="tp:m-0 tp:text-right tp:text-muted-foreground">
                                    <Kbd>{key}</Kbd>
                                </dd>
                            </div>
                        ))}
                    </dl>
                </section>
            ))}
        </Dialog>
    )
}
