// What the app remembers, as the watchlist, the alerts and the theme: in a small database on the phone. Import it before anything reads it.
import { type AppStorage, setStorage } from '@traderspost/accounts'
import Storage from 'expo-sqlite/kv-store'

/** To have it on every device of a person, use `openServerStorage` of `@traderspost/accounts` instead. */
const device: AppStorage = {
    read: key => {
        try {
            return JSON.parse(Storage.getItemSync(key) ?? 'null')
        } catch {
            return null
        }
    },
    write: (key, value) => Storage.setItemSync(key, JSON.stringify(value)),
    // There is one app on the phone, and it knows what it wrote.
    onChange: () => () => {},
}
setStorage(device)

/** Everything there is, for the chart: it is a page of its own and has to know it at once. */
export const allKept = (): Record<string, unknown> | null =>
    Object.fromEntries(
        Storage.getAllKeysSync().map(key => [key, device.read(key)]),
    )
