// What the mock answers when it does not do what is asked, in the shape and with the codes of the API.

const TITLES: Record<number, string> = {
    400: 'Bad Request',
    401: 'Unauthorized',
    402: 'Payment Required',
    403: 'Forbidden',
    404: 'Not Found',
    405: 'Method Not Allowed',
    409: 'Conflict',
    413: 'Content Too Large',
    415: 'Unsupported Media Type',
    422: 'Unprocessable Content',
    429: 'Too Many Requests',
    500: 'Internal Server Error',
    501: 'Not Implemented',
    502: 'Bad Gateway',
    503: 'Service Unavailable',
}

export interface FieldError {
    field: string
    message: string
}

interface More {
    /** The fields that are wrong. */
    errors?: FieldError[]
    headers?: Record<string, string>
    /** What only some of the problems say, such as the broker. */
    extra?: Record<string, unknown>
}

export class Problem extends Error {
    readonly status: number
    readonly code: string
    readonly headers: Record<string, string>
    readonly #errors: FieldError[] | undefined
    readonly #extra: Record<string, unknown>

    constructor(
        status: number,
        code: string,
        message: string,
        { errors, headers = {}, extra = {} }: More = {},
    ) {
        super(message)
        this.status = status
        this.code = code
        this.headers = headers
        this.#errors = errors
        this.#extra = extra
    }

    body(requestId: string) {
        return {
            type: 'about:blank',
            title: TITLES[this.status] ?? 'Error',
            status: this.status,
            code: this.code,
            detail: this.message,
            request_id: requestId,
            docs_url: `https://docs.traderspost.io/docs/developer-resources/public-api-errors#${this.code.replaceAll('_', '')}`,
            ...(this.#errors && { errors: this.#errors }),
            ...this.#extra,
        }
    }
}

/** A field that is not right. */
export const invalid = (field: string, message: string): Problem =>
    new Problem(422, 'validation_failed', message, {
        errors: [{ field, message }],
    })

export const missing = (what = 'thing'): Problem =>
    new Problem(404, 'not_found', `There is no such ${what}.`)

/** The one that was asked for, or a 404. */
export function only<Item>(item: Item | undefined, what?: string): Item {
    if (item === undefined) {
        throw missing(what)
    }

    return item
}
