/** How long it works before it lets the page draw. */
const TURN_MS = 12

/**
 * Gives the page a turn. A timer would wait for four milliseconds in a browser, each time, and `scheduler.yield` comes back before all timers and messages,
 * which React draws with. A message waits in line with the others.
 */
const pause = (): Promise<void> =>
    new Promise(resolve => {
        if (!('document' in globalThis)) {
            setTimeout(resolve, 0)

            return
        }
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = () => {
            port1.close()
            resolve()
        }
        port2.postMessage(null)
    })

/** How long it works at most before it looks at the time again, and how many steps that are at most. */
const LOOK_MS = 1
const MOST_STEPS = 1_024

/** Lets the page draw now and then. */
export class Turns {
    #since = performance.now()
    #looked = this.#since
    /** Looking at the time takes as long as a step, so it is not done at each one. */
    #every = 1
    #steps = 0

    /** Whether it worked for long enough. Ask it after each step. */
    get isOver(): boolean {
        this.#steps += 1
        if (this.#steps < this.#every) {
            return false
        }
        this.#steps = 0
        const now = performance.now()
        this.#every =
            now - this.#looked < LOOK_MS
                ? Math.min(MOST_STEPS, 2 * this.#every)
                : Math.max(1, Math.floor(this.#every / 4))
        this.#looked = now

        return now - this.#since > TURN_MS
    }

    async next(signal?: AbortSignal): Promise<void> {
        await pause()
        signal?.throwIfAborted()
        this.#since = performance.now()
        this.#looked = this.#since
    }
}
