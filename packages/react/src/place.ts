import { useState } from 'react'

/** Where what opens over the page has to be: in the part of it that fills the screen, or it would be behind that. Undefined is the page. */
export const useTopPlace = (): HTMLElement | undefined =>
    useState(() =>
        document.fullscreenElement instanceof HTMLElement
            ? document.fullscreenElement
            : undefined,
    )[0]

/** The class of what `SignalToasts` shows. It is over a dialog, and not beside it: a press there leaves the dialog open. */
export const NEWS = 'tp-signals'
