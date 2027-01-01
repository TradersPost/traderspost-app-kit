import {
    type Inputs,
    type InputValue,
    type ValuesOf,
    valuesOf,
} from './strategy.ts'
import type { Bar } from './types.ts'

/** How one line of an indicator looks. */
export interface IndicatorLine {
    /** A color of CSS. Without one the chart picks it. */
    color?: string
    /** In pixels. 2 when left out. */
    width?: number
    /** `line` when left out. */
    look?: 'line' | 'histogram' | 'dots'
}

/**
 * An indicator of your own. The same one is drawn on a chart and used by a strategy, so that both always say the same.
 * It sees one bar after the other, and never one that has not come yet.
 */
export interface Indicator<
    Asked extends Inputs = Inputs,
    Line extends string = string,
> {
    name: string
    description?: string
    /** What somebody can change without changing the code. */
    inputs?: Asked
    /** Over the prices, or in a pane below them. */
    place: 'prices' | 'below'
    lines: Record<Line, IndicatorLine>
    /** Lines across the pane that stay where they are, as 30 and 70. */
    levels?: readonly number[]
    /** Called once for each run. Return what the lines are at a bar. `NaN` leaves a gap. */
    start(inputs: ValuesOf<Asked>): (bar: Bar) => Record<Line, number>
}

/** Gives an indicator its types. */
export const defineIndicator = <
    const Asked extends Inputs,
    const Line extends string,
>(
    indicator: Indicator<Asked, Line>,
): Indicator<Asked, Line> => indicator

/** What an indicator says at each of these bars, the oldest first. */
export function indicate<Asked extends Inputs, Line extends string>(
    indicator: Indicator<Asked, Line>,
    bars: readonly Bar[],
    inputs: Partial<ValuesOf<Asked>> = {},
): Record<Line, number>[] {
    const next = indicator.start(
        valuesOf(
            indicator.inputs,
            inputs as Record<string, InputValue>,
        ) as ValuesOf<Asked>,
    )

    return bars.map(next)
}
