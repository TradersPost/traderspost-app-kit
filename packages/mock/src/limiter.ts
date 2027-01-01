// How many calls there can be in a while, and what every answer says of that.
import { Problem } from './problem.ts'

export class Limiter {
    #ends = 0
    #count = 0

    /** Counts one more call, which is refused when there were too many. Answers the headers for it. */
    take({
        most,
        seconds,
    }: {
        most: number
        seconds: number
    }): Record<string, string> {
        const at = Date.now()
        if (at >= this.#ends) {
            this.#ends = at + seconds * 1_000
            this.#count = 0
        }
        this.#count++
        const wait = String(Math.max(1, Math.ceil((this.#ends - at) / 1_000)))
        const headers = {
            'RateLimit-Limit': String(most),
            'RateLimit-Remaining': String(Math.max(0, most - this.#count)),
            'RateLimit-Reset': wait,
        }
        if (this.#count > most) {
            throw new Problem(
                429,
                'rate_limited',
                `There were too many calls. Try again in ${wait} seconds.`,
                { headers: { ...headers, 'Retry-After': wait } },
            )
        }

        return headers
    }

    /** Forgets what was counted. */
    clear(): void {
        this.#ends = 0
    }
}
