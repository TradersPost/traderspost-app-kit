// The pretend broker of a run. It has one symbol, takes orders, and fills them on the way the price took through each bar.
import { clean, downToStep, sum, toStep } from './numbers.ts'
import { type Clock, clockIn, minuteOf } from './time.ts'
import type {
    Bar,
    CloseOrder,
    EntryOrder,
    ExitOrder,
    Fill,
    Group,
    Instrument,
    Level,
    Loss,
    OrderSide,
    Orders,
    PlainOrder,
    Position,
    Refusal,
    Settings,
    Side,
    Size,
    Trade,
    Trail,
} from './types.ts'

/** A part of the position that one order opened. */
interface Lot {
    id: string
    /** Later ones have a higher number. */
    number: number
    quantity: number
    /** What the entry bought. */
    bought: number
    price: number
    time: number
    index: number
    /** What its entry cost, for what is left of it. */
    fees: number
    high: number
    low: number
}

interface Base {
    id: string
    /** The older order fills first. */
    turn: number
}

interface Waiting extends Base {
    kind: 'entry' | 'plain'
    side: OrderSide
    quantity: number
    limit: number | undefined
    stop: number | undefined
    group: Group | undefined
    /** The last bar it waits in. */
    until: number
    /** The turn of the first one, when it only was given again with another price or quantity. */
    first: number
}

interface Leaving extends Base {
    kind: 'exit' | 'close'
    entry: string | undefined
    quantity: ExitOrder['quantity']
    takeProfit: Level | undefined
    stopLoss: Level | undefined
    trail: Trail | undefined
    /** The best price since the trailing stop started. */
    best: number | undefined
    /** Whether what it gets out of was open since it was given. It is then gone together with that, unless it is for an entry that still waits. */
    isBound: boolean
    /** The entries that waited when it was given, and that it is for too: the `first` of each. */
    awaits: number[]
    /** It is only for what was opened after the lot with this number. */
    after: number
}

type Working = Waiting | Leaving

/** Where the price meets an order, and what that does. Only what fills at the market has slippage. */
interface Hit {
    price: number
    /** `limit`: the stop of a stop limit order was met, and its limit counts from here on. */
    does: 'market' | 'fill' | 'limit'
}

const sideOf = (side: Side): OrderSide => (side === 'long' ? 'buy' : 'sell')

const isLeaving = (order: Working): order is Leaving =>
    order.kind === 'exit' || order.kind === 'close'

const isClose = (order: Working): boolean => order.kind === 'close'

/** The way through a bar is not known. As in most backtesters, the price goes first to the end that is nearer to the open. */
export const wayThrough = ({ open, high, low, close }: Bar): number[] =>
    high - open < open - low
        ? [open, high, low, close]
        : [open, low, high, close]

/** Where a price that goes from one to the other meets a limit order. It may already be past it. */
const meetsLimit = (
    side: OrderSide,
    limit: number,
    from: number,
    to: number,
): number | undefined => {
    if (side === 'buy') {
        return from <= limit ? from : to <= limit ? limit : undefined
    }

    return from >= limit ? from : to >= limit ? limit : undefined
}

/** The same for a stop order. */
const meetsStop = (
    side: OrderSide,
    stop: number,
    from: number,
    to: number,
): number | undefined => {
    if (side === 'buy') {
        return from >= stop ? from : to >= stop ? stop : undefined
    }

    return from <= stop ? from : to <= stop ? stop : undefined
}

const YEAR = 365 * 86_400_000

/** Until when nothing is traded because of a rule. */
type Halt = 'no' | 'today' | 'for good'

/** What the other symbols of the same account have. */
export interface Others {
    /** What they made, with what is still open. */
    made: number
    /** What their positions are worth. */
    invested: number
}
const NOBODY: Others = { made: 0, invested: 0 }

export class Simulator implements Orders {
    readonly trades: Trade[] = []
    readonly fills: Fill[] = []
    readonly refusals: Refusal[] = []
    maxDrawdown = 0
    maxDrawdownPercent = 0
    mostInvested = 0
    #instrument: Instrument
    #settings: Settings
    /** All of them are in the direction of `#side`. */
    #lots: Lot[] = []
    #side: Side = 'long'
    #orders: Working[] = []
    #turn = 0
    /** How many lots there were so far. */
    #opened = 0
    #price = Number.NaN
    #time = 0
    #index = -1
    /** What the closed trades made. */
    #made = 0
    #peak: number
    #others: () => Others
    #clock: ((time: number) => Clock) | null
    #day = ''
    /** What the account was worth when the day began. */
    #morning: number
    #ordersToday = 0
    #losingDays = 0
    #halt: Halt = 'no'
    /** Whether it is outside of the hours. */
    #isAway = false

    constructor(
        instrument: Instrument,
        settings: Settings,
        others: () => Others = () => NOBODY,
    ) {
        this.#instrument = instrument
        this.#settings = settings
        this.#peak = settings.capital
        this.#morning = settings.capital
        this.#others = others
        const { dayLoss, ordersADay, losingDays, hours } = settings.rules
        this.#clock = [dayLoss, ordersADay, losingDays, hours].every(
            rule => rule === undefined,
        )
            ? null
            : clockIn(settings.timezone)
    }

    get position(): Position {
        const quantity = this.#quantityOf(this.#lots)
        const price =
            quantity === 0
                ? Number.NaN
                : sum(this.#lots.map(lot => lot.price * lot.quantity)) /
                  quantity

        return {
            side: quantity === 0 ? null : this.#side,
            quantity,
            size: this.#side === 'long' ? quantity : -quantity || 0,
            price: clean(price),
            profit: clean(this.#profitAt(this.#price)),
        }
    }

    /** What this symbol adds to the account. */
    get share(): Others {
        return {
            made: this.#ownAt(this.#price),
            invested: this.#investedAt(this.#price),
        }
    }

    get equity(): number {
        return clean(this.#equityAt(this.#price))
    }

    /** Those still open, as if they were closed at the last price. */
    get open(): Trade[] {
        return this.#lots.map(lot =>
            this.#tradeOf(lot, lot.quantity, this.#price, lot.fees, null),
        )
    }

    get waiting(): string[] {
        return this.#orders.map(({ id }) => id)
    }

    enter(
        side: Side,
        {
            id = side,
            size = this.#settings.size,
            limit,
            stop,
            group,
            bars = Infinity,
            ...exit
        }: EntryOrder = {},
    ): void {
        if (this.#isKept(id)) {
            return
        }
        const { sides = side } = this.#settings.rules
        if (sides !== side) {
            if (this.position.side === sides) {
                this.close({ id })
            } else {
                this.#refuse(id, 'against the rules')
            }

            return
        }
        if (this.#isFull(side) && !this.#orders.some(isClose)) {
            this.#refuse(id, 'too many entries')

            return
        }
        const quantity = this.#quantityFor(size, limit ?? stop ?? this.#price)
        if (!(quantity > 0)) {
            this.#refuse(id, 'no quantity')

            return
        }
        if (
            this.#settings.shortOfMoney === 'margin call' &&
            this.#affordable(
                quantity,
                this.position.side === side ? 0 : 1,
                limit ?? stop ?? this.#price,
            ) < quantity
        ) {
            this.#refuse(id, 'not enough money')

            return
        }
        this.#add({
            id,
            kind: 'entry',
            side: sideOf(side),
            quantity,
            ...this.#pricesOf({ limit, stop }),
            group,
            until: this.#index + bars,
        })
        if (
            exit.takeProfit !== undefined ||
            exit.stopLoss !== undefined ||
            exit.trail !== undefined
        ) {
            this.exit({ ...exit, id: `${id} exit`, entry: id })
        }
    }

    exit({
        id = 'exit',
        entry,
        quantity,
        takeProfit,
        stopLoss,
        trail,
    }: ExitOrder): void {
        if (!this.#hasSomethingFor(entry)) {
            this.#refuse(id, 'nothing to exit')

            return
        }
        const old = this.#orders.find(order => order.id === id)
        this.#add({
            id,
            kind: 'exit',
            entry,
            quantity,
            takeProfit,
            stopLoss,
            trail,
            // One that is given again at every bar goes on from the best price it had.
            best: old?.kind === 'exit' ? old.best : undefined,
            isBound: this.#lotsOf(entry).length > 0,
            awaits: this.#orders.flatMap(order =>
                !isLeaving(order) &&
                (entry === undefined || order.id === entry) &&
                this.#isMeantFor(order, { takeProfit, stopLoss, trail })
                    ? [order.first]
                    : [],
            ),
            after: 0,
        })
    }

    /** Whether the prices of an exit can be for an entry that waits. In the other direction than the position, they can be for that only. */
    #isMeantFor(
        { side, limit, stop }: Waiting,
        {
            takeProfit,
            stopLoss,
            trail,
        }: Pick<Leaving, 'takeProfit' | 'stopLoss' | 'trail'>,
    ): boolean {
        if (this.#lots.length === 0 || side === sideOf(this.#side)) {
            return true
        }
        const entry = limit ?? stop ?? this.#price
        const loss = typeof stopLoss === 'number' ? stopLoss : undefined
        const win = [takeProfit, trail?.after].find(
            one => typeof one === 'number',
        )
        // Both tell the direction by themselves. Distances fit both.
        const [low, high] =
            side === 'buy'
                ? [loss ?? entry, win ?? entry]
                : [win ?? entry, loss ?? entry]

        return low <= high
    }

    close({ id = 'close', entry, quantity, now }: CloseOrder = {}): void {
        if (this.#lotsOf(entry).length === 0) {
            return
        }
        this.#add({
            id,
            kind: 'close',
            entry,
            quantity,
            takeProfit: undefined,
            stopLoss: undefined,
            trail: undefined,
            best: undefined,
            isBound: true,
            awaits: [],
            after: 0,
        })
        const order = this.#orders.at(-1)
        if (now === true && order !== undefined) {
            this.#fill(order, { price: this.#price, does: 'market' })
        }
    }

    send({
        id,
        side,
        quantity: asked,
        limit,
        stop,
        group,
        bars = Infinity,
    }: PlainOrder): void {
        const quantity = downToStep(asked, this.#instrument.quantityStep)
        const name = id ?? side
        if (this.#isKept(name)) {
            return
        }
        if (!(quantity > 0)) {
            this.#refuse(name, 'no quantity')

            return
        }
        this.#add({
            id: name,
            kind: 'plain',
            side,
            quantity,
            ...this.#pricesOf({ limit, stop }),
            group,
            until: this.#index + bars,
        })
    }

    cancel(id: string): void {
        this.#orders = this.#orders.filter(order => order.id !== id)
        this.#dropUseless()
    }

    cancelAll(): void {
        this.#orders = []
    }

    /** The next bar: what waits is filled on the way through it. */
    walk(bar: Bar, inside: readonly Bar[] = []): void {
        this.start(bar.time, bar.open)
        if (inside.length > 1) {
            for (const one of inside) {
                const [open = one.open, ...way] = wayThrough(one)
                this.#jump(open)
                for (const next of way) {
                    this.go(next)
                }
            }
            this.go(bar.close)

            return
        }
        const [, ...way] = wayThrough(bar)
        for (const next of way) {
            this.go(next)
        }
    }

    /** A bar opens. The price jumps there, and what waits in between is filled at the open. */
    start(time: number, open: number): void {
        this.#payForHolding(time)
        this.#index += 1
        this.#time = time
        if (
            this.#orders.some(
                order => !isLeaving(order) && order.until < this.#index,
            )
        ) {
            this.#orders = this.#orders.filter(
                order => isLeaving(order) || order.until >= this.#index,
            )
            this.#dropUseless()
        }
        if (this.#clock !== null) {
            this.#beginDay(this.#clock(time), open)
        }
        this.#jump(open)
    }

    /** The price is there without having been in between. */
    #jump(price: number): void {
        this.#moveTo(price)
        this.#fillBetween(price, price)
    }

    /** The price goes on in the same bar. */
    go(price: number): void {
        this.#fillBetween(this.#price, price)
    }

    /** Fills what can be filled at the price of now, for orders that do not wait for the next bar. */
    settle(): void {
        this.#fillBetween(this.#price, this.#price)
    }

    #fillBetween(from: number, to: number): void {
        let at = from
        for (;;) {
            let next: { order: Working; hit: Hit } | undefined
            for (const order of this.#orders) {
                const hit = this.#hitOf(order, at, to)
                if (
                    hit !== undefined &&
                    (next === undefined || this.#isBefore(hit, order, next, at))
                ) {
                    next = { order, hit }
                }
            }
            const broken = this.#ruleBroken(at, to)
            if (
                broken !== undefined &&
                (next === undefined ||
                    Math.abs(broken.price - at) <=
                        Math.abs(next.hit.price - at))
            ) {
                at = broken.price
                this.#moveTo(at)
                this.#stopTrading(broken.id, broken.halt)
                continue
            }
            if (next === undefined) {
                break
            }
            at = next.hit.price
            this.#moveTo(at)
            if (next.hit.does === 'limit' && !isLeaving(next.order)) {
                next.order.stop = undefined
            } else {
                this.#fill(next.order, next.hit)
            }
        }
        this.#moveTo(to)
        this.#callMargin()
    }

    /** Whether a rule keeps the strategy from trading now. */
    #isKept(id: string): boolean {
        const isKept = this.#halt !== 'no' || this.#isAway
        if (isKept) {
            this.#refuse(id, 'against the rules')
        }

        return isKept
    }

    #beginDay({ day, hour, minute }: Clock, open: number): void {
        const { losingDays = Infinity, hours } = this.#settings.rules
        if (day !== this.#day) {
            const equity = this.#equityAt(
                Number.isNaN(this.#price) ? open : this.#price,
            )
            if (equity !== this.#morning) {
                this.#losingDays =
                    equity < this.#morning ? this.#losingDays + 1 : 0
            }
            this.#morning = equity
            this.#ordersToday = 0
            // Whoever is only there during the day has nothing overnight.
            const isLeft = hours !== undefined && this.#day !== ''
            this.#day = day
            this.#halt = this.#halt === 'today' ? 'no' : this.#halt
            this.#moveTo(open)
            if (this.#losingDays >= losingDays) {
                this.#stopTrading('losing days', 'for good')
            } else if (isLeft) {
                this.#stopTrading('end of the day', this.#halt)
            }
        }
        if (hours !== undefined) {
            const now = hour * 60 + minute
            const isAway =
                now < minuteOf(hours.from) || now >= minuteOf(hours.to)
            if (isAway && !this.#isAway) {
                this.#moveTo(open)
                this.#stopTrading('end of the day', this.#halt)
            }
            this.#isAway = isAway
        }
    }

    /** Closes everything, and trades no more for a while. */
    #stopTrading(id: string, halt: Halt): void {
        this.#halt = halt
        this.cancelAll()
        this.close({ id, now: true })
    }

    /** Where a rule ends it on the way from one price to another. */
    #ruleBroken(
        from: number,
        to: number,
    ): { price: number; id: string; halt: Halt } | undefined {
        const { drawdown, dayLoss, ordersADay } = this.#settings.rules
        if (this.#halt !== 'no') {
            return undefined
        }
        if (ordersADay !== undefined && this.#ordersToday >= ordersADay) {
            return { price: from, id: 'orders of the day', halt: 'today' }
        }
        if (drawdown === undefined && dayLoss === undefined) {
            return undefined
        }
        const equity = this.#equityAt(from)
        const least = (loss: Loss | undefined, highest: number) =>
            loss === undefined
                ? -Infinity
                : highest -
                  ('cash' in loss ? loss.cash : (highest * loss.percent) / 100)
        const ever = least(drawdown, this.#peak)
        const today = least(dayLoss, this.#morning)
        const limit = Math.max(ever, today)
        if (
            limit === -Infinity ||
            Math.min(equity, this.#equityAt(to)) > limit
        ) {
            return undefined
        }
        const each = this.#quantityOf(this.#lots) * this.#instrument.pointValue
        const direction = this.#side === 'long' ? 1 : -1

        return {
            price:
                equity <= limit
                    ? from
                    : this.#toTick(
                          from - (direction * (equity - limit)) / each,
                      ),
            ...(ever >= today
                ? { id: 'drawdown', halt: 'for good' }
                : { id: 'loss of the day', halt: 'today' }),
        }
    }

    /** What was borrowed since the last bar has its price, which is one of the fees of what is open. */
    #payForHolding(time: number): void {
        const { short, margin } = this.#settings.holding
        const invested = this.#investedAt(this.#price)
        if (invested === 0 || (short === 0 && margin === 0)) {
            return
        }
        const part = (time - this.#time) / YEAR / 100
        const borrowed = Math.max(
            0,
            invested + this.#others().invested - this.#equityAt(this.#price),
        )
        const cost =
            this.#side === 'short'
                ? invested * short * part
                : Math.min(invested, borrowed) * margin * part
        const quantity = this.#quantityOf(this.#lots)
        for (const lot of this.#lots) {
            lot.fees += (cost * lot.quantity) / quantity
        }
    }

    #investedAt = (price: number): number =>
        this.#lots.length === 0
            ? 0
            : this.#quantityOf(this.#lots) * price * this.#instrument.pointValue

    /** Closes a part of the position when the account no longer has the margin for it: four times what is missing. */
    #callMargin(): void {
        const { margin, shortOfMoney } = this.#settings
        const there = this.#quantityOf(this.#lots)
        if (shortOfMoney !== 'margin call' || margin === 0 || there === 0) {
            return
        }
        const { pointValue, quantityStep } = this.#instrument
        const each = this.#price * pointValue
        const missing = there * each * margin - this.#equityAt(this.#price)
        const cover = downToStep(missing / margin / each, quantityStep)
        if (cover > 0) {
            this.close({
                id: 'margin call',
                quantity: Math.min(there, 4 * cover),
                now: true,
            })
        }
    }

    /** What the price meets first. Of two at the same price, a market order comes before one that waits, then the older one. */
    #isBefore(
        hit: Hit,
        order: Working,
        other: { order: Working; hit: Hit },
        at: number,
    ): boolean {
        const nearer = Math.abs(hit.price - at) - Math.abs(other.hit.price - at)
        if (nearer !== 0) {
            return nearer < 0
        }
        const isNow = this.#isAtMarket(order)

        return isNow === this.#isAtMarket(other.order)
            ? order.turn < other.order.turn
            : isNow
    }

    #isAtMarket = (order: Working): boolean =>
        isClose(order) ||
        (!isLeaving(order) &&
            order.limit === undefined &&
            order.stop === undefined)

    #hitOf(order: Working, from: number, to: number): Hit | undefined {
        if (isLeaving(order)) {
            return this.#hitOfExit(order, from, to)
        }
        const { side, limit, stop } = order
        if (stop !== undefined) {
            const price = meetsStop(side, stop, from, to)

            return price === undefined
                ? undefined
                : { price, does: limit === undefined ? 'market' : 'limit' }
        }
        if (limit === undefined) {
            return { price: from, does: 'market' }
        }
        const price = this.#meetsLimit(side, limit, from, to)

        return price === undefined ? undefined : { price, does: 'fill' }
    }

    /** With `beyond` the price has to go past the limit, and it still fills at the limit. */
    #meetsLimit(
        side: OrderSide,
        limit: number,
        from: number,
        to: number,
    ): number | undefined {
        const beyond =
            (side === 'buy' ? -1 : 1) *
            this.#settings.beyond *
            this.#instrument.minMove
        const met = meetsLimit(side, this.#toTick(limit + beyond), from, to)

        return met === undefined || beyond === 0
            ? met
            : side === 'buy'
              ? Math.min(limit, Math.max(met, from))
              : Math.max(limit, Math.min(met, from))
    }

    #hitOfExit(order: Leaving, from: number, to: number): Hit | undefined {
        const lots = this.#lotsFor(order)
        if (lots.length === 0) {
            return undefined
        }
        if (order.kind === 'close') {
            return { price: from, does: 'market' }
        }
        const side = this.#side === 'long' ? 'sell' : 'buy'
        const { limit, stop } = this.#levelsOf(order, lots)
        // When both are met at once, the loss counts.
        const lost =
            stop === undefined ? undefined : meetsStop(side, stop, from, to)
        if (lost !== undefined) {
            return { price: lost, does: 'market' }
        }
        const won =
            limit === undefined
                ? undefined
                : this.#meetsLimit(side, limit, from, to)

        return won === undefined ? undefined : { price: won, does: 'fill' }
    }

    /** The prices of an exit, for what it gets out of. */
    #levelsOf(order: Leaving, lots: Lot[]) {
        const quantity = this.#quantityOf(lots)
        const entry = sum(lots.map(lot => lot.price * lot.quantity)) / quantity
        const direction = this.#side === 'long' ? 1 : -1
        const priceOf = (level: Level, sign: number) =>
            this.#toTick(
                typeof level === 'number'
                    ? level
                    : entry + sign * direction * distanceOf(level, entry),
            )
        const stops: number[] = []
        if (order.stopLoss !== undefined) {
            stops.push(priceOf(order.stopLoss, -1))
        }
        if (order.trail !== undefined && order.best !== undefined) {
            stops.push(
                this.#toTick(
                    order.best - direction * distanceOf(order.trail.by, entry),
                ),
            )
        }

        return {
            limit:
                order.takeProfit === undefined
                    ? undefined
                    : priceOf(order.takeProfit, 1),
            // The nearer one.
            stop:
                stops.length === 0
                    ? undefined
                    : direction *
                      Math.max(...stops.map(one => direction * one)),
            trailAfter:
                order.trail?.after === undefined
                    ? undefined
                    : priceOf(order.trail.after, 1),
        }
    }

    #fill(order: Working, { price: met, does }: Hit): void {
        this.#orders = this.#orders.filter(one => one !== order)
        const side = isLeaving(order)
            ? this.#side === 'long'
                ? 'sell'
                : 'buy'
            : order.side
        const { minMove } = this.#instrument
        const price =
            does === 'market'
                ? clean(
                      met +
                          (side === 'buy' ? 1 : -1) *
                              this.#settings.slippage *
                              minMove,
                  )
                : met
        const opposite =
            this.#lots.length > 0 && sideOf(this.#side) !== side
                ? this.#quantityOf(this.#lots)
                : 0
        let closing: number
        let opening = 0
        if (isLeaving(order)) {
            const there = this.#quantityOf(this.#lotsFor(order))
            closing = this.#leavingOf(order, there)
        } else if (order.kind === 'entry') {
            closing = opposite
            opening = order.quantity
            if (this.#isFull(order.side === 'buy' ? 'long' : 'short')) {
                this.#refuse(order.id, 'too many entries')
                this.#dropUseless()

                return
            }
        } else {
            closing = Math.min(opposite, order.quantity)
            opening = clean(order.quantity - closing)
        }
        const affordable =
            this.#settings.shortOfMoney === 'smaller'
                ? this.#affordable(opening, closing, price)
                : opening
        if (affordable < opening) {
            this.#refuse(order.id, 'not enough money')
            opening = affordable
        }
        const room = Math.max(
            0,
            (this.#settings.rules.quantity ?? Infinity) -
                (closing > 0 ? 0 : this.#quantityOf(this.#lots)),
        )
        if (room < opening) {
            this.#refuse(order.id, 'against the rules')
            opening = room
        }
        const quantity = clean(closing + opening)
        if (quantity > 0) {
            this.#ordersToday += 1
            const fee = this.#feeOf(quantity, price)
            this.fills.push({
                id: order.id,
                side,
                quantity,
                price,
                fee,
                time: this.#time,
            })
            this.#closeLots(
                closing,
                price,
                (fee * closing) / quantity,
                order.id,
                isLeaving(order) && this.#settings.closes === 'its entry'
                    ? this.#lotsFor(order)
                    : this.#lots,
                isLeaving(order) || opening === 0 ? undefined : order,
            )
            if (isLeaving(order) && this.#isAwaiting(order)) {
                this.#orders.push(this.#forTheNext(order))
            }
            if (opening > 0) {
                this.#side = side === 'buy' ? 'long' : 'short'
                this.#opened += 1
                this.#lots.push({
                    id: order.id,
                    number: this.#opened,
                    quantity: opening,
                    bought: opening,
                    price,
                    time: this.#time,
                    index: this.#index,
                    fees: (fee * opening) / quantity,
                    high: price,
                    low: price,
                })
                for (const one of this.#orders) {
                    if (isLeaving(one) && this.#lotsFor(one).length > 0) {
                        one.isBound = true
                    }
                }
            }
        }
        if (!isLeaving(order) && order.group !== undefined) {
            this.#tellGroup(order.group, quantity)
        }
        this.#dropUseless()
        this.mostInvested = Math.max(
            this.mostInvested,
            this.#investedAt(price) + this.#others().invested,
        )
        this.#moveTo(this.#price)
    }

    /** How much an exit gets out of. What older exits of a part are for is theirs. */
    #leavingOf(order: Leaving, there: number): number {
        const lots = this.#lotsFor(order)
        const partOf = (one: Leaving): number | undefined =>
            typeof one.quantity === 'object'
                ? downToStep(
                      (sum(this.#lotsFor(one).map(({ bought }) => bought)) *
                          one.quantity.percent) /
                          100,
                      this.#instrument.quantityStep,
                  )
                : one.quantity
        const others =
            order.kind === 'close'
                ? 0
                : sum(
                      this.#orders.map(one =>
                          one.kind === 'exit' &&
                          one.entry === order.entry &&
                          one.turn < order.turn &&
                          this.#lotsFor(one).some(lot => lots.includes(lot))
                              ? (partOf(one) ?? 0)
                              : 0,
                      ),
                  )

        return Math.max(
            0,
            Math.min(partOf(order) ?? there, clean(there - others)),
        )
    }

    #tellGroup({ name, onFill }: Group, filled: number): void {
        this.#orders = this.#orders.flatMap(order => {
            if (isLeaving(order) || order.group?.name !== name) {
                return [order]
            }
            const quantity = clean(order.quantity - filled)

            return onFill === 'cancel' || quantity <= 0
                ? []
                : [{ ...order, quantity }]
        })
    }

    #closeLots(
        quantity: number,
        price: number,
        fee: number,
        id: string,
        lots: Lot[],
        coming: Waiting | undefined,
    ): void {
        let left = quantity
        for (const lot of lots) {
            if (left <= 0) {
                break
            }
            const closed = Math.min(lot.quantity, left)
            const entryFees = (lot.fees * closed) / lot.quantity
            const trade = this.#tradeOf(
                lot,
                closed,
                price,
                entryFees + (fee * closed) / quantity,
                { id, time: this.#time, price },
            )
            this.trades.push(trade)
            this.#made += trade.net
            lot.quantity = clean(lot.quantity - closed)
            lot.fees -= entryFees
            left = clean(left - closed)
        }
        this.#lots = this.#lots.filter(lot => lot.quantity > 0)
        // The prices of an exit are those of the position it was for. The next one must not get them, unless it was given for that too.
        this.#orders = this.#orders.flatMap(order =>
            !isLeaving(order) ||
            !order.isBound ||
            this.#lotsFor(order).length > 0
                ? [order]
                : this.#isAwaiting(order, coming)
                  ? [this.#forTheNext(order)]
                  : [],
        )
    }

    /** Whether an entry that an exit was given for still waits, or comes right now. */
    #isAwaiting = ({ awaits }: Leaving, coming?: Waiting): boolean =>
        awaits.length > 0 &&
        [...this.#orders, ...(coming === undefined ? [] : [coming])].some(
            one => !isLeaving(one) && awaits.includes(one.first),
        )

    /** The same exit, for the entry that still waits and not for what is open. */
    #forTheNext = (order: Leaving): Leaving => ({
        ...order,
        best: undefined,
        isBound: false,
        after: this.#opened,
    })

    #tradeOf(
        lot: Lot,
        quantity: number,
        price: number,
        fees: number,
        exit: Trade['exit'],
    ): Trade {
        const madeAt = (at: number) =>
            clean(
                (this.#side === 'long' ? at - lot.price : lot.price - at) *
                    quantity *
                    this.#instrument.pointValue,
            )
        const gross = madeAt(price)

        return {
            side: this.#side,
            quantity,
            entry: { id: lot.id, time: lot.time, price: lot.price },
            exit,
            gross,
            fees: clean(fees),
            net: clean(gross - fees),
            bars: this.#index - lot.index,
            best: Math.max(0, madeAt(lot.high), madeAt(lot.low)),
            worst: Math.min(0, madeAt(lot.high), madeAt(lot.low)),
        }
    }

    /** The price is here now: how good and how bad it was so far, and what follows it. */
    #moveTo(price: number): void {
        this.#price = price
        for (const lot of this.#lots) {
            lot.high = Math.max(lot.high, price)
            lot.low = Math.min(lot.low, price)
        }
        for (const order of this.#orders) {
            if (order.kind === 'exit' && order.trail !== undefined) {
                this.#follow(order, price)
            }
        }
        const equity = this.#equityAt(price)
        this.#peak = Math.max(this.#peak, equity)
        const below = this.#peak - equity
        this.maxDrawdown = Math.max(this.maxDrawdown, below)
        this.maxDrawdownPercent = Math.max(
            this.maxDrawdownPercent,
            (100 * below) / this.#peak,
        )
    }

    #follow(order: Leaving, price: number): void {
        const lots = this.#lotsFor(order)
        if (lots.length === 0) {
            return
        }
        const direction = this.#side === 'long' ? 1 : -1
        if (order.best === undefined) {
            const { trailAfter } = this.#levelsOf(order, lots)
            if (
                trailAfter === undefined ||
                direction * price >= direction * trailAfter
            ) {
                order.best = price
            }
        } else if (direction * price > direction * order.best) {
            order.best = price
        }
    }

    #add(order: Omit<Waiting, 'turn' | 'first'> | Omit<Leaving, 'turn'>): void {
        this.#turn += 1
        const turn = this.#turn
        const old = this.#orders.find(({ id }) => id === order.id)
        const isMoved =
            old !== undefined &&
            !isLeaving(old) &&
            'side' in order &&
            old.side === order.side
        this.#orders = [
            ...this.#orders.filter(one => one !== old),
            'side' in order
                ? { ...order, turn, first: isMoved ? old.first : turn }
                : { ...order, turn },
        ]
    }

    /** An exit is of no use when what it was for is gone and will not come. */
    #dropUseless(): void {
        this.#orders = this.#orders.filter(
            order =>
                !isLeaving(order) ||
                this.#lotsFor(order).length > 0 ||
                (order.after === 0
                    ? this.#hasSomethingFor(order.entry)
                    : this.#isAwaiting(order)),
        )
    }

    #isFull = (side: Side): boolean =>
        this.#side === side &&
        this.#lots.length >= Math.max(1, this.#settings.entries)

    #hasSomethingFor = (entry: string | undefined): boolean =>
        this.#lotsOf(entry).length > 0 ||
        this.#orders.some(
            order =>
                !isLeaving(order) &&
                (entry === undefined || order.id === entry),
        )

    #lotsOf = (entry: string | undefined): Lot[] =>
        entry === undefined
            ? this.#lots
            : this.#lots.filter(({ id }) => id === entry)

    /** What an exit gets out of now. */
    #lotsFor = ({ entry, after }: Leaving): Lot[] =>
        this.#lotsOf(entry).filter(({ number }) => number > after)

    #quantityOf = (lots: Lot[]): number =>
        clean(sum(lots.map(({ quantity }) => quantity)))

    #quantityFor(size: Size, price: number): number {
        const { pointValue, quantityStep } = this.#instrument
        const value = price * pointValue
        const quantity =
            'quantity' in size
                ? size.quantity
                : 'cash' in size
                  ? size.cash / value
                  : (this.equity * size.percentOfEquity) / 100 / value

        return downToStep(quantity, quantityStep)
    }

    /** How much of what an order opens the account can pay for. */
    #affordable(opening: number, closing: number, price: number): number {
        const { margin } = this.#settings
        if (margin === 0 || opening === 0) {
            return opening
        }
        const { pointValue, quantityStep } = this.#instrument
        const kept = closing > 0 ? 0 : this.#quantityOf(this.#lots)
        const most =
            (this.#equityAt(price) / margin - this.#others().invested) /
                (price * pointValue) -
            kept

        return Math.min(opening, Math.max(0, downToStep(most, quantityStep)))
    }

    #feeOf(quantity: number, price: number): number {
        const {
            percent = 0,
            perUnit = 0,
            perOrder = 0,
            minimum = 0,
        } = this.#settings.commission
        const value = quantity * price * this.#instrument.pointValue

        return clean(
            Math.max(
                minimum,
                perOrder + perUnit * quantity + (percent / 100) * value,
            ),
        )
    }

    #profitAt(price: number): number {
        const direction = this.#side === 'long' ? 1 : -1

        return sum(
            this.#lots.map(
                lot =>
                    direction *
                    (price - lot.price) *
                    lot.quantity *
                    this.#instrument.pointValue,
            ),
        )
    }

    #equityAt = (price: number): number =>
        this.#settings.capital + this.#others().made + this.#ownAt(price)

    #ownAt = (price: number): number =>
        this.#made +
        (this.#lots.length === 0 ? 0 : this.#profitAt(price)) -
        sum(this.#lots.map(({ fees }) => fees))

    #pricesOf = (prices: {
        limit: number | undefined
        stop: number | undefined
    }) => ({
        limit:
            prices.limit === undefined ? undefined : this.#toTick(prices.limit),
        stop: prices.stop === undefined ? undefined : this.#toTick(prices.stop),
    })

    #toTick = (price: number): number => toStep(price, this.#instrument.minMove)

    #refuse(id: string, reason: Refusal['reason']): void {
        this.refusals.push({ id, time: this.#time, reason })
    }
}

const distanceOf = (
    level: { points: number } | { percent: number },
    entry: number,
): number => ('points' in level ? level.points : (entry * level.percent) / 100)
