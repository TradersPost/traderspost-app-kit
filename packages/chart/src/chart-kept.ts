// What a chart remembers of how the person set it up. What is read can be of an older version, or changed by hand.
import type { Instrument } from '@traderspost/accounts'
import type { TickerAssetClass } from '@traderspost/sdk'
import { type ChartScale, type ChartStyle, isScale, isStyle } from './style.ts'

export type Inputs = Record<string, string | number | boolean>

/** An indicator of Vela by its `type`, or a script by its `source`. */
export interface KeptIndicator {
    type?: string
    source?: string
    language?: string
    title?: string
    inputs?: Inputs
    isHidden?: boolean
}
export interface KeptCompared {
    symbol: string
    assetClass: TickerAssetClass
    inputs?: Inputs
}
export interface KeptChart {
    style: ChartStyle
    scale: ChartScale
    indicators: KeptIndicator[]
    compared: KeptCompared[]
    /** The scale from before other symbols were compared, to go back to after them. */
    scaleBefore: ChartScale | null
}

export const isRecord = (one: unknown): one is Record<string, unknown> =>
    typeof one === 'object' && one !== null && !Array.isArray(one)

const listOf = (one: unknown): Record<string, unknown>[] =>
    Array.isArray(one) ? one.filter(isRecord) : []

const inputsIn = (one: unknown): Inputs =>
    Object.fromEntries(
        Object.entries(isRecord(one) ? one : {}).filter(
            (entry): entry is [string, string | number | boolean] =>
                ['string', 'number', 'boolean'].includes(typeof entry[1]),
        ),
    )

const textIn = (one: unknown): string | undefined =>
    typeof one === 'string' && one !== '' ? one : undefined

export function chartIn(kept: unknown): KeptChart {
    const { style, scale, scaleBefore, indicators, compared } = isRecord(kept)
        ? kept
        : {}

    return {
        style: isStyle(style) ? style : 'candles',
        scale: isScale(scale) ? scale : 'price',
        scaleBefore: isScale(scaleBefore) ? scaleBefore : null,
        indicators: Array.isArray(indicators)
            ? listOf(indicators).flatMap(
                  ({ type, source, language, title, inputs, isHidden }) => {
                      const one = {
                          type: textIn(type),
                          source: textIn(source),
                          language: textIn(language),
                          title: textIn(title),
                      }

                      return one.type === undefined && one.source === undefined
                          ? []
                          : [
                                {
                                    ...(Object.fromEntries(
                                        Object.entries(one).filter(
                                            ([, value]) => value !== undefined,
                                        ),
                                    ) as KeptIndicator),
                                    inputs: inputsIn(inputs),
                                    isHidden: isHidden === true,
                                },
                            ]
                  },
              )
            : [{ type: 'volume' }],
        compared: listOf(compared).flatMap(({ symbol, assetClass, inputs }) =>
            typeof symbol === 'string' && typeof assetClass === 'string'
                ? [
                      {
                          symbol,
                          assetClass: assetClass as TickerAssetClass,
                          inputs: inputsIn(inputs),
                      },
                  ]
                : [],
        ),
    }
}

export type Compared = Pick<Instrument, 'symbol' | 'assetClass'>
