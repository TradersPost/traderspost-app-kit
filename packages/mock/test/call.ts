// Calls the mock without the SDK, to see all of an answer.
import type { Mock } from '../src/server.ts'

export interface Answered {
    status: number
    headers: Headers
    // biome-ignore lint/suspicious/noExplicitAny: a test looks at whatever there is.
    body: any
}

/** Sends a call as `POST strategies`, with what is in `body`. */
export async function call(
    { url, token }: Pick<Mock, 'url' | 'token'>,
    what: string,
    body?: unknown,
    headers: Record<string, string> = {},
): Promise<Answered> {
    const [method = 'GET', path = ''] = what.split(' ')
    const response = await fetch(
        path.startsWith('/') ? `${url}${path}` : `${url}/v1/${path}`,
        {
            method,
            headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
                ...headers,
            },
            ...(body !== undefined && {
                body: typeof body === 'string' ? body : JSON.stringify(body),
            }),
        },
    )
    const text = await response.text()

    return {
        status: response.status,
        headers: response.headers,
        body: text === '' ? null : JSON.parse(text),
    }
}
