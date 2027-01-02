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
    /** Its prices, as they were worked out last. */
    levels: Levels | null
}

/** The prices of an exit. They stay the same until what is open changes, or the best price it follows. */
interface Levels {
    /** Of which state of the lots, and of which best price. */
    state: number
    best: number | undefined
    limit: number | undefined
    /** Where the price has to go for the limit, which can be past it. */
    touch: number | undefined
    stop: number | undefined
    trailAfter: number | undefined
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

const isOf = (
    { id, number }: Lot,
    entry: string | undefined,
    after: number,
): boolean => number > after && (entry === undefined || id === entry)

const isClose = (order: Working): boolean => order.kind === 'close'

const isAtMarket = (order: Working): boolean =>
    isLeaving(order)
        ? order.kind === 'close'
        : order.limit === undefined && order.stop === undefined

/** The way through a bar is not known. As in most backtesters, the price goes first to the end that is nearer to the open. */
const isHighFirst = ({ open, high, low }: Bar): boolean =>
    high - open < open - low

const wayThrough = (bar: Bar): number[] => {
    const { open, high, low, close } = bar

    return isHighFirst(bar)
        ? [open, high, low, close]
        : [open, low, high, close]
}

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
const NO_LOTS: Lot[] = []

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
    /** The sums of the lots: how much is open, what was paid for it, and what the entries cost. Each change of the lots works them out again. */
    #quantity = 0
    #paid = 0
    #fees = 0
    /** Goes up with each change of the lots. */
    #state = 0
    /**
     * What a price has to get to before anything happens: as high as `#above`, or as low as `#below`. Nearly every bar stays between them, and then only
     * the worth of the account has to be looked at. They count only while `#isKnown`, which every change of the orders and the lots ends.
     */
    #isKnown = false
    #above = Infinity
    #below = -Infinity
    /** Whether an order fills at any price, or follows the price. */
    #isBusy = false
    /** Whether an exit that waits follows the price. */
    #isTrailing = false
    /** The last bar that every order still waits in. */
    #until = Infinity
    /** The last worth of the account, before and after its last digits were cleaned. */
    #worth = Number.NaN
    #cleaned = Number.NaN
    #peak: number
    #others: () => Others
    #clock: ((time: number) => Clock) | null
    /** The hours of the rules, in minutes of the day. */
    #hours: { from: number; to: number } | null
    /** Whether a rule looks at what the account is worth, or at how many orders there were. */
    #hasLimits: boolean
    /** Whether it costs something to hold a position. */
    #isHoldingPaid: boolean
    /** Whether the money can run out while something is open. */
    #canMarginCall: boolean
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
        const { drawdown, dayLoss, ordersADay, losingDays, hours } =
            settings.rules
        this.#hours =
            hours === undefined
                ? null
                : { from: minuteOf(hours.from), to: minuteOf(hours.to) }
        this.#hasLimits =
            drawdown !== undefined ||
            dayLoss !== undefined ||
            ordersADay !== undefined
        const { short, margin } = settings.holding
        this.#isHoldingPaid = short !== 0 || margin !== 0
        this.#canMarginCall =
            settings.shortOfMoney === 'margin call' && settings.margin !== 0
        this.#clock = [dayLoss, ordersADay, losingDays, hours].every(
            rule => rule === undefined,
        )
            ? null
            : clockIn(settings.timezone)
    }

    get position(): Position {
        const quantity = this.#quantity

        return {
            side: quantity === 0 ? null : this.#side,
            quantity,
            size: this.#side === 'long' ? quantity : -quantity || 0,
            price: quantity === 0 ? Number.NaN : clean(this.#paid / quantity),
            profit: clean(this.#profitAt(this.#price)),
        }
    }

    /** Whether something is open. */
    get isOpen(): boolean {
        return this.#quantity > 0
    }

    /** What this symbol adds to the account. */
    get share(): Others {
        return {
            made: this.#ownAt(this.#price),
            invested: this.#investedAt(this.#price),
        }
    }

    get equity(): number {
        const worth = this.#equityAt(this.#price)
        if (worth !== this.#worth) {
            this.#worth = worth
            this.#cleaned = clean(worth)
        }

        return this.#cleaned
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
            levels: null,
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
            levels: null,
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
        this.#isKnown = false
        this.#orders = this.#orders.filter(order => order.id !== id)
        this.#dropUseless()
    }

    cancelAll(): void {
        this.#isKnown = false
        this.#orders = []
    }

    /** The next bar: what waits is filled on the way through it. */
    walk(bar: Bar, inside: readonly Bar[] = []): void {
        this.#open(bar.time, bar.open)
        if (inside.length > 1) {
            this.#jump(bar.open)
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
        if (this.#passes(bar)) {
            return
        }
        const { open, high, low, close } = bar
        this.#jump(open)
        if (isHighFirst(bar)) {
            this.go(high)
            this.go(low)
        } else {
            this.go(low)
            this.go(high)
        }
        this.go(close)
    }

    /** A bar opens. The price jumps there, and what waits in between is filled at the open. */
    start(time: number, open: number): void {
        this.#open(time, open)
        this.#jump(open)
    }

    #open(time: number, open: number): void {
        if (this.#isHoldingPaid) {
            this.#payForHolding(time)
        }
        this.#index += 1
        this.#time = time
        if (!this.#isKnown) {
            this.#know()
        }
        if (this.#until < this.#index) {
            this.#orders = this.#orders.filter(
                order => isLeaving(order) || order.until >= this.#index,
            )
            this.#dropUseless()
        }
        if (this.#clock !== null) {
            this.#beginDay(this.#clock(time), open)
        }
    }

    /** Goes through a whole bar at once when nothing can happen in it, which is so for most of them. Otherwise it does nothing and gives false. */
    #passes(bar: Bar): boolean {
        const { open, high, low, close } = bar
        if (!this.#isKnown) {
            this.#know()
        }
        const isOpen = this.#lots.length > 0
        if (this.#isBusy || (isOpen && this.#canMarginCall)) {
            return false
        }
        const top = Math.max(open, high, low, close)
        const bottom = Math.min(open, high, low, close)
        if (!(top < this.#above && bottom > this.#below)) {
            return false
        }
        if (this.#hasLimits && this.#halt === 'no') {
            if (isOpen) {
                return false
            }
            this.#moveTo(open)
            if (this.#ruleBroken(open, open) !== undefined) {
                return false
            }
        }
        if (!isOpen) {
            // The account is worth the same at every price.
            this.#price = close
            this.#weigh(this.#equityAt(close))

            return true
        }
        for (const lot of this.#lots) {
            lot.high = Math.max(lot.high, top)
            lot.low = Math.min(lot.low, bottom)
        }
        const before = this.#settings.capital + this.#others().made
        this.#price = close
        // The account is worth the most at one end of the bar, and the least at the other.
        const atTop = before + this.#ownAt(top)
        const atBottom = before + this.#ownAt(bottom)
        if (
            Math.max(atTop, atBottom) < this.#peak &&
            this.#peak - Math.min(atTop, atBottom) <= this.maxDrawdown
        ) {
            return true
        }
        this.#weigh(before + this.#ownAt(open))
        if (isHighFirst(bar)) {
            this.#weigh(before + this.#ownAt(high))
            this.#weigh(before + this.#ownAt(low))
        } else {
            this.#weigh(before + this.#ownAt(low))
            this.#weigh(before + this.#ownAt(high))
        }
        this.#weigh(before + this.#ownAt(close))

        return true
    }

    /** Finds out at which prices the orders that wait do something. */
    #know(): void {
        let above = Infinity
        let below = -Infinity
        let until = Infinity
        this.#isBusy = false
        this.#isTrailing = false
        for (const order of this.#orders) {
            let rises: number | undefined
            let falls: number | undefined
            if (isLeaving(order)) {
                this.#isTrailing ||= order.trail !== undefined
                if (!this.#hasLotsFor(order)) {
                    continue
                }
                if (order.kind === 'close' || order.trail !== undefined) {
                    this.#isBusy = true
                    continue
                }
                const { touch, stop } = this.#levelsOf(order)
                const isLong = this.#side === 'long'
                rises = isLong ? touch : stop
                falls = isLong ? stop : touch
            } else {
                const { side, limit, stop } = order
                until = Math.min(until, order.until)
                if (stop !== undefined) {
                    rises = side === 'buy' ? stop : undefined
                    falls = side === 'buy' ? undefined : stop
                } else if (limit === undefined) {
                    this.#isBusy = true
                } else {
                    const touch = this.#touchOf(side, limit)
                    rises = side === 'buy' ? undefined : touch
                    falls = side === 'buy' ? touch : undefined
                }
            }
            // A price that is no number is never met.
            if (rises !== undefined && rises < above) {
                above = rises
            }
            if (falls !== undefined && falls > below) {
                below = falls
            }
        }
        this.#above = above
        this.#below = below
        this.#until = until
        this.#isKnown = true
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

    /** Whether no order does anything between two prices. */
    #isQuiet(from: number, to: number): boolean {
        if (!this.#isKnown) {
            this.#know()
        }

        return (
            !this.#isBusy &&
            Math.max(from, to) < this.#above &&
            Math.min(from, to) > this.#below
        )
    }

    #fillBetween(from: number, to: number): void {
        let at = from
        for (;;) {
            let order: Working | undefined
            let hit: Hit | undefined
            if (!this.#isQuiet(at, to)) {
                for (const one of this.#orders) {
                    const its = this.#hitOf(one, at, to)
                    if (
                        its !== undefined &&
                        (order === undefined ||
                            hit === undefined ||
                            this.#isBefore(its, one, hit, order, at))
                    ) {
                        order = one
                        hit = its
                    }
                }
            }
            const broken = this.#hasLimits
                ? this.#ruleBroken(at, to)
                : undefined
            if (
                broken !== undefined &&
                (hit === undefined ||
                    Math.abs(broken.price - at) <= Math.abs(hit.price - at))
            ) {
                at = broken.price
                this.#moveTo(at)
                this.#stopTrading(broken.id, broken.halt)
                continue
            }
            if (order === undefined || hit === undefined) {
                break
            }
            at = hit.price
            this.#moveTo(at)
            if (hit.does === 'limit' && !isLeaving(order)) {
                order.stop = undefined
                this.#isKnown = false
            } else {
                this.#fill(order, hit)
            }
        }
        this.#moveTo(to)
        if (this.#canMarginCall) {
            this.#callMargin()
        }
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
        const { losingDays = Infinity } = this.#settings.rules
        const hours = this.#hours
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
            const isLeft = hours !== null && this.#day !== ''
            this.#day = day
            this.#halt = this.#halt === 'today' ? 'no' : this.#halt
            this.#moveTo(open)
            if (this.#losingDays >= losingDays) {
                this.#stopTrading('losing days', 'for good')
            } else if (isLeft) {
                this.#stopTrading('end of the day', this.#halt)
            }
        }
        if (hours !== null) {
            const now = hour * 60 + minute
            const isAway = now < hours.from || now >= hours.to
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
        const each = this.#quantity * this.#instrument.pointValue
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
        for (const lot of this.#lots) {
            lot.fees += (cost * lot.quantity) / this.#quantity
        }
        this.#addUp()
    }

    #investedAt(price: number): number {
        return this.#lots.length === 0
            ? 0
            : this.#quantity * price * this.#instrument.pointValue
    }

    /** The lots are others now. */
    #addUp(): void {
        let paid = 0
        let fees = 0
        for (const lot of this.#lots) {
            paid += lot.price * lot.quantity
            fees += lot.fees
        }
        this.#quantity = this.#quantityOf(this.#lots)
        this.#paid = paid
        this.#fees = fees
        this.#state += 1
        this.#isKnown = false
    }

    /** Closes a part of the position when the account no longer has the margin for it: four times what is missing. */
    #callMargin(): void {
        const { margin } = this.#settings
        const there = this.#quantity
        if (there === 0) {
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
        otherHit: Hit,
        other: Working,
        at: number,
    ): boolean {
        const nearer = Math.abs(hit.price - at) - Math.abs(otherHit.price - at)
        if (nearer !== 0) {
            return nearer < 0
        }
        const isNow = isAtMarket(order)

        return isNow === isAtMarket(other) ? order.turn < other.turn : isNow
    }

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
        const price = this.#meetsLimit(
            side,
            limit,
            this.#touchOf(side, limit),
            from,
            to,
        )

        return price === undefined ? undefined : { price, does: 'fill' }
    }

    /** Where the price has to go before a limit fills. With `beyond` it has to go past it. */
    #touchOf(side: OrderSide, limit: number): number {
        const { beyond } = this.#settings

        return this.#toTick(
            limit +
                (side === 'buy' ? -1 : 1) * beyond * this.#instrument.minMove,
        )
    }

    /** Also when the price has to go past the limit, it fills at the limit. */
    #meetsLimit(
        side: OrderSide,
        limit: number,
        touch: number,
        from: number,
        to: number,
    ): number | undefined {
        const met = meetsLimit(side, touch, from, to)

        return met === undefined || this.#settings.beyond === 0
            ? met
            : side === 'buy'
              ? Math.min(limit, Math.max(met, from))
              : Math.max(limit, Math.min(met, from))
    }

    #hitOfExit(order: Leaving, from: number, to: number): Hit | undefined {
        if (!this.#hasLotsFor(order)) {
            return undefined
        }
        if (order.kind === 'close') {
            return { price: from, does: 'market' }
        }
        const side = this.#side === 'long' ? 'sell' : 'buy'
        const { limit, touch, stop } = this.#levelsOf(order)
        // When both are met at once, the loss counts.
        const lost =
            stop === undefined ? undefined : meetsStop(side, stop, from, to)
        if (lost !== undefined) {
            return { price: lost, does: 'market' }
        }
        const won =
            limit === undefined || touch === undefined
                ? undefined
                : this.#meetsLimit(side, limit, touch, from, to)

        return won === undefined ? undefined : { price: won, does: 'fill' }
    }

    /** The prices of an exit, for what it gets out of. */
    #levelsOf(order: Leaving): Levels {
        const { levels: known, best } = order
        if (
            known !== null &&
            known.state === this.#state &&
            known.best === best
        ) {
            return known
        }
        const lots = this.#lotsFor(order)
        const isAll = lots === this.#lots
        const entry =
            (isAll
                ? this.#paid
                : sum(lots.map(lot => lot.price * lot.quantity))) /
            (isAll ? this.#quantity : this.#quantityOf(lots))
        const direction = this.#side === 'long' ? 1 : -1
        const priceOf = (level: Level, sign: number) =>
            this.#toTick(
                typeof level === 'number'
                    ? level
                    : entry + sign * direction * distanceOf(level, entry),
            )
        const { stopLoss, takeProfit, trail } = order
        const fixed = stopLoss === undefined ? undefined : priceOf(stopLoss, -1)
        const following =
            trail === undefined || best === undefined
                ? undefined
                : this.#toTick(best - direction * distanceOf(trail.by, entry))
        const limit =
            takeProfit === undefined ? undefined : priceOf(takeProfit, 1)
        const levels: Levels = {
            state: this.#state,
            best,
            limit,
            touch:
                limit === undefined
                    ? undefined
                    : this.#touchOf(
                          this.#side === 'long' ? 'sell' : 'buy',
                          limit,
                      ),
            // The nearer one.
            stop:
                fixed === undefined
                    ? following
                    : following === undefined
                      ? fixed
                      : direction *
                        Math.max(direction * fixed, direction * following),
            trailAfter:
                trail?.after === undefined
                    ? undefined
                    : priceOf(trail.after, 1),
        }
        order.levels = levels

        return levels
    }

    #fill(order: Working, { price: met, does }: Hit): void {
        this.#isKnown = false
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
                ? this.#quantity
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
                (closing > 0 ? 0 : this.#quantity),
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
                this.#addUp()
                for (const one of this.#orders) {
                    if (isLeaving(one) && this.#hasLotsFor(one)) {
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
        this.#addUp()
        // The prices of an exit are those of the position it was for. The next one must not get them, unless it was given for that too.
        this.#orders = this.#orders.flatMap(order =>
            !isLeaving(order) || !order.isBound || this.#hasLotsFor(order)
                ? [order]
                : this.#isAwaiting(order, coming)
                  ? [this.#forTheNext(order)]
                  : [],
        )
    }

    /** Whether an entry that an exit was given for still waits, or comes right now. */
    #isAwaiting({ awaits }: Leaving, coming?: Waiting): boolean {
        return (
            awaits.length > 0 &&
            (this.#orders.some(
                one => !isLeaving(one) && awaits.includes(one.first),
            ) ||
                (coming !== undefined && awaits.includes(coming.first)))
        )
    }

    /** The same exit, for the entry that still waits and not for what is open. */
    #forTheNext(order: Leaving): Leaving {
        return {
            ...order,
            best: undefined,
            isBound: false,
            levels: null,
            after: this.#opened,
        }
    }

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
        if (!this.#isKnown || this.#isTrailing) {
            for (const order of this.#orders) {
                if (order.kind === 'exit' && order.trail !== undefined) {
                    this.#follow(order, price)
                }
            }
        }
        this.#weigh(this.#equityAt(price))
    }

    /** The account is worth this much now: how high it got, and how deep it fell. */
    #weigh(equity: number): void {
        if (equity >= this.#peak) {
            this.#peak = equity
        } else if (this.#peak - equity > this.maxDrawdown) {
            // A fall that is not deeper in money is not deeper in percent of a higher peak either.
            this.maxDrawdown = this.#peak - equity
            this.maxDrawdownPercent = Math.max(
                this.maxDrawdownPercent,
                (100 * this.maxDrawdown) / this.#peak,
            )
        }
    }

    #follow(order: Leaving, price: number): void {
        if (!this.#hasLotsFor(order)) {
            return
        }
        const direction = this.#side === 'long' ? 1 : -1
        if (order.best === undefined) {
            const { trailAfter } = this.#levelsOf(order)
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
        this.#isKnown = false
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
        this.#isKnown = false
        this.#orders = this.#orders.filter(
            order =>
                !isLeaving(order) ||
                this.#hasLotsFor(order) ||
                (order.after === 0
                    ? this.#hasSomethingFor(order.entry)
                    : this.#isAwaiting(order)),
        )
    }

    #isFull(side: Side): boolean {
        return (
            this.#side === side &&
            this.#lots.length >= Math.max(1, this.#settings.entries)
        )
    }

    #hasSomethingFor(entry: string | undefined): boolean {
        return (
            this.#lotsOf(entry).length > 0 ||
            this.#orders.some(
                order =>
                    !isLeaving(order) &&
                    (entry === undefined || order.id === entry),
            )
        )
    }

    #lotsOf(entry: string | undefined): Lot[] {
        return this.#lotsSince(entry, 0)
    }

    /** What an exit gets out of now. */
    #lotsFor({ entry, after }: Leaving): Lot[] {
        return this.#lotsSince(entry, after)
    }

    /** The lots themselves when it is all of them, as it mostly is. */
    #lotsSince(entry: string | undefined, after: number): Lot[] {
        const lots = this.#lots
        let count = 0
        for (const lot of lots) {
            count += isOf(lot, entry, after) ? 1 : 0
        }

        return count === lots.length
            ? lots
            : count === 0
              ? NO_LOTS
              : lots.filter(lot => isOf(lot, entry, after))
    }

    #hasLotsFor({ entry, after }: Leaving): boolean {
        for (const lot of this.#lots) {
            if (isOf(lot, entry, after)) {
                return true
            }
        }

        return false
    }

    #quantityOf(lots: Lot[]): number {
        let quantity = 0
        for (const lot of lots) {
            quantity += lot.quantity
        }

        return clean(quantity)
    }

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
        const kept = closing > 0 ? 0 : this.#quantity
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
        const { pointValue } = this.#instrument
        let profit = 0
        for (const lot of this.#lots) {
            profit +=
                direction * (price - lot.price) * lot.quantity * pointValue
        }

        return profit
    }

    #equityAt(price: number): number {
        return this.#settings.capital + this.#others().made + this.#ownAt(price)
    }

    #ownAt(price: number): number {
        return this.#made + this.#profitAt(price) - this.#fees
    }

    #pricesOf = (prices: {
        limit: number | undefined
        stop: number | undefined
    }) => ({
        limit:
            prices.limit === undefined ? undefined : this.#toTick(prices.limit),
        stop: prices.stop === undefined ? undefined : this.#toTick(prices.stop),
    })

    #toTick(price: number): number {
        return toStep(price, this.#instrument.minMove)
    }

    #refuse(id: string, reason: Refusal['reason']): void {
        this.refusals.push({ id, time: this.#time, reason })
    }
}

const distanceOf = (
    level: { points: number } | { percent: number },
    entry: number,
): number => ('points' in level ? level.points : (entry * level.percent) / 100)
