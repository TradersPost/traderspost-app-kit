import {
    type Account,
    type AccountBook,
    type Capabilities,
    type HeldPosition,
    type Instrument,
    isSameInstrument,
    keyOfPosition,
    Store,
} from '@traderspost/accounts'
import type { BrokerCapabilities } from '@traderspost/sdk'
import {
    type Draft,
    draftOf,
    EMPTY_FIELDS,
    type Extras,
    extrasOf,
    inputOf,
    type Known,
    type OrderFields,
    type PriceField,
    type Summary,
    summaryOf,
    worthOf,
} from './rules.ts'
import type { Trader } from './trader.ts'

export interface TicketOptions {
    /** Whose account the order is for. */
    book: AccountBook
    trader: Trader
    capabilities: Capabilities
    /** The price of what is ordered, or null while it is not known. Without it nothing can be estimated. */
    priceOf: (instrument: Instrument) => number | null
    /** What a move of 1 is worth for one of it, as 2 for the Micro Nasdaq. Null when it is not known. */
    pointValueOf: (instrument: Instrument) => number | null
}

/**
 * Why nothing can be ordered:
 * - `nothing`: nothing was chosen yet, or there is no account
 * - `loading`: what the broker takes is on its way
 * - `failed`: it could not be read. `error` says why
 * - `index`: an index cannot be traded
 * - `untraded`: the broker does not trade this through TradersPost
 * - `not-allowed`: the person did not allow the app to trade here
 * - `disabled`: the account is turned off in TradersPost
 * - `locked`: new entries are locked for the account
 */
export type Why =
    | 'nothing'
    | 'loading'
    | 'failed'
    | 'index'
    | 'untraded'
    | 'not-allowed'
    | 'disabled'
    | 'locked'

const NO_SUMMARY: Summary = {
    quantity: '',
    sizeProblem: null,
    wrongExits: [],
    tooMuch: null,
    profit: null,
    loss: null,
    value: null,
    buyingPower: null,
    rewardToRisk: null,
}
const NOTHING: Instrument = { symbol: '', assetClass: 'us_equity', about: '' }

/** An order that is being written: what the form shows and offers, without the form. */
export class Ticket extends Store {
    fields: OrderFields = EMPTY_FIELDS
    /** What is ordered. */
    instrument: Instrument
    /** What the broker takes, or null when that is not known. While it is read, this is that of the symbol before. */
    can: BrokerCapabilities | null = null
    /** Why nothing can be ordered, or null. */
    why: Why | null = 'nothing'
    error: unknown = null
    /** The field the person is to type in next, for the form to go there. The form sets it back to null once it has. */
    focus: keyof OrderFields | null = null
    #on: TicketOptions
    #sizedFor: Account | undefined

    constructor(options: TicketOptions, instrument = NOTHING) {
        super()
        this.#on = options
        this.instrument = instrument
    }

    get isReady(): boolean {
        return this.can !== null && this.why === null
    }

    /** What the broker takes with this order. */
    get extras(): Extras {
        return extrasOf(this.can, this.instrument)
    }

    /** Whether an amount to risk can be given instead of a quantity: that needs a stop loss, and the price of an option is no measure of it. */
    get canRisk(): boolean {
        const { assetClass } = this.instrument

        return (
            this.extras.hasExits &&
            assetClass !== 'option' &&
            assetClass !== 'index_options'
        )
    }

    get price(): number | null {
        return this.#on.priceOf(this.instrument)
    }

    /** What is held of it already. */
    get held(): HeldPosition | undefined {
        return this.#on.book.positions.get(keyOfPosition(this.instrument))
    }

    get #known(): Known {
        const { book, pointValueOf } = this.#on

        return {
            can: this.can,
            price: this.price,
            pointValue: pointValueOf(this.instrument),
            buyingPower: book.balance.now?.buyingPower ?? null,
            held: this.held,
        }
    }

    get summary(): Summary {
        const fields = this.canRisk ? this.fields : { ...this.fields, risk: '' }
        if (!this.isReady) {
            // What is known is still that of the symbol before.
            return { ...NO_SUMMARY, quantity: fields.quantity }
        }

        return summaryOf(
            draftOf(this.instrument, fields, this.extras.hasExits),
            fields,
            this.#known,
        )
    }

    /** The fields with the quantity the risk allows. */
    get #sized(): OrderFields {
        return { ...this.fields, quantity: this.summary.quantity }
    }

    /** The order as numbers, for a chart to draw, or null while there can be none. */
    get draft(): Draft | null {
        return this.isReady
            ? draftOf(this.instrument, this.#sized, this.extras.hasExits)
            : null
    }

    /** The person typed something. */
    set(change: Partial<OrderFields>): void {
        const { risk, quantity } = change
        this.fields = {
            ...this.fields,
            // One of the two is the size, and the last one typed is meant. The size stays when the risk is taken out.
            ...(quantity === undefined ? {} : { risk: '' }),
            ...(risk?.trim() === '' ? { quantity: this.summary.quantity } : {}),
            ...change,
        }
        this.changed()
    }

    /** Sends the person to a field, also when it is the one it was before. */
    ask(field: keyof OrderFields): void {
        this.focus = field
        this.changed()
    }

    setPrice(name: PriceField, price: number | null): void {
        this.set({ [name]: String(price ?? '') })
    }

    /** Starts an order for something, or for the same in another account. */
    async trade(instrument: Instrument): Promise<void> {
        const { account } = this.#on.book
        this.instrument = instrument
        // A price or a size of one symbol is wrong for another. What to risk is not, in the same account.
        this.fields = {
            ...EMPTY_FIELDS,
            risk: this.#sizedFor === account ? this.fields.risk : '',
            type: this.can?.supportedOrderTypes[0] ?? '',
            duration: this.can?.defaultTimeInForce ?? '',
        }
        this.#sizedFor = account
        this.error = null
        if (account.id === undefined || instrument.assetClass === 'index') {
            this.can = null
            this.#stop(account.id === undefined ? 'nothing' : 'index')

            return
        }
        this.#stop('loading')
        const isStill = () =>
            isSameInstrument(this.instrument, instrument) &&
            this.#on.book.account === account
        try {
            const can = await this.#on.capabilities.of(
                account,
                instrument.assetClass,
            )
            if (isStill()) {
                this.#offer(can, account)
            }
        } catch (error) {
            if (isStill()) {
                this.can = null
                this.error = error
                this.#stop('failed')
            }
        }
    }

    #stop(why: Why): void {
        this.why = why
        this.changed()
    }

    #offer(can: BrokerCapabilities, account: Account): void {
        this.can = can
        this.why =
            can.supportedOrderTypes.length === 0
                ? 'untraded'
                : !account.canTrade
                  ? 'not-allowed'
                  : !account.enabled
                    ? 'disabled'
                    : account.isLocked
                      ? 'locked'
                      : null
        this.fields = {
            ...this.fields,
            type: can.supportedOrderTypes[0] ?? '',
            duration: can.defaultTimeInForce,
        }
        this.changed()
    }

    /** Asks the person to look at the order: `trader.confirmation` has it, and sends it when they say so. */
    review(): void {
        const { draft } = this
        if (draft === null) {
            return
        }
        const fields = this.#sized
        this.#on.trader.order(inputOf(this.instrument, fields, this.extras), {
            worth: worthOf(draft, fields.type, this.#known),
            // They are prices of the order now, and not of the next one.
            onSent: () =>
                this.set({ stop: '', limit: '', profit: '', loss: '' }),
        })
    }
}
