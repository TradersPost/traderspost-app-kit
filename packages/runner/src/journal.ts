import type { Bar } from '@traderspost/engine'
import type { SentSignal } from './signals.ts'

/** What happened in a run that goes forward, in its order. The same entries always lead to the same place. */
export type Entry =
    | {
          type: 'start'
          /** The name of this run. Its signals are known by it. */
          run: string
          /** What was run, and on what. A journal is only for that. */
          plan: string
          /** Trades only from this moment on. */
          from: number
          /** Those before it, for the indicators. */
          bars: Bar[]
      }
    | {
          type: 'step'
          /** The bar it was in. */
          time: number
          /** The way of the price, as far as it matters. */
          prices: number[]
          /** Null when the bar is not closed yet. */
          bar: Bar | null
          signals: SentSignal[]
      }
    | ({ type: 'answer' } & Pick<
          SentSignal,
          'number' | 'state' | 'signalId' | 'problem'
      >)

/** Where a run remembers what happened, to go on after it was stopped. An entry has to be kept before `add` is done. */
export interface Journal {
    read(): Promise<Entry[]>
    add(entry: Entry): Promise<void>
    /**
     * For what nothing has to wait for: it is kept a moment later, or together with the next one, and done when it is. When that fails, every `add`
     * after it has to fail too. Without this, `add` is used for all.
     */
    addSoon?(entry: Entry): Promise<void>
    close?(): Promise<void>
}

/** Forgets everything with the program. */
export class MemoryJournal implements Journal {
    #entries: Entry[] = []

    async read(): Promise<Entry[]> {
        return [...this.#entries]
    }

    async add(entry: Entry): Promise<void> {
        this.#entries.push(structuredClone(entry))
    }
}
