import { type Instrument, listedAs } from '@traderspost/accounts'
import type { Instrument as Asset } from '@traderspost/engine'
import type { TradersPostClient } from '@traderspost/sdk'

/** The step of a quantity, where it is not a whole one. */
const COIN_STEP = 0.000001

/** The contract does not say what a move of it is worth, and a result without that would be wrong. */
export class UnknownValueError extends Error {}

/** What the engine has to know of a symbol. Each is read once. */
export class AssetReader {
    #client: TradersPostClient
    #known = new Map<string, Asset>()

    constructor(client: TradersPostClient) {
        this.#client = client
    }

    async read(ticker: Instrument): Promise<Asset> {
        const { symbol, assetClass } = ticker
        const key = `${assetClass} ${symbol}`
        const known = this.#known.get(key)
        if (known !== undefined) {
            return known
        }
        const listed = await listedAs(this.#client, ticker)
        if (assetClass === 'futures' && listed?.pointValue == null) {
            throw new UnknownValueError(
                `TradersPost does not say what a point of ${symbol} is worth.`,
            )
        }
        const asset = {
            symbol,
            minMove: Number(
                listed?.minMove ?? (assetClass === 'forex' ? 0.00001 : 0.01),
            ),
            pointValue: Number(listed?.pointValue ?? 1),
            quantityStep: assetClass === 'crypto' ? COIN_STEP : 1,
        }
        this.#known.set(key, asset)

        return asset
    }
}
