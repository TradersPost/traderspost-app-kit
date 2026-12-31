import type { Store } from '@traderspost/accounts'
import { useCallback, useSyncExternalStore } from 'react'

/** Draws again after each change of the store, and with `wait` at most once in so many milliseconds: ticks come faster than anyone reads. */
export function useStore(store: Store, wait = 0): void {
    const subscribe = useCallback(
        (listener: () => void) => {
            if (wait === 0) {
                return store.onChange(listener)
            }
            let timer: ReturnType<typeof setTimeout> | undefined
            const stop = store.onChange(() => {
                timer ??= setTimeout(() => {
                    timer = undefined
                    listener()
                }, wait)
            })

            return () => {
                stop()
                clearTimeout(timer)
            }
        },
        [store, wait],
    )
    useSyncExternalStore(
        subscribe,
        () => store.version,
        () => store.version,
    )
}
