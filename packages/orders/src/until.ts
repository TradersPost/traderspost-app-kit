import type { Store } from '@traderspost/accounts'

/** Whether something is so, as soon as the store shows it, or false when it took too long. */
export const until = (
    store: Pick<Store, 'onChange'>,
    isSo: () => boolean,
    ms: number,
): Promise<boolean> =>
    new Promise(resolve => {
        if (isSo()) {
            resolve(true)

            return
        }
        const done = (is: boolean) => {
            clearTimeout(timer)
            stop()
            resolve(is)
        }
        const timer = setTimeout(() => done(isSo()), ms)
        const stop = store.onChange(() => {
            if (isSo()) {
                done(true)
            }
        })
    })
