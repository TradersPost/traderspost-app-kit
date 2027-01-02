// What an account was worth at each bar, as columns of numbers. An object for each of a million bars takes longer to make than the run itself, so a result
// makes them only when somebody asks for them.
import type { EquityPoint, Result } from './types.ts'

/** The same as `equity` of a result, in columns. */
export interface Curve {
    readonly length: number
    readonly times: Float64Array
    readonly equities: Float64Array
    readonly prices: Float64Array
}

const FIRST_ROOM = 1_024

/** Columns that grow. */
export class CurveMaker {
    length = 0
    #times: Float64Array
    #equities: Float64Array
    #prices: Float64Array

    constructor(room = FIRST_ROOM) {
        this.#times = new Float64Array(room)
        this.#equities = new Float64Array(room)
        this.#prices = new Float64Array(room)
    }

    add(time: number, equity: number, price: number): void {
        const at = this.length
        if (at === this.#times.length) {
            this.#grow()
        }
        this.#times[at] = time
        this.#equities[at] = equity
        this.#prices[at] = price
        this.length = at + 1
    }

    /** What the last one was worth turned out otherwise. */
    correct(equity: number): void {
        if (this.length > 0) {
            this.#equities[this.length - 1] = equity
        }
    }

    /** All up to now. What is added later is not in it. */
    take(): Curve {
        return {
            length: this.length,
            times: this.#times.slice(0, this.length),
            equities: this.#equities.slice(0, this.length),
            prices: this.#prices.slice(0, this.length),
        }
    }

    #grow(): void {
        const bigger = (column: Float64Array) => {
            const room = new Float64Array(
                Math.max(FIRST_ROOM, 2 * column.length),
            )
            room.set(column)

            return room
        }
        this.#times = bigger(this.#times)
        this.#equities = bigger(this.#equities)
        this.#prices = bigger(this.#prices)
    }
}

export function pointsOf({
    length,
    times,
    equities,
    prices,
}: Curve): EquityPoint[] {
    return Array.from({ length }, (_, index) => ({
        time: times[index] ?? 0,
        equity: equities[index] ?? 0,
        price: prices[index] ?? 0,
    }))
}

function columnsOf(points: readonly EquityPoint[]): Curve {
    const curve = new CurveMaker(points.length)
    for (const { time, equity, price } of points) {
        curve.add(time, equity, price)
    }

    return curve.take()
}

/** Curves one after the other. */
export function joinedCurves(curves: Curve[]): Curve {
    const joined = new CurveMaker(
        curves.reduce((count, { length }) => count + length, 0),
    )
    for (const { length, times, equities, prices } of curves) {
        for (let index = 0; index < length; index += 1) {
            joined.add(
                times[index] ?? 0,
                equities[index] ?? 0,
                prices[index] ?? 0,
            )
        }
    }

    return joined.take()
}

/** Those of the results whose points nobody has asked for yet. Once somebody has them, they are what counts. */
const curves = new WeakMap<object, Curve>()

/** Gives a result its points, which are made when they are asked for. What it has in `equity` is only there to hold their place. */
export function withCurve(result: Result, curve: Curve): Result {
    let points: EquityPoint[] | null = null
    Object.defineProperty(result, 'equity', {
        enumerable: true,
        configurable: true,
        get() {
            points ??= pointsOf(curve)
            curves.delete(result)

            return points
        },
        set(others: EquityPoint[]) {
            points = others
            curves.delete(result)
        },
    })
    curves.set(result, curve)

    return result
}

/** Another result that differs in some of it. Spreading the first one would make its points for nothing. */
export const changed = (
    result: Result,
    change: Partial<Omit<Result, 'equity'>>,
    curve: Curve,
): Result =>
    withCurve(
        Object.assign(
            Object.defineProperties(
                {} as Result,
                Object.getOwnPropertyDescriptors(result),
            ),
            change,
        ),
        curve,
    )

/** What the account was worth at each bar of a result, as columns. Faster than `equity`, whose points are only made when they are asked for. */
export const curveOf = (result: Pick<Result, 'equity'>): Curve =>
    curves.get(result) ?? columnsOf(result.equity)
