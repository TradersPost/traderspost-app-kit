import type { KeyStore } from '@traderspost/sign-in'
import * as SecureStore from 'expo-secure-store'

/** The keychain takes only some characters in a name. */
const nameOf = (key: string): string => key.replace(/[^\w.-]/g, '_')

/** The keychain of an iPhone, and the keystore of Android: only this app can read it, and only while the phone is unlocked. */
export const keychain: KeyStore = {
    // What was taken out is empty until it is deleted.
    getItem: key => SecureStore.getItem(nameOf(key)) || null,
    setItem: (key, value) =>
        SecureStore.setItem(nameOf(key), value, {
            keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
        }),
    // Deleting takes a moment, and a refresh token that was used may not be read again in it.
    removeItem: key => SecureStore.setItem(nameOf(key), ''),
}
