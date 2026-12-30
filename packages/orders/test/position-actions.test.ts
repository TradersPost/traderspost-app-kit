import type {
    AccountBook,
    Capabilities,
    HeldPosition,
} from '@traderspost/accounts'
import type { Order } from '@traderspost/sdk'
import { expect, test, vi } from 'vitest'
import { ACCOUNT, LONG, orderWith } from '../../accounts/test/orders.ts'
import { PositionActions } from '../src/position-actions.ts'
import { actionText } from '../src/text.ts'
import type { Trader } from '../src/trader.ts'

const reduce = vi.fn()
const modify = vi.fn()

function actionsOf(
    position: HeldPosition,
    {
        exits = [],
        price = 104,
        netted = [],
    }: {
        exits?: Order[]
        price?: number | null
        netted?: string[]
    } = {},
) {
    const actions = new PositionActions({
        book: {
            account: ACCOUNT,
            exitsOf: () => exits,
            priceOf: () => price,
        } as unknown as AccountBook,
        trader: { reduce, modify } as unknown as Trader,
        capabilities: {
            known: () => ({
                supportedOrderTypes: ['market'],
                nettingAssetClasses: netted,
                supportedModifyFields: ['stop_price'],
                supportsFractional: false,
                fractionalMaxDecimals: 0,
            }),
            editable: () => ['stopPrice', 'limitPrice'],
        } as unknown as Capabilities,
        minMoveOf: () => 0.25,
    }).of(position)
    const find = (kind: string) => actions.find(one => one.kind === kind)

    return {
        half: find('half'),
        reverse: find('reverse'),
        even: find('breakeven'),
    }
}

test('closes half, rounded down to what can be traded', () => {
    actionsOf({ ...LONG, quantity: '5' }).half?.run()
    expect(reduce.mock.lastCall?.[1]).toBe('2')
    expect(actionsOf({ ...LONG, quantity: '1' }).half?.why).toBe('one')
})

test('reverses only where one order can go through flat', () => {
    expect(actionsOf(LONG).reverse).toBeUndefined()
    expect(actionsOf(LONG, { netted: ['us_equity'] }).reverse?.why).toBeNull()
})

test('moves the stop loss to a step that loses nothing, and its limit along', () => {
    const position = { ...LONG, averageEntryPrice: '100.10' }
    const stop = orderWith({
        side: 'sell',
        type: 'stop_limit',
        stopPrice: '95',
        limitPrice: '94.5',
    })
    actionsOf(position, { exits: [stop] }).even?.run()

    expect(modify).toHaveBeenCalledWith(stop, {
        stopPrice: '100.25',
        limitPrice: '99.75',
    })
})

test('says why the stop loss cannot be moved', () => {
    const stop = (stopPrice: string) =>
        orderWith({ side: 'sell', type: 'stop', stopPrice })
    const whyOf = (exits: Order[], price: number | null = 104) => {
        const { even } = actionsOf(LONG, { exits, price })

        return even?.why
    }

    expect(whyOf([])).toBe('no-stop')
    expect(whyOf([stop('90'), stop('95')])).toBe('many-stops')
    expect(whyOf([stop('95')], null)).toBe('no-price')
    expect(whyOf([stop('95')], 99)).toBe('not-past')
    expect(whyOf([stop('101')])).toBe('there')
    expect(whyOf([stop('95')])).toBeNull()
    const { even } = actionsOf(LONG)
    expect(even && actionText(even)).toEqual([
        'Move stop loss to breakeven',
        'This position has no stop loss order.',
    ])
})
