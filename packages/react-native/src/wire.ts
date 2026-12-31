// What goes between the app and its chart. The chart is a page in a web view, and can only be told texts.

import type { TickerAssetClass } from '@traderspost/sdk'

/** A call of the API that the chart asks the app to make. The sign-in stays in the app. */
export interface Call {
    url: string
    method: string
    body: string | null
}

export interface Answer {
    status: number
    headers: Record<string, string>
    body: string
}

/** Something live the chart asks for: a method of the stream, and what it is given. */
export interface Wish {
    id: number
    of: 'bars' | 'quotes' | 'trades'
    /** As `toText` writes it. */
    with: string
}

/** Something the stream told: which of the functions of a wish to call, with what. */
export interface News {
    id: number
    call: string
    with: unknown
}

interface Dated {
    $date: number
}

const isDated = (value: object): value is Dated =>
    '$date' in value && typeof value.$date === 'number'

/** JSON that keeps dates. */
export const toText = (value: unknown): string => JSON.stringify(marked(value))

export const fromText = (text: string): unknown => dated(JSON.parse(text))

function marked(value: unknown): unknown {
    if (value instanceof Date) {
        return { $date: value.getTime() }
    }

    return walk(value, marked)
}

function dated(value: unknown): unknown {
    if (typeof value === 'object' && value !== null && isDated(value)) {
        return new Date(value.$date)
    }

    return walk(value, dated)
}

function walk(value: unknown, each: (part: unknown) => unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(each)
    }
    if (typeof value === 'object' && value !== null) {
        return Object.fromEntries(
            Object.entries(value).map(([key, part]) => [key, each(part)]),
        )
    }

    return value
}

/** What the chart may do with a position or an order: the app asks the person first. */
export type Exit =
    | { order: string }
    | {
          symbol: string
          assetClass: TickerAssetClass
          side: string
      }
