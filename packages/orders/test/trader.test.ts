import type { AccountBook, HeldPosition } from '@traderspost/accounts'
import type { Order, TradersPostClient } from '@traderspost/sdk'
import { beforeEach, expect, test, vi } from 'vitest'
import { ACCOUNT, LONG, orderWith } from '../../accounts/test/orders.ts'
import { reviewOf, sentText } from '../src/text.ts'
import { Trader } from '../src/trader.ts'

const MARKET = {
    symbol: 'AAPL',
    assetClass: 'us_equity',
    side: 'buy',
    orderType: 'market',
    quantity: '10',
} as const

/** What the broker says to a dry run, and to what is sent. */
const preview = vi.fn()
const answer = vi.fn()
const cancelOne = vi.fn()
const client = {
    orders: {
        previewCreate: preview,
        create: answer,
        previewModify: preview,
        modify: answer,
        previewCancelAll: preview,
        cancelAll: answer,
        cancel: cancelOne,
    },
    positions: {
        previewClose: preview,
        close: answer,
        previewCloseAll: preview,
        closeAll: answer,
    },
} as unknown as TradersPostClient
const onSent = vi.fn()
let book: ReturnType<typeof newBook>
let trader: Trader

const newBook = () => ({
    account: ACCOUNT,
    positions: new Map<string, HeldPosition>([['us_equity AAPL', LONG]]),
    working: [] as Order[],
    link: 'live',
    load: vi.fn(),
    sent: vi.fn(),
    modified: vi.fn(),
    priceOf: () => 104,
    profitOf: () => 40,
    exitedBy: () => null,
    exitsOf: (): Order[] => [],
})

beforeEach(() => {
    vi.clearAllMocks()
    preview.mockResolvedValue({
        order: orderWith({ type: 'market' }),
        estimated: { price: '104', notional: '1040' },
        wouldClose: LONG,
        warnings: [],
        blockedBy: [],
    })
    answer.mockResolvedValue({ order: orderWith({}), warnings: [] })
    book = newBook()
    trader = new Trader(client, book as unknown as AccountBook, { onSent })
})

const asked = () => trader.confirmation.asked
const review = () => {
    const now = asked()
    if (now === null) {
        throw new Error('Nothing is asked.')
    }

    return reviewOf(now)
}
const isAt = (step: string) =>
    vi.waitFor(() => expect(asked()?.step).toBe(step))

test('sends nothing before the person says so, and then once', async () => {
    trader.order(MARKET)
    // Before the answer of the dry run there is nothing to agree to.
    await trader.confirmation.send()
    await isAt('ready')
    expect(answer).not.toHaveBeenCalled()

    await Promise.all([trader.confirmation.send(), trader.confirmation.send()])
    await trader.confirmation.send()

    expect(answer).toHaveBeenCalledOnce()
    expect(book.sent).toHaveBeenCalledOnce()
    expect(asked()).toBeNull()
    expect(onSent).toHaveBeenCalledOnce()
    const [what, sent] = onSent.mock.calls[0] ?? []
    expect(sentText(what, sent)).toBe('Order sent: Buy 10 AAPL, limit.')
})

test('sends nothing when the person goes back', async () => {
    trader.order(MARKET)
    await isAt('ready')
    trader.confirmation.close()
    await trader.confirmation.send()

    expect(answer).not.toHaveBeenCalled()
})

test('waits for the answer to what is on its way', async () => {
    let finish = (_: unknown) => {}
    answer.mockReturnValue(
        new Promise(resolve => {
            finish = resolve
        }),
    )
    const onEnd = vi.fn()
    trader.order(MARKET)
    await isAt('ready')
    const sending = trader.confirmation.send()
    trader.confirmation.close()
    trader.modify(orderWith({}), { limitPrice: '101' }, onEnd)

    expect(asked()?.what.kind).toBe('order')
    // The line that was dragged for it goes back.
    expect(onEnd).toHaveBeenCalledOnce()
    finish({ order: orderWith({}), warnings: [] })
    await sending
    expect(asked()).toBeNull()
})

test('cannot be sent when the broker would not take it', async () => {
    preview.mockResolvedValue({
        order: null,
        estimated: null,
        warnings: [],
        blockedBy: ['The market is closed.'],
    })
    trader.order(MARKET)
    await isAt('over')
    await trader.confirmation.send()

    expect(answer).not.toHaveBeenCalled()
    expect(review().notes).toEqual([
        {
            kind: 'stop',
            title: 'This cannot be sent',
            texts: ['The market is closed.'],
        },
    ])
})

test('is not sent when it could not be checked', async () => {
    preview.mockRejectedValue(new TypeError('Failed to fetch'))
    trader.order(MARKET)
    await isAt('over')
    await trader.confirmation.send()

    expect(answer).not.toHaveBeenCalled()
    expect(review().notes[0]?.texts).toContain('Nothing was sent.')
})

test('is not sent again when no answer came', async () => {
    answer.mockRejectedValue(new TypeError('Failed to fetch'))
    trader.order(MARKET)
    await isAt('ready')
    await trader.confirmation.send()
    await trader.confirmation.send()

    expect(answer).toHaveBeenCalledOnce()
    expect(asked()?.end?.kind).toBe('unclear')
    expect(review().notes[0]?.title).toBe(
        'It is not clear if this went through',
    )
    // The book finds out what became of it.
    expect(book.load).toHaveBeenCalledOnce()
})

test.each<[string, () => void]>([
    ['a new order', () => trader.order(MARKET)],
    ['a change', () => trader.modify(orderWith({}), { limitPrice: '101' })],
    ['a close', () => trader.close(LONG)],
])('%s that the broker rejects does not count as sent', async (_, start) => {
    answer.mockResolvedValue({
        order: orderWith({
            status: 'rejected',
            rejectReason: 'Not enough buying power.',
        }),
        warnings: [],
    })
    start()
    await isAt('ready')
    await trader.confirmation.send()

    expect(review().notes).toEqual([
        {
            kind: 'stop',
            title: 'This was not accepted',
            texts: ['Not enough buying power.'],
        },
    ])
    expect(onSent).not.toHaveBeenCalled()
    expect(book.sent).not.toHaveBeenCalled()
    expect(book.modified).not.toHaveBeenCalled()
})

test('a position that changed meanwhile is not reversed', async () => {
    trader.reverse(LONG)
    await isAt('ready')
    expect(asked()?.what).toMatchObject({
        body: { side: 'sell', orderType: 'market', quantity: '20' },
    })
    book.positions.clear()
    await trader.confirmation.send()

    expect(answer).not.toHaveBeenCalled()
    expect(asked()?.end?.kind).toBe('refused')
})

test('says which exits are too large for what is left', async () => {
    const exit = (quantity: string) =>
        orderWith({ side: 'sell', type: 'stop', stopPrice: '95', quantity })
    book.exitsOf = () => [exit('5'), exit('10')]
    trader.reduce(LONG, '5')
    await isAt('ready')

    expect(review()).toMatchObject({
        action: 'Close 5',
        details: [
            { name: 'Open now', value: 'Long 10 AAPL' },
            { name: 'Stays open', value: '5' },
        ],
        notes: [{ kind: 'warn', texts: [expect.stringContaining('Sell 10')] }],
    })
})

test.each([
    ['one position', () => trader.close(LONG)],
    ['every position', () => trader.closeAll()],
])('cancels the exits of %s before it closes', async (_, start) => {
    const exit = orderWith({ side: 'sell', type: 'stop', stopPrice: '95' })
    let exits = [exit]
    book.exitsOf = () => exits
    cancelOne.mockImplementation(async () => {
        expect(answer).not.toHaveBeenCalled()
        exits = []
    })
    preview.mockResolvedValue({
        wouldClose: _ === 'one position' ? LONG : [LONG],
    })
    answer.mockResolvedValue({
        order: orderWith({}),
        closed: [LONG],
        failed: [],
        unknownSymbols: [],
        notAttemptedSymbols: [],
        stopped: false,
    })
    start()
    await isAt('ready')
    expect(review().notes).toMatchObject([
        { kind: 'warn', texts: ['Canceled first: Sell 10 AAPL, stop 95.00.'] },
    ])
    await trader.confirmation.send()

    expect(cancelOne).toHaveBeenCalledOnce()
    expect(answer).toHaveBeenCalledOnce()
    expect(asked()).toBeNull()
})

test.each([
    ['one position', LONG, () => trader.close(LONG)],
    ['every position', [LONG], () => trader.closeAll()],
])(
    'leaves the exits of %s when the person chose so',
    async (_, wouldClose, start) => {
        book.exitsOf = () => [
            orderWith({ side: 'sell', type: 'stop', stopPrice: '95' }),
        ]
        preview.mockResolvedValue({ wouldClose })
        answer.mockResolvedValue({
            order: orderWith({}),
            closed: [LONG],
            failed: [],
            unknownSymbols: [],
            notAttemptedSymbols: [],
            stopped: false,
        })
        start()
        await isAt('ready')
        expect(review().choice).toEqual({
            label: 'Cancel 1 open order first',
            isOn: true,
        })
        trader.confirmation.chooseCancel(false)
        expect(review()).toMatchObject({
            choice: { isOn: false },
            notes: [
                {
                    texts: [
                        'Stays open: Sell 10 AAPL, stop 95.00.',
                        expect.stringContaining('can open a new one'),
                    ],
                },
            ],
        })
        await trader.confirmation.send()

        expect(cancelOne).not.toHaveBeenCalled()
        expect(answer).toHaveBeenCalledOnce()
    },
)

test('the choice is over once it is on its way, and is asked anew the next time', async () => {
    let finish = (_: unknown) => {}
    answer.mockReturnValue(
        new Promise(resolve => {
            finish = resolve
        }),
    )
    trader.close(LONG)
    await isAt('ready')
    // Without exits there is nothing to choose.
    expect(review().choice).toBeNull()
    trader.confirmation.chooseCancel(false)
    const sending = trader.confirmation.send()
    trader.confirmation.chooseCancel(true)
    expect(asked()?.cancelsExits).toBe(false)
    finish({ order: orderWith({}), warnings: [] })
    await sending

    trader.close(LONG)
    expect(asked()?.cancelsExits).toBe(true)
})

test('closes nothing while an exit still works', async () => {
    book.link = 'lost'
    book.exitsOf = () => [orderWith({ side: 'sell', type: 'stop' })]
    cancelOne.mockRejectedValue(new Error('Too late to cancel.'))
    trader.close(LONG)
    await isAt('ready')
    await trader.confirmation.send()

    expect(answer).not.toHaveBeenCalled()
    expect(asked()?.end?.kind).toBe('refused')
    expect(review().notes[0]?.texts[0]).toContain('Too late to cancel.')
})

test('says what of several did not go through', async () => {
    const MSFT = { ...LONG, symbol: 'MSFT' }
    preview.mockResolvedValue({ wouldClose: [LONG, MSFT] })
    answer.mockResolvedValue({
        closed: [LONG],
        failed: [{ position: MSFT, message: 'Halted.', mayHaveBeenSent: true }],
        unknownSymbols: [],
        notAttemptedSymbols: ['TSLA'],
        stopped: true,
    })
    trader.closeAll()
    await isAt('ready')
    expect(review()).toMatchObject({
        action: 'Close 2 positions',
        figures: [{ name: 'Open profit', value: '+80.00', way: 'up' }],
    })
    await trader.confirmation.send()

    expect(review()).toMatchObject({
        list: [],
        notes: [
            {
                title: 'Not everything went through',
                texts: [
                    'Closing orders sent for 1 position.',
                    'MSFT: Halted. Its order may have been sent.',
                    'Not tried: TSLA.',
                    'It stopped before the end.',
                ],
            },
        ],
    })
    expect(onSent).not.toHaveBeenCalled()
})

test('has nothing to send when there are no open orders', async () => {
    preview.mockResolvedValue({ wouldCancel: [] })
    trader.cancelAll()
    await isAt('over')
    await trader.confirmation.send()

    expect(answer).not.toHaveBeenCalled()
    expect(review().notes[0]?.texts).toEqual(['There are no open orders.'])
})

test('shows a new order with what its exits come to, also before the dry run', async () => {
    trader.order(
        { ...MARKET, stopLoss: { stopPrice: '98' } },
        { worth: price => (price - 100) * 10 },
    )
    expect(review()).toMatchObject({
        head: undefined,
        figures: [
            { name: 'Estimated price', value: null },
            { name: 'Estimated value', value: null },
            { name: 'Stop loss', value: '98.00', note: '−20.00', way: 'down' },
        ],
    })
    await isAt('ready')

    expect(review().figures.slice(0, 2)).toEqual([
        { name: 'Estimated price', value: '104.00' },
        { name: 'Estimated value', value: '1,040.00' },
    ])
})
