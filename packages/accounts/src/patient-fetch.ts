const RETRIES = 2

/**
 * For the `fetch` of the SDK client. A read that came too fast, or got no answer, is read again, twice at most.
 * What changes something is never sent again: an order that got no answer can have reached the broker.
 */
export const patientFetch: typeof fetch = async (input, init) => {
    for (let tries = 0; ; tries++) {
        const isLast = methodOf(input, init) !== 'GET' || tries === RETRIES
        const response = await fetch(input, init).catch((error: unknown) => {
            if (isLast || init?.signal?.aborted) {
                throw error
            }

            return null
        })
        if (response !== null && (response.status !== 429 || isLast)) {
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
