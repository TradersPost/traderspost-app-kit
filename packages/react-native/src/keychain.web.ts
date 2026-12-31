import type { KeyStore } from '@traderspost/sign-in'

/** A browser has no keychain. The sign-in lasts as long as the tab. */
export const keychain: KeyStore = {
    getItem: key => globalThis.sessionStorage?.getItem(key) ?? null,
    setItem: (key, value) => globalThis.sessionStorage?.setItem(key, value),
    removeItem: key => globalThis.sessionStorage?.removeItem(key),
}
