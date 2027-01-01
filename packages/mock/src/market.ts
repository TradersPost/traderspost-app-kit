// Invented market data. The price of a symbol is a function of the time, so that bars, quotes and streams always agree and nothing is stored.
import {
    dayOf,
    hoursOf,
    inNewYork,
    isoDay,
    lastOpen,
    lastTradingDay,
    newYorkDay,
} from './hours.ts'

export interface Listing {
    symbol: string
    assetClass:
        | 'us_equity'
        | 'crypto'
        | 'forex'
        | 'futures'
        | 'option'
        | 'index'
        | 'index_options'
    about: string
    /** Where it trades, as the API names it. Left out for what was only recorded. */
    exchange?: string
    price: number
    minMove: string
    pointValue: string
    /** The current contract of a future. */
    contract?: string
    /** The one after it. */
    nextContract?: string
}

const stock = (
    symbol: string,
    about: string,
    price: number,
    exchange = 'NASDAQ',
): Listing => ({
    symbol,
    about,
    price,
    exchange,
    assetClass: 'us_equity',
    minMove: '0.01',
    pointValue: '1',
})
const coin = (symbol: string, about: string, price: number): Listing => ({
    ...stock(symbol, about, price, 'CRYPTO'),
    assetClass: 'crypto',
    minMove: price > 10 ? '0.01' : '0.0001',
})
const pair = (symbol: string, about: string, price: number): Listing => ({
    ...stock(symbol, about, price, 'FOREX'),
    assetClass: 'forex',
    minMove: price > 10 ? '0.001' : '0.00001',
})
const future = (
    symbol: string,
    about: string,
    price: number,
    [minMove, pointValue]: [string, string],
    exchange = 'CME',
): Listing => ({
    symbol,
    about,
    price,
    exchange,
    minMove,
    pointValue,
    assetClass: 'futures',
    contract: `${symbol}${quarterAfter(new Date())}`,
    nextContract: `${symbol}${quarterAfter(new Date(), 1)}`,
})

export const LISTINGS: Listing[] = [
    stock('AAPL', 'Apple Inc.', 340),
    stock('AMZN', 'Amazon.com Inc.', 260),
    stock('MSFT', 'Microsoft Corporation', 540),
    stock('NVDA', 'NVIDIA Corporation', 210),
    stock('QQQ', 'Nasdaq 100 ETF', 680),
    stock('SPY', 'S&P 500 ETF', 740, 'ARCA'),
    stock('TSLA', 'Tesla Inc.', 420),
    coin('BTC-USD', 'Bitcoin', 62_000),
    coin('ETH-USD', 'Ethereum', 3_100),
    coin('SOL-USD', 'Solana', 140),
    pair('EUR/USD', 'Euro / US Dollar', 1.15),
    pair('GBP/USD', 'British Pound / US Dollar', 1.32),
    pair('USD/JPY', 'US Dollar / Japanese Yen', 152),
    future('ES', 'E-mini S&P 500', 7_400, ['0.25', '50']),
    future('NQ', 'E-mini Nasdaq 100', 27_000, ['0.25', '20']),
    future('MES', 'Micro E-mini S&P 500', 7_400, ['0.25', '5']),
    future('MNQ', 'Micro E-mini Nasdaq 100', 27_000, ['0.25', '2']),
    future('CL', 'Crude Oil', 71, ['0.01', '1000'], 'NYMEX'),
    future('GC', 'Gold', 4_200, ['0.1', '100'], 'COMEX'),
    // New ones go to the end: the place of each is its id.
    stock('GOOGL', 'Alphabet Inc.', 330),
    stock('META', 'Meta Platforms Inc.', 720),
    stock('AMD', 'Advanced Micro Devices Inc.', 230),
    stock('JPM', 'JPMorgan Chase & Co.', 310, 'NYSE'),
    stock('KO', 'The Coca-Cola Company', 72, 'NYSE'),
    stock('F', 'Ford Motor Company', 13, 'NYSE'),
    stock('IWM', 'Russell 2000 ETF', 250, 'ARCA'),
    coin('DOGE-USD', 'Dogecoin', 0.16),
    coin('LTC-USD', 'Litecoin', 95),
    pair('AUD/USD', 'Australian Dollar / US Dollar', 0.66),
    pair('USD/CAD', 'US Dollar / Canadian Dollar', 1.38),
    future('RTY', 'E-mini Russell 2000', 2_550, ['0.1', '50']),
    future('M2K', 'Micro E-mini Russell 2000', 2_550, ['0.1', '5']),
    future('YM', 'E-mini Dow', 48_000, ['1', '5'], 'CBOT'),
    future('SI', 'Silver', 52, ['0.005', '5000'], 'COMEX'),
    {
        ...stock('SPX', 'S&P 500 Index', 7_400, 'CBOE'),
        assetClass: 'index',
    },
]

/** The quarterly contract after a month, as H2027, or one of those that follow it. */
function quarterAfter(month: Date, more = 0): string {
    const quarter = Math.floor((month.getUTCMonth() + 1) / 3) + more

    return `${'HMUZ'[quarter % 4]}${month.getUTCFullYear() + Math.floor(quarter / 4)}`
}

const MINUTE = 60_000
const DAY = 1_440 * MINUTE
/** How long each wave of a price is, and how far it moves it. */
const WAVES = [
    [97 * DAY, 0.12],
    [23 * DAY, 0.05],
    [5.3 * DAY, 0.02],
    [0.7 * DAY, 0.008],
    [171 * MINUTE, 0.004],
    [23 * MINUTE, 0.0015],
    [3.1 * MINUTE, 0.0006],
    [0.21 * MINUTE, 0.0002],
] as const

const seedOf = (symbol: string): number =>
    [...symbol].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7)

/** The same number between -1 and 1 for the same step, and no pattern from step to step. */
function noise(step: number, seed: number): number {
    const value = Math.sin(step * 127.1 + seed * 311.7) * 43_758.5453

    return 2 * (value - Math.floor(value)) - 1
}

/** What moves smoothly from the number of one step to that of the next. */
function wave(at: number, length: number, seed: number): number {
    const step = Math.floor(at / length)
    const part = at / length - step
    const eased = part * part * (3 - 2 * part)

    return noise(step, seed) * (1 - eased) + noise(step + 1, seed) * eased
}

const OPTION = /^([A-Z]+) (\d\d)(\d\d)(\d\d)([CP])([\d.]+)$/

/** What is known of a symbol, contracts of futures and options too. Undefined when there is no such thing. */
export function listingOf(symbol: string): Listing | undefined {
    const found = LISTINGS.find(one =>
        [one.symbol, one.contract, one.nextContract].includes(symbol),
    )
    const [, root = '', , , , side, strike] = OPTION.exec(symbol) ?? []
    const underlying = LISTINGS.find(one => one.symbol === root)

    return (
        found ??
        (['us_equity', 'index'].includes(underlying?.assetClass ?? '')
            ? {
                  symbol,
                  assetClass:
                      underlying?.assetClass === 'index'
                          ? 'index_options'
                          : 'option',
                  about: `${root} ${strike} ${side === 'C' ? 'call' : 'put'}`,
                  price: 0,
                  minMove: '0.01',
                  pointValue: '100',
              }
            : undefined)
    )
}

const rounded = (price: number, { minMove }: Listing): number => {
    const step = Number(minMove)

    return Number((Math.round(price / step) * step).toFixed(8))
}

/** What an option is of: its root, when it ends, and the price it is for. */
export function optionOf(symbol: string) {
    const [, root, year, month, day, side, strike] = OPTION.exec(symbol) ?? []

    return root === undefined
        ? null
        : {
              root,
              expiration: `20${year}-${month}-${day}`,
              type: side === 'C' ? ('call' as const) : ('put' as const),
              strike: String(Number(strike)),
          }
}

/** The price of a symbol at a moment. It keeps its last one while its market is closed, and after it is halted. */
export function priceAt(
    symbol: string,
    asked = now(),
    isExtended = false,
): number {
    const at = isHalted(symbol) ? Math.min(asked, time.from) : asked
    const past = recorded.get(symbol)
    if (past !== undefined) {
        return recordedPrice(past, at)
    }
    const listing = listingOf(symbol)
    if (listing === undefined) {
        throw new Error(`There is no ${symbol}.`)
    }
    if (isOption(listing)) {
        return optionPriceAt(symbol, at)
    }
    const seed = seedOf(listing.symbol)
    const moment = lastTraded(listing.assetClass, at, isExtended)
    const moved = WAVES.reduce(
        (sum, [length, size], i) => sum + size * wave(moment, length, seed + i),
        0,
    )

    return rounded(
        listing.price * (1 + moved) * moodOf(listing, moment, seed),
        listing,
    )
}

export const isOption = ({ assetClass }: Listing): boolean =>
    ['option', 'index_options'].includes(assetClass)

/** How much a mood moves each market, next to stocks. */
const NERVES: Record<string, number> = { crypto: 2, forex: 0.15 }
/** The quick waves of a market that moves fast. */
const SWINGS = [
    [6 * MINUTE, 0.012],
    [1.3 * MINUTE, 0.006],
    [0.3 * MINUTE, 0.003],
] as const

/** What the mood of the market makes of a price, from the moment it started at. */
function moodOf({ assetClass }: Listing, at: number, seed: number): number {
    const minutes = (at - time.from) / MINUTE
    if (time.mood === 'calm' || minutes <= 0) {
        return 1
    }
    const nerves = NERVES[assetClass] ?? 1
    const swing = SWINGS.reduce(
        (sum, [length, size], i) =>
            sum + size * wave(at, length, seed + 50 + i),
        0,
    )
    const fall =
        time.mood === 'crash'
            ? (0.11 + 0.03 * noise(0, seed)) * (1 - Math.exp(-minutes / 4))
            : 0

    return 1 + nerves * (swing * Math.min(1, minutes) - fall)
}

/** What it would make now, and a bit for the time that is left. */
function optionPriceAt(symbol: string, at: number): number {
    const [, root = '', year, month, day, side, strike] =
        OPTION.exec(symbol) ?? []
    const price = priceAt(root, at)
    const days = Math.max(
        0,
        (Date.parse(`20${year}-${month}-${day}`) - at) / DAY,
    )
    const away = Number(strike) - price
    const inside = Math.max(0, side === 'C' ? -away : away)
    const time =
        price *
        0.03 *
        Math.sqrt(days / 30) *
        Math.exp(-Math.abs(away / price) * 15)

    return Math.max(0.01, Number((inside + time).toFixed(2)))
}

// ---------------------------------------------------------------------------------------------------------- another time

/** What the market of the mock does. There is one in a program: two mocks in it share this. */
export interface Market {
    /** The moment it starts at. Now when it is left out. */
    from?: Date | string
    /** How many times as fast the time goes. At most 600. */
    speed?: number
    /** `fast` moves every price a lot within minutes. In a `crash` they fall by about a tenth too, most of it in the first minutes. */
    mood?: 'calm' | 'fast' | 'crash'
    /** When things trade. With `always`, which is used when this is left out, it is at any hour from the day that the market starts on, so that there is something to see on a weekend too. The days before it have their real hours. With `real` all days do: prices stand still outside of them, and orders wait. */
    hours?: 'always' | 'real'
    /** Symbols that do not trade: their price stays where it was at the start, and orders in them wait. */
    halted?: string[]
    /** How many minutes late the quotes are. They then say that they are delayed. */
    quoteDelay?: number
    /** Prices that were real once, in bars of one minute with the oldest first. All other symbols keep their invented ones. */
    recordings?: Recording[]
}

export interface Recording {
    symbol: string
    /** Only needed for a symbol that the mock does not have. */
    assetClass?: Listing['assetClass']
    bars: MockBar[]
}

interface Recorded {
    starts: number[]
    bars: MockBar[]
}

const MOST_SPEED = 600
/** A market without a trade for longer than this is closed. */
const QUIET = 5 * 60_000
const recorded = new Map<string, Recorded>()
const added = new Set<Listing>()
let time: Required<Omit<Market, 'from' | 'hours' | 'recordings'>> & {
    from: number
    since: number
    /** From when everything trades at any hour. */
    openSince: number
} = {
    from: 0,
    since: 0,
    speed: 1,
    mood: 'calm',
    openSince: 0,
    halted: [],
    quoteDelay: 0,
}

/** The moment it is in this market. */
export const now = (): number =>
    Math.round(time.from + (Date.now() - time.since) * time.speed)

/** Whether a market has no closed hour at that time. Crypto never has one. */
export const isAlwaysOpen = (assetClass: string, at = now()): boolean =>
    at >= time.openSince || assetClass === 'crypto'

/** The moment itself while something trades, and the last one at which it did otherwise. */
const lastTraded = (
    assetClass: string,
    at: number,
    isExtended = false,
): number =>
    isAlwaysOpen(assetClass, at) ? at : lastOpen(assetClass, at, isExtended)

export function isHalted(symbol: string): boolean {
    const root = optionOf(symbol)?.root ?? symbol

    return time.halted.includes(root)
}

export function setMarket({
    from,
    speed = 1,
    mood = 'calm',
    hours = 'always',
    halted = [],
    quoteDelay = 0,
    recordings = [],
}: Market): void {
    const since = Date.now()
    const start = from === undefined ? since : new Date(from).getTime()
    if (!(start <= since)) {
        throw new Error('The market of the mock starts at a date in the past.')
    }
    if (!(speed > 0 && speed <= MOST_SPEED)) {
        throw new Error(`The time can go up to ${MOST_SPEED} times as fast.`)
    }
    if (!['always', 'real'].includes(hours)) {
        throw new Error(`The hours are "always" or "real", not "${hours}".`)
    }
    time = {
        from: start,
        since,
        speed,
        mood,
        halted,
        quoteDelay,
        openSince:
            hours === 'always' ? inNewYork(newYorkDay(start), 0) : Infinity,
    }
    recorded.clear()
    for (const listing of added) {
        LISTINGS.splice(LISTINGS.indexOf(listing), 1)
    }
    added.clear()
    for (const { symbol, assetClass = 'us_equity', bars } of recordings) {
        if (bars.length === 0) {
            continue
        }
        if (listingOf(symbol) === undefined) {
            const listing = {
                symbol,
                assetClass,
                about: symbol,
                price: Number(bars[0]?.open),
                minMove: '0.01',
                pointValue: '1',
            }
            LISTINGS.push(listing)
            added.add(listing)
        }
        const starts = bars.map(bar => Date.parse(bar.time))
        recorded.set(symbol, { starts, bars })
    }
}

const nameOf = ({ contract, symbol }: Listing): string => contract ?? symbol

/** The place of the last bar that started by then, or -1. */
function lastBefore({ starts }: Recorded, at: number): number {
    let low = 0
    let high = starts.length
    while (low < high) {
        const middle = (low + high) >> 1
        if ((starts[middle] ?? 0) <= at) {
            low = middle + 1
        } else {
            high = middle
        }
    }

    return low - 1
}

/** The prices that a bar is known for, in the order in which they likely came. */
const pathOf = ({ open, high, low, close }: MockBar): number[] =>
    (Number(close) >= Number(open)
        ? [open, low, high, close]
        : [open, high, low, close]
    ).map(Number)

function recordedPrice(past: Recorded, at: number): number {
    const index = lastBefore(past, at)
    const bar = past.bars[index]
    if (bar === undefined) {
        return Number(past.bars[0]?.open)
    }
    const path = pathOf(bar)
    const part = Math.min(1, (at - (past.starts[index] ?? 0)) / MINUTE)

    return path[Math.min(3, Math.floor(part * 4))] ?? Number(bar.close)
}

/** From the minutes between two moments. Of the last one only what came before the end. */
function recordedBar(past: Recorded, from: number, to: number): MockBar | null {
    const first = lastBefore(past, from - 1) + 1
    const last = lastBefore(past, to - 1)
    const bars = past.bars.slice(first, last + 1)
    const [start] = bars
    if (start === undefined) {
        return null
    }
    const part = Math.min(1, (to - (past.starts[last] ?? 0)) / MINUTE)
    const prices = bars.flatMap((bar, i) =>
        i === bars.length - 1
            ? pathOf(bar).slice(0, Math.max(1, Math.ceil(part * 4)))
            : pathOf(bar),
    )

    return {
        time: new Date(from).toISOString(),
        open: start.open,
        high: String(Math.max(...prices)),
        low: String(Math.min(...prices)),
        close: String(prices.at(-1)),
        volume: String(
            bars.reduce((sum, { volume }) => sum + Number(volume), 0),
        ),
    }
}

/** Whether something trades at a moment. Stocks also do before and after the regular hours, for an order that asks for it. */
export function isTrading(
    listing: Listing,
    at = now(),
    isExtended = false,
): boolean {
    if (isHalted(listing.symbol) && at > time.from) {
        return false
    }
    const past = recorded.get(nameOf(listing))
    if (past !== undefined) {
        return at - (past.starts[lastBefore(past, at)] ?? 0) < QUIET
    }

    return lastTraded(listing.assetClass, at, isExtended) === at
}

/** Whether an order has to wait: for the market to open, or for what is halted. */
export const isWaiting = (listing: Listing, isExtended = false): boolean =>
    isHalted(listing.symbol) ||
    (!isAlwaysOpen(listing.assetClass) &&
        !isTrading(listing, now(), isExtended))

// --------------------------------------------------------------------------------------------------------------- bars

const LENGTHS: Record<string, number> = {
    '1m': MINUTE,
    '5m': 5 * MINUTE,
    '15m': 15 * MINUTE,
    '30m': 30 * MINUTE,
    '1h': 60 * MINUTE,
    '4h': 240 * MINUTE,
    '1d': DAY,
    '1w': 7 * DAY,
    '1mo': 30 * DAY,
}
/** How far back the bars go. */
const FIRST_DAY = Date.UTC(2022, 0, 3)
const SAMPLES = 8

/** The start of the bar a moment is in. */
function startOf(at: number, timeframe: string): number {
    const day = new Date(dayOf(at))
    if (timeframe === '1mo') {
        return Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), 1)
    }
    if (timeframe === '1w') {
        return day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY
    }

    return (
        Math.floor(at / (LENGTHS[timeframe] ?? DAY)) *
        (LENGTHS[timeframe] ?? DAY)
    )
}

const nextStart = (start: number, timeframe: string): number =>
    timeframe === '1mo'
        ? startOf(start + 31 * DAY, timeframe)
        : start + (LENGTHS[timeframe] ?? DAY)

export interface MockBar {
    time: string
    open: string
    high: string
    low: string
    close: string
    volume: string
}

const isIntraday = (timeframe: string): boolean =>
    timeframe.endsWith('m') || timeframe.endsWith('h')

/** The kind of hours that the bars of something are of. Only stocks and indexes have regular ones. */
export const sessionOf = (
    { assetClass }: Listing,
    isExtended = false,
): 'regular' | 'extended' | 'continuous' =>
    !['us_equity', 'index'].includes(assetClass)
        ? 'continuous'
        : isExtended
          ? 'extended'
          : 'regular'

/** The bar that starts at a moment, as far as it is known by now. Null when nothing was traded in it. */
function barFrom(
    listing: Listing,
    start: number,
    timeframe: string,
    until: number,
    isExtended = false,
): MockBar | null {
    let from = start
    let to = Math.min(
        nextStart(start, timeframe),
        until + 1,
        isHalted(listing.symbol) ? time.from + 1 : Infinity,
    )
    const past = recorded.get(nameOf(listing))
    if (past !== undefined) {
        return recordedBar(past, from, to)
    }
    const { assetClass } = listing
    if (sessionOf(listing) === 'regular' && !isAlwaysOpen(assetClass, to - 1)) {
        if (isIntraday(timeframe)) {
            const hours = hoursOf(assetClass, dayOf(start), isExtended)
            from = Math.max(from, hours?.open ?? Infinity)
            to = Math.min(to, hours?.close ?? 0)
        } else if (timeframe === '1d') {
            from = hoursOf(assetClass, start)?.open ?? Infinity
        }
    } else if (from < to && lastTraded(assetClass, to - 1) < from) {
        return null
    }
    if (from >= to) {
        return null
    }
    const symbol = nameOf(listing)
    const prices = Array.from({ length: SAMPLES + 1 }, (_, i) =>
        priceAt(
            symbol,
            from + ((to - 1 - from) * i) / SAMPLES,
            isExtended && isIntraday(timeframe),
        ),
    )
    const volume =
        (1.5 + noise(start / MINUTE, seedOf(symbol))) *
        Math.sqrt((to - from) / MINUTE) *
        (listing.price > 10_000 ? 3 : 900)

    return {
        time: new Date(start).toISOString(),
        open: String(prices[0]),
        high: String(Math.max(...prices)),
        low: String(Math.min(...prices)),
        close: String(prices.at(-1)),
        volume: volume.toFixed(listing.assetClass === 'crypto' ? 4 : 0),
    }
}

/** A page of bars that ends before a moment, the oldest first, and where the page before it ends. */
export function barsBefore(
    listing: Listing,
    timeframe: string,
    limit: number,
    end = Infinity,
    {
        from = 0,
        isExtended = false,
    }: { from?: number; isExtended?: boolean } = {},
): { bars: MockBar[]; olderEnd: string | null } {
    const until = now()
    const past = recorded.get(nameOf(listing))
    const first = Math.max(
        from,
        past === undefined
            ? FIRST_DAY
            : startOf(past.starts[0] ?? 0, timeframe),
    )
    const bars: MockBar[] = []
    let start = startOf(Math.min(until, end - 1), timeframe)
    while (bars.length < limit && start >= first) {
        const bar = barFrom(listing, start, timeframe, until, isExtended)
        if (bar !== null) {
            bars.unshift(bar)
        }
        start = startOf(start - 1, timeframe)
    }

    return {
        bars,
        olderEnd: start < first ? null : (bars[0]?.time ?? null),
    }
}

/** The bars that closed since a moment, the oldest first. There are more than one when the time goes fast. */
export function barsClosedSince(
    listing: Listing,
    timeframe: string,
    since: number,
    isExtended = false,
): MockBar[] {
    const until = now()
    const current = startOf(until, timeframe)
    const bars: MockBar[] = []
    for (
        let start = startOf(since, timeframe);
        start < current;
        start = nextStart(start, timeframe)
    ) {
        const bar = barFrom(listing, start, timeframe, until, isExtended)
        if (bar !== null) {
            bars.push(bar)
        }
    }

    return bars
}

/** The bar that is forming, or null while the market is closed. */
export const barNow = (
    listing: Listing,
    timeframe: string,
    isExtended = false,
): MockBar | null =>
    isTrading(listing, now(), isExtended)
        ? barFrom(
              listing,
              startOf(now(), timeframe),
              timeframe,
              now(),
              isExtended,
          )
        : null

// ------------------------------------------------------------------------------------------------- quotes and options

export function quoteOf(symbol: string) {
    const listing = listingOf(symbol)
    if (listing === undefined) {
        return null
    }
    const at = now() - time.quoteDelay * MINUTE
    const quoted = isHalted(symbol)
        ? Math.min(at, time.from)
        : recorded.has(symbol)
          ? at
          : lastTraded(listing.assetClass, at)
    const last = priceAt(symbol, at)
    const step = Number(listing.minMove)

    return {
        symbol,
        asset_class: listing.assetClass,
        bid: String(rounded(Math.max(step, last - step), listing)),
        ask: String(rounded(last + step, listing)),
        last: String(last),
        mark: String(last),
        quoted_at: new Date(quoted).toISOString(),
        status: time.quoteDelay === 0 ? 'realtime' : 'delayed',
        source: 'mock',
        point_value: listing.pointValue,
        min_move: listing.minMove,
        base_min_move: null,
        account_conversion: null,
    }
}

const thirdFriday = (month: number): number => {
    const first = new Date(month).getUTCDay()

    return month + (14 + ((12 - first) % 7)) * DAY
}

/** The next Fridays, and after them the ones of the coming months and of January in two years. */
export function expirations(count = 8) {
    const today = dayOf(now())
    const date = new Date(today)
    const monthAfter = (months: number) =>
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)
    const first = today + ((12 - date.getUTCDay()) % 7 || 7) * DAY
    const fridays = Array.from({ length: count }, (_, i) => first + 7 * i * DAY)
    const later = [1, 2, 3, 4, 5, 6]
        .map(months => thirdFriday(monthAfter(months)))
        .filter(day => day > (fridays.at(-1) ?? 0))
    const january = thirdFriday(Date.UTC(date.getUTCFullYear() + 2, 0, 1))

    return [...fridays, ...later, january].map(friday => {
        const day = lastTradingDay(friday)
        const month = Date.UTC(
            new Date(friday).getUTCFullYear(),
            new Date(friday).getUTCMonth(),
            1,
        )

        return {
            expiration_date: isoDay(day),
            type:
                friday === january
                    ? 'leaps'
                    : friday === thirdFriday(month)
                      ? 'monthly'
                      : 'weekly',
            days_to_expiration: (day - today) / DAY,
        }
    })
}

/** How many strikes there are on a day. */
export const STRIKES = 100

/** The strikes around the price, the lowest first. */
export function strikesOf(
    root: string,
    date: string,
    side: 'call' | 'put',
    count: number,
) {
    const price = priceAt(root)
    const step = price > 2_000 ? 25 : price > 400 ? 5 : price > 30 ? 2.5 : 0.5
    const first = (Math.round(price / step) - Math.floor(count / 2)) * step

    return Array.from({ length: count }, (_, i) => {
        const strike = first + i * step

        return {
            price: String(strike),
            root,
            symbol: `${root} ${date.slice(2).replaceAll('-', '')}${side === 'call' ? 'C' : 'P'}${strike}`,
        }
    })
}
