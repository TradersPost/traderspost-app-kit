import type { Store } from '@traderspost/accounts'
import { useCallback, useMemo, useSyncExternalStore } from 'react'

/** Something a store has, as JSON can say it. Draws again only when that is something else, and not with each change of the store. */
export function useSaid<T>(store: Store | null, read: () => T): T {
    const subscribe = useCallback(
        (listener: () => void) => store?.onChange(listener) ?? (() => {}),
        [store],
    )
    const snapshot = () => JSON.stringify(read()) ?? 'null'
    const text = useSyncExternalStore(subscribe, snapshot, snapshot)

    return useMemo(() => JSON.parse(text), [text])
}
