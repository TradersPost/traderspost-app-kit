// The side of the app: it makes the calls of the chart, and passes on what the stream says. So the token never gets into the web view, and
// the app has one live connection, however many charts there are.
import type { LiveSource } from '@traderspost/accounts'
import {
    type Answer,
    type Call,
    fromText,
    type News,
    toText,
    type Wish,
} from './wire'

export class ChartHost {
    #stream: LiveSource
    #api: string
    #token: () => Promise<string>
    #fetch: typeof fetch
    #open = new Map<number, () => void>()
    #news: News[] = []
    /** The chart waits for news with this. */
    #tell: ((text: string) => void) | null = null

    constructor({
        stream,
        api,
        token,
        fetch: call = fetch,
    }: {
        stream: LiveSource
        api: string
        token: () => Promise<string>
        fetch?: typeof fetch
    }) {
        this.#stream = stream
        this.#api = api
        this.#token = token
        this.#fetch = call
    }

    /** Only reads, and only of the API: a chart sends no orders, and the token goes nowhere else. */
    async call({ url, method, body }: Call): Promise<Answer> {
        if (
            method !== 'GET' ||
            new URL(url).origin !== new URL(this.#api).origin
        ) {
            throw new Error('The chart may only read from the API.')
        }
        const answer = await this.#fetch(url, {
            method,
            body,
            headers: { Authorization: `Bearer ${await this.#token()}` },
        })

        return {
            status: answer.status,
            headers: Object.fromEntries(answer.headers.entries()),
            body: await answer.text(),
        }
    }

    ask({ id, of, with: asked }: Wish): void {
        this.leave(id)
        const told =
            (call: string) =>
            (value?: unknown): void =>
                this.#add({ id, call, with: value })
        const given = fromText(asked) as never[]
        switch (of) {
            case 'bars': {
                const [feed, what] = given as unknown as [never, never]
                this.#open.set(
                    id,
                    this.#stream.bars(feed, what, told('bar'), told('link')),
                )
                break
            }
            case 'quotes': {
                const [account, symbols] = given as unknown as [
                    string | null,
                    string[],
                ]
                this.#open.set(
                    id,
                    this.#stream.quotes(
                        account ?? undefined,
                        symbols,
                        told('quote'),
                        told('refused'),
                    ),
                )
                break
            }
            case 'trades': {
                const [account] = given as unknown as [string]
                this.#open.set(
                    id,
                    this.#stream.trades(account, {
                        orders: told('orders'),
                        positions: told('positions'),
                        order: told('order'),
                        position: told('position'),
                        missed: told('missed'),
                        link: told('link'),
                    }),
                )
            }
        }
    }

    leave(id: number): void {
        this.#open.get(id)?.()
        this.#open.delete(id)
    }

    /** What is new, as soon as there is something. The chart asks again after each answer, so nothing comes out of order. */
    news(): Promise<string> {
        return new Promise(resolve => {
            this.#tell = resolve
            this.#flush()
        })
    }

    end(): void {
        for (const id of [...this.#open.keys()]) {
            this.leave(id)
        }
        this.#news = []
        this.#tell = null
    }

    #add(news: News): void {
        this.#news.push(news)
        this.#flush()
    }

    #flush(): void {
        if (this.#tell !== null && this.#news.length > 0) {
            const tell = this.#tell
            const news = this.#news
            this.#tell = null
            this.#news = []
            tell(toText(news))
        }
    }
}
