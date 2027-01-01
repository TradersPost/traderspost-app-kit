// A call to the API that is known to be one: what it is for, what is in it, and what its token allows.
import type { Operation, OperationId } from './operations.ts'
import { invalid, missing, Problem } from './problem.ts'

/** An answer with a status of its own. */
export class Reply {
    readonly status: number
    readonly body: unknown

    constructor(status: number, body: unknown) {
        this.status = status
        this.body = body
    }
}

const ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
/** How many can be changed in one call. */
const MOST_IDS = 100

export class Call {
    readonly operation: Operation<OperationId>
    readonly query: URLSearchParams
    readonly body: Record<string, unknown>
    readonly scopes: readonly string[]
    /** Who signed in: the same for all calls with one sign-in. */
    readonly owner: string
    readonly #names: Record<string, string>

    constructor({
        operation,
        names,
        query,
        body,
        scopes,
        owner,
    }: {
        operation: Operation<OperationId>
        names: Record<string, string>
        query: URLSearchParams
        body: Record<string, unknown>
        scopes: readonly string[]
        owner: string
    }) {
        this.operation = operation
        this.#names = names
        this.query = query
        this.body = body
        this.scopes = scopes
        this.owner = owner
    }

    get isDry(): boolean {
        return this.query.get('dry_run') === 'true'
    }

    get id(): string {
        return this.name('id')
    }

    /** What stands in the path at a name. */
    name(name: string): string {
        return this.#names[name] ?? ''
    }

    /** The ids that a call is for. */
    ids(): string[] {
        const { ids } = this.body
        if (!Array.isArray(ids) || ids.length === 0) {
            throw invalid('ids', 'Name at least one id.')
        }
        if (ids.length > MOST_IDS) {
            throw invalid('ids', `Name at most ${MOST_IDS} ids.`)
        }
        if (!ids.every(id => ID.test(String(id)))) {
            throw invalid('ids', 'Each must be an id.')
        }

        return [...new Set(ids.map(String))]
    }

    needs(...wanted: string[]): void {
        const without = wanted.filter(scope => !this.scopes.includes(scope))
        if (without.length > 0) {
            throw new Problem(
                403,
                'insufficient_scope',
                `This credential needs the ${without.join(' and ')} scope for this request.`,
                { extra: { required_scopes: wanted } },
            )
        }
    }

    /** That the token may trade in the accounts that are reached. Without any, one of the two permissions is enough. */
    needsSides(modes: Iterable<string>): void {
        const all = [...new Set(modes)]
        const either = ['write:trading:paper', 'write:trading:live']
        if (all.length > 0) {
            this.needs(...all.map(mode => `write:trading:${mode}`))
        } else if (!either.some(scope => this.scopes.includes(scope))) {
            this.needs('write:trading:paper')
        }
    }

    /** What would be done with `dry_run`, or what was done. */
    answer(preview: unknown, act: () => unknown) {
        return this.isDry
            ? { dry_run: true, result: null, preview }
            : { dry_run: false, result: act(), preview: null }
    }
}

/** Sorts ids into what is there and what is not. When nothing is there it is a 404. */
export function sorted<Item>(
    ids: readonly string[],
    find: (id: string) => Item | undefined,
): { found: Item[]; not_found: string[] } {
    const found: Item[] = []
    const lost: string[] = []
    for (const id of ids) {
        const item = find(id)
        if (item === undefined) {
            lost.push(id)
        } else {
            found.push(item)
        }
    }
    if (found.length === 0) {
        throw missing()
    }

    return { found, not_found: lost }
}
