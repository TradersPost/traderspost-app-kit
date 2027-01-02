// How many questions at a time, and in a minute. The API allows 300 in a minute for its own bars and 60 for those of a broker, for all that a person does.
import { RateLimitError, type TradersPostClient } from '@traderspost/sdk'

const MINUTE = 60_000
/** How often it waits as long as the API says, before it gives up. */
const TRIES = 5

const later = (time: number, signal: AbortSignal | undefined): Promise<void> =>
    new Promise((resolve, reject) => {
        const stop = () => {
            clearTimeout(timer)
            reject(signal?.reason)
        }
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', stop)
            resolve()
        }, time)
        signal?.addEventListener('abort', stop, { once: true })
    })

export class Pace {
    readonly atOnce: number
    #inMinute: number
    /** When each of the last minute was asked. */
    #asked: number[] = []
    #waitUntil = 0

    constructor(atOnce: number, inMinute: number) {
        this.atOnce = atOnce
        this.#inMinute = inMinute
    }

    /** Asks when there is room. Only for what may be asked twice. */
    async take<T>(
        ask: () => Promise<T>,
        signal: AbortSignal | undefined,
    ): Promise<T> {
        for (let tries = 1; ; tries += 1) {
            await this.#room(signal)
            try {
                return await ask()
            } catch (error) {
                if (!(error instanceof RateLimitError) || tries === TRIES) {
                    throw error
                }
                this.#waitUntil =
                    Date.now() + 1_000 * Math.max(1, error.retryAfter ?? 5)
            }
        }
    }

    async #room(signal: AbortSignal | undefined): Promise<void> {
        for (;;) {
            signal?.throwIfAborted()
            const now = Date.now()
            this.#asked = this.#asked.filter(time => time > now - MINUTE)
            const [first = now] = this.#asked
            const until = Math.max(
                this.#waitUntil,
                this.#asked.length < this.#inMinute ? 0 : first + MINUTE,
            )
            if (until <= now) {
                this.#asked.push(now)

                return
            }
            await later(until - now + 1, signal)
        }
    }
}

const paces = new WeakMap<TradersPostClient, { own: Pace; broker: Pace }>()

/** The same one for everything that reads with a client. It leaves some room for the rest of the app. */
export function paceOf(client: TradersPostClient, isOwn: boolean): Pace {
    const known = paces.get(client) ?? {
        own: new Pace(6, 240),
        broker: new Pace(2, 45),
    }
    paces.set(client, known)

    return isOwn ? known.own : known.broker
}
