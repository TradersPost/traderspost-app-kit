import { keepAnswer, keptAnswer } from './kept.ts'

const RETRIES = 2

/**
 * For the `fetch` of the SDK client. A read that came too fast, or got no answer, is read again, twice at most.
 * What changes something is never sent again: an order that got no answer can have reached the broker.
 * What hardly ever changes, as what a broker can do, is kept in the browser and not read again for a while.
 */
export const patientFetch: typeof fetch = async (input, init) => {
    const isRead = methodOf(input, init) === 'GET'
    const url = input instanceof Request ? input.url : String(input)
    const kept = isRead ? keptAnswer(url) : null
    if (kept !== null) {
        return kept
    }
    for (let tries = 0; ; tries++) {
        const isLast = !isRead || tries === RETRIES
        const response = await fetch(input, init).catch((error: unknown) => {
            if (isLast || init?.signal?.aborted) {
                throw error
            }

            return null
        })
        if (response !== null && (response.status !== 429 || isLast)) {
            if (isRead) {
                await keepAnswer(url, response)
            }

            return response
        }
        const seconds =
            Number(response?.headers.get('Retry-After')) || 1 + 2 * tries
        await new Promise(resolve => setTimeout(resolve, seconds * 1000))
    }
}

const methodOf = (input: RequestInfo | URL, init?: RequestInit): string =>
    (
        init?.method ?? (input instanceof Request ? input.method : 'GET')
    ).toUpperCase()
