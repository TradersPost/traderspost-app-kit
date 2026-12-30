import { useEffect, useState } from 'react'

/** Why the person is back without being signed in. */
export type NotSignedIn = 'refused' | 'failed'

const REASONS: Record<NotSignedIn, string> = {
    refused: 'You did not allow access, so nothing was connected.',
    failed: 'The sign-in did not finish. Try again.',
}

/** What is behind a page that asks to sign in, for one that looks different from `SignInPage`. */
export function useSignIn({
    reason,
    onSignIn,
}: {
    reason: NotSignedIn | null
    /** Goes to TradersPost, with `start` of the sign-in. */
    onSignIn: () => Promise<void>
}): {
    /** The page of TradersPost is opening. */
    isLeaving: boolean
    /** What went wrong, or empty. */
    why: string
    go: () => Promise<void>
} {
    const [isLeaving, setLeaving] = useState(false)
    const [why, setWhy] = useState(reason === null ? '' : REASONS[reason])
    useReload()

    return {
        isLeaving,
        why,
        go: async () => {
            setLeaving(true)
            try {
                await onSignIn()
            } catch (error) {
                console.error(error)
                setLeaving(false)
                setWhy('TradersPost could not be reached. Try again.')
            }
        },
    }
}

/** Back from TradersPost, a browser may show the page as it was left, with the button off. */
function useReload(): void {
    useEffect(() => {
        const again = ({ persisted }: PageTransitionEvent) => {
            if (persisted) {
                location.reload()
            }
        }
        addEventListener('pageshow', again)

        return () => removeEventListener('pageshow', again)
    }, [])
}
