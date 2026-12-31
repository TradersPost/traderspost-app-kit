// The side of the chart: a client and a stream like those of the app, that ask the app for everything.
import type { LiveSource } from '@traderspost/accounts'
import { createClient, type TradersPostClient } from '@traderspost/sdk'
import {
    type Answer,
    type Call,
    fromText,
    type News,
    toText,
    type Wish,
} from './wire'

export interface Line {
    api: string
    call: (call: Call) => Promise<Answer>
    ask: (wish: Wish) => Promise<void>
    leave: (id: number) => Promise<void>
    news: () => Promise<string>
}

export const clientOver = ({ api, call }: Line): TradersPostClient =>
    createClient({
        baseUrl: api,
        // The app adds the real one.
        token: 'of-the-app',
        fetch: async (input, init) => {
            const { status, headers, body } = await call({
                url: input instanceof Request ? input.url : String(input),
                method: init?.method ?? 'GET',
                body: typeof init?.body === 'string' ? init.body : null,
            })

            return new Response(body === '' ? null : body, { status, headers })
        },
    })

type Listeners = Record<string, ((value: never) => void) | undefined>

/** What the stream of the app says, for as long as the chart is there. */
export class RemoteStream implements LiveSource {
    readonly charting: Set<string>
    readonly trading: Set<string>
    #quoting: Set<string>
    #line: Line
    #listeners = new Map<number, Listeners>()
    #count = 0
    #isOver = false

    constructor(
        line: Line,
        has: { charting: string[]; trading: string[]; quoting: string[] },
    ) {
        this.#line = line
        this.charting = new Set(has.charting)
        this.trading = new Set(has.trading)
        this.#quoting = new Set(has.quoting)
        this.#listen()
    }

    bars: LiveSource['bars'] = (feed, what, bar, link) =>
        this.#want('bars', [feed, what], { bar, link })

    quotes: LiveSource['quotes'] = (account, symbols, quote, refused) =>
        symbols.length === 0
            ? () => {}
            : this.#want('quotes', [account ?? null, symbols], {
                  quote,
                  refused,
              })

    quotesOf: LiveSource['quotesOf'] = account =>
        account !== undefined && this.#quoting.has(account)
            ? account
            : undefined

    trades: LiveSource['trades'] = (account, on) =>
        this.#want('trades', [account], on)

    end(): void {
        this.#isOver = true
    }

    #want(of: Wish['of'], given: unknown[], listeners: Listeners): () => void {
        const id = ++this.#count
        this.#listeners.set(id, listeners)
        this.#line.ask({ id, of, with: toText(given) })

        return () => {
            this.#listeners.delete(id)
            this.#line.leave(id)
        }
    }

    async #listen(): Promise<void> {
        while (!this.#isOver) {
            const news = fromText(await this.#line.news()) as News[]
            for (const { id, call, with: value } of news) {
                this.#listeners.get(id)?.[call]?.(value as never)
            }
        }
    }
}
