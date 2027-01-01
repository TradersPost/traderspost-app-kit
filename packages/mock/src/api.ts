// The calls under `/v1`: finds what is asked for, checks it against what the API takes, and does it once for each key.
import { Refused } from './broker.ts'
import { Call, Reply } from './call.ts'
import { connectionHandlers, type Handlers } from './connections.ts'
import {
    findOperation,
    type Needs,
    type Operation,
    type OperationId,
} from './operations.ts'
import { invalid, Problem } from './problem.ts'
import { referenceHandlers } from './reference.ts'
import { resultHandlers } from './results.ts'
import { automationHandlers } from './strategies.ts'
import type { MockStreams } from './stream.ts'
import { tradingHandlers } from './trading.ts'
import type { World } from './world.ts'

const MOST_KEY = 255
/** Those that make something, which is a 201. */
const MAKES: readonly OperationId[] = [
    'createStrategy',
    'createSubscription',
    'submitSignal',
    'createConnectionAccountOrder',
    'createStreamingSession',
]

/** A call as it comes in. */
export interface Request {
    method: string
    /** The parts of the path after `/v1`. */
    path: string[]
    query: URLSearchParams
    /** As it was sent. */
    text: string
    scopes: readonly string[]
    owner: string
    /** Of a call that may only be done once. */
    key: string | undefined
}

export interface Answer {
    status: number
    body: unknown
    headers: Record<string, string>
}

export class Api {
    #handlers: Handlers<OperationId>
    /** What was asked and answered with each key. */
    #done = new Map<string, { asked: string; answer: Answer }>()

    constructor(world: World, streams: MockStreams) {
        this.#handlers = {
            ...referenceHandlers(world),
            ...connectionHandlers(world),
            ...tradingHandlers(world),
            ...automationHandlers(world),
            ...resultHandlers(world, streams),
        }
    }

    call(request: Request): Answer {
        const { method, path, query, text, scopes, owner, key } = request
        const found = findOperation(method, path)
        if (!('operation' in found)) {
            throw unknownCall(request, found.allowed)
        }
        const { operation, names } = found
        if (key !== undefined && key.length > MOST_KEY) {
            throw new Problem(
                400,
                'invalid_idempotency_key',
                `A key has at most ${MOST_KEY} characters.`,
            )
        }
        const asked = [method, ...path, query, text].join(' ')
        const isOnce = key !== undefined && method !== 'GET'
        const before = isOnce ? this.#done.get(key) : undefined
        if (before !== undefined) {
            if (before.asked !== asked) {
                throw new Problem(
                    422,
                    'idempotency_key_reused',
                    'The key was sent with another request before.',
                )
            }

            return {
                ...before.answer,
                headers: { 'Idempotent-Replayed': 'true' },
            }
        }
        const body = bodyIn(text)
        const call = new Call({ operation, names, query, body, scopes, owner })
        mustHave(call, operation.needs)
        checkQuery(operation, query)
        const answer = this.#answer(call)
        if (isOnce && !call.isDry) {
            this.#done.set(key, { asked, answer: structuredClone(answer) })
        }

        return answer
    }

    #answer(call: Call): Answer {
        const { id } = call.operation
        try {
            const body = this.#handlers[id](call)
            if (body instanceof Reply) {
                return { status: body.status, body: body.body, headers: {} }
            }
            const isMade = MAKES.includes(id) && !call.isDry

            return { status: isMade ? 201 : 200, body, headers: {} }
        } catch (error) {
            if (error instanceof Refused) {
                const { field, message, isByBroker } = error
                throw new Problem(
                    422,
                    isByBroker ? 'order_rejected' : 'order_refused',
                    message,
                    { errors: [{ field, message }] },
                )
            }
            throw error
        }
    }
}

/** A path with other methods, or one that the real API may well have. */
function unknownCall({ method, path }: Request, allowed: string[]): Problem {
    return allowed.length > 0
        ? new Problem(
              405,
              'method_not_allowed',
              `It takes ${allowed.join(', ')}.`,
              { headers: { Allow: allowed.join(', ') } },
          )
        : new Problem(
              501,
              'not_in_mock',
              `The mock does not have ${method} /v1/${path.join('/')}.`,
          )
}

function bodyIn(text: string): Record<string, unknown> {
    if (text === '') {
        return {}
    }
    let body: unknown
    try {
        body = JSON.parse(text)
    } catch {
        throw new Problem(400, 'invalid_json', 'The body is not JSON.')
    }
    if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new Problem(400, 'invalid_json', 'The body is not an object.')
    }

    return body as Record<string, unknown>
}

/** What can be known of the permissions before it is known which accounts a call reaches. */
function mustHave(call: Call, needs: Needs): void {
    if (needs === 'config') {
        call.needs('write:config')
    } else if (needs === 'sides') {
        call.needsSides([])
    } else if (needs !== 'stream') {
        call.needs(needs)
    } else if (!call.scopes.some(scope => scope.startsWith('stream:'))) {
        call.needs('stream:trading')
    }
}

function checkQuery(
    { params, required, canPreview }: Operation<OperationId>,
    query: URLSearchParams,
): void {
    const known = canPreview
        ? { ...params, dry_run: ['true', 'false'] }
        : params
    for (const [name, value] of query) {
        const values = known[name]
        if (values === undefined) {
            throw invalid(name, `There is no parameter "${name}".`)
        }
        if (values !== null && !values.includes(value)) {
            throw invalid(name, `It must be ${values.join(', ')}.`)
        }
    }
    const left = required.find(name => !query.get(name))
    if (left !== undefined) {
        throw invalid(left, 'It cannot be left out.')
    }
}
