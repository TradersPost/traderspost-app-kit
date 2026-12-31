// What the SDK expects of any runtime and a phone does not have. Import it before anything else.
import * as Crypto from 'expo-crypto'

const phone = globalThis as unknown as {
    crypto?: Partial<typeof globalThis.crypto>
}

if (phone.crypto?.subtle === undefined) {
    Object.defineProperty(globalThis, 'crypto', {
        configurable: true,
        value: {
            getRandomValues: Crypto.getRandomValues,
            randomUUID: Crypto.randomUUID,
            subtle: {
                digest: (_name: string, data: BufferSource) =>
                    Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data),
            },
        },
    })
}
