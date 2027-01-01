// Indicators of the person's own on a chart. They look like those of `defineIndicator` of `@traderspost/engine`, which this package does not need.
import {
    CATEGORICAL,
    type InputSchema,
    type InputValue,
    type LineLikeKind,
    type NativeIndicator,
    type NativeIndicatorContext,
    registerNativeIndicator,
    type SeriesSpec,
    stableSeriesId,
    unregisterNativeIndicator,
} from '@luxalgo/vela/plugin'

type Values = Record<string, InputValue>

interface OwnBar {
    time: number
    open: number
    high: number
    low: number
    close: number
    volume: number
}

interface OwnInput {
    kind: 'number' | 'choice' | 'switch'
    default: number | string | boolean
    label?: string
    min?: number
    max?: number
    step?: number
    choices?: readonly string[]
}

export interface OwnIndicator {
    name: string
    inputs?: Record<string, OwnInput>
    place: 'prices' | 'below'
    lines: Record<
        string,
        { color?: string; width?: number; look?: 'line' | 'histogram' | 'dots' }
    >
    levels?: readonly number[]
    // Each has inputs of its own, which only its `start` knows.
    start(inputs: never): (bar: OwnBar) => Record<string, number>
}

const LOOKS: Record<'line' | 'histogram' | 'dots', LineLikeKind> = {
    line: 'line',
    histogram: 'histogram',
    dots: 'circles',
}
/** While prices come in, it is worked out again no more often than this. */
const PAUSE = 200

/**
 * Puts indicators in the list of every chart, by an id that stays the same when one is renamed. Do it before the charts are made, so that one
 * that was on a chart comes back with it. Gives how to take them out again.
 */
export function addIndicators(
    indicators: Record<string, OwnIndicator>,
): () => void {
    const types = Object.entries(indicators).map(([id, indicator]) => {
        const type = `own.${id}`
        registerNativeIndicator({
            type,
            title: indicator.name,
            shortTitle: indicator.name,
            paneHint: indicator.place === 'prices' ? 'price' : 'new',
            overlay: indicator.place === 'prices',
            waitsForHistory: true,
            multiInstance: true,
            inputsSchema: () => schemaOf(indicator),
            defaultInputs: () =>
                Object.fromEntries(
                    Object.entries(indicator.inputs ?? {}).map(
                        ([name, input]) => [name, input.default],
                    ),
                ),
            create: () => running(type, indicator),
        })

        return type
    })

    return () => types.forEach(unregisterNativeIndicator)
}

const schemaOf = ({ inputs = {} }: OwnIndicator): InputSchema[] =>
    Object.entries(inputs).map(([key, input]) => ({
        key,
        title: input.label ?? key,
        type:
            input.kind === 'switch'
                ? 'bool'
                : input.kind === 'choice'
                  ? 'string'
                  : 'float',
        defval: input.default,
        ...(input.min === undefined ? {} : { min: input.min }),
        ...(input.max === undefined ? {} : { max: input.max }),
        ...(input.step === undefined ? {} : { step: input.step }),
        ...(input.choices === undefined ? {} : { options: [...input.choices] }),
    }))

/** The lines of an indicator, a point for each bar. */
export function seriesOf(
    type: string,
    { lines, start }: OwnIndicator,
    bars: readonly OwnBar[],
    inputs: Values,
): SeriesSpec[] {
    const next = start(inputs as never)
    const values = bars.map(bar => next(bar))

    return Object.entries(lines).map(
        ([title, { color, width = 2, look = 'line' }], index) => ({
            id: stableSeriesId({
                instanceId: type,
                kind: 'line',
                title,
                ordinal: 0,
            }),
            title,
            paneId: '',
            kind: LOOKS[look],
            points: bars.map(({ time }, at) => {
                const value = values[at]?.[title]

                return {
                    time,
                    value: Number.isFinite(value) ? (value as number) : null,
                }
            }),
            style: {
                color:
                    color ??
                    CATEGORICAL[index % CATEGORICAL.length] ??
                    '#2962FF',
                width,
                lineStyle: 'solid',
            },
        }),
    )
}

function running(type: string, indicator: OwnIndicator): NativeIndicator {
    let context: NativeIndicatorContext | null = null
    let inputs: Values = {}
    let waiting: ReturnType<typeof setTimeout> | undefined
    const draw = () => {
        clearTimeout(waiting)
        waiting = undefined
        if (context === null) {
            return
        }
        try {
            context.emit({
                series: seriesOf(
                    type,
                    indicator,
                    context
                        .bars()
                        .map(bar => ({ ...bar, volume: bar.volume ?? 0 })),
                    inputs,
                ),
                priceLines: (indicator.levels ?? []).map(price => ({
                    id: `${type}-${price}`,
                    paneId: '',
                    price,
                    color: 'rgba(120, 123, 134, 0.7)',
                    lineStyle: 'dashed' as const,
                    width: 1,
                })),
            })
        } catch (error) {
            // A mistake in one indicator takes neither the chart nor the others away.
            console.error(`${indicator.name}:`, error)
            context.emit({ title: `${indicator.name} (error)`, series: [] })
        }
    }

    return {
        start(given, values) {
            context = given
            inputs = values
            draw()
        },
        onBars() {
            waiting ??= setTimeout(draw, PAUSE)
        },
        onViewport() {},
        setInputs(values) {
            inputs = values
            draw()
        },
        suspend: () => clearTimeout(waiting),
        resume: draw,
        stop() {
            clearTimeout(waiting)
            context = null
        },
    }
}
