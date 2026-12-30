import type { Instrument } from './accounts.ts'
import { chime, unlockSound } from './chime.ts'
import { Store } from './store.ts'
import { onStored, readStored, writeStored } from './stored.ts'
import { isVoice, loadVoice, type Phrase, speak, type Voice } from './voice.ts'

/** How long a fill is shown. An alert stays until somebody saw it. */
const SHOWN_MS = 8_000
const MOST = 5

export interface Signal {
    id: number
    /** What it sounds like, and whether it goes away by itself, as a fill does. */
    kind: 'fill' | 'alert'
    title: string
    text: string
    /** What the voice says in place of the sound, when the person chose one. */
    spoken?: Phrase
    /** What it is about, to show its chart. */
    instrument?: Pick<Instrument, 'symbol' | 'assetClass'>
}

/**
 * What the person should notice at once: an order that filled, or a price that was reached. Each has a sound, or for a fill a voice that says
 * it, and a notification of the system when the page is not in front. What the person chose is remembered.
 */
export class Signals extends Store {
    /** The newest first. */
    all: Signal[] = []
    hasSound = true
    /** Who says that an order filled. Null for the sound. */
    voice: Voice | null = null
    hasNotifications = false
    #key: string
    #count = 0

    constructor({ key = 'traderspost-signals' }: { key?: string } = {}) {
        super()
        this.#key = key
        this.#read()
        onStored(key, () => {
            this.#read()
            this.changed()
        })
        // A browser is silent until the first click or key.
        unlockSound()
    }

    #read(): void {
        const kept = readStored(this.#key)
        const said = (typeof kept === 'object' && kept) || {}
        this.hasSound = !('hasSound' in said && said.hasSound === false)
        this.voice = 'voice' in said && isVoice(said.voice) ? said.voice : null
        if (this.voice !== null) {
            loadVoice(this.voice)?.catch(console.warn)
        }
        // The person allows them for each browser.
        this.hasNotifications =
            'hasNotifications' in said &&
            said.hasNotifications === true &&
            globalThis.Notification?.permission === 'granted'
    }

    /** Whether the browser has notifications at all, and the person did not refuse them. */
    get canNotify(): boolean {
        return (
            globalThis.Notification !== undefined &&
            Notification.permission !== 'denied'
        )
    }

    tell(signal: Omit<Signal, 'id'>): void {
        const id = ++this.#count
        this.all = [{ ...signal, id }, ...this.all].slice(0, MOST)
        this.changed()
        this.#sound(signal)
        if (this.hasNotifications && !document.hasFocus()) {
            this.#notify(signal)
        }
        if (signal.kind === 'fill') {
            setTimeout(() => this.dismiss(id), SHOWN_MS)
        }
    }

    async #sound({ kind, spoken }: Omit<Signal, 'id'>): Promise<void> {
        if (this.voice !== null && spoken !== undefined) {
            try {
                await speak(this.voice, spoken)

                return
            } catch (error) {
                // The voice did not load. The sound is always there.
                console.warn(error)
            }
        }
        if (this.hasSound) {
            chime(kind)
        }
    }

    dismiss(id: number): void {
        if (this.all.some(one => one.id === id)) {
            this.all = this.all.filter(one => one.id !== id)
            this.changed()
        }
    }

    /** Turns the sound on or off. Turned on, it is heard once. */
    setSound(isOn: boolean): void {
        this.hasSound = isOn
        this.#keep()
        if (isOn) {
            chime('fill')
        }
    }

    /** Chooses who says that an order filled, one of `VOICES`, or null for the sound. It is heard once. */
    setVoice(voice: Voice | null): void {
        this.voice = voice
        this.#keep()
        if (voice !== null) {
            speak(voice, 'Order filled', true).catch(console.warn)
        } else if (this.hasSound) {
            chime('fill')
        }
    }

    /** Turns the notifications of the system on or off. Call it from a click: the browser may ask the person first. */
    async setNotifications(isOn: boolean): Promise<void> {
        this.hasNotifications =
            isOn &&
            this.canNotify &&
            (await Notification.requestPermission()) === 'granted'
        this.#keep()
    }

    #keep(): void {
        const { hasSound, voice, hasNotifications } = this
        writeStored(this.#key, { hasSound, voice, hasNotifications })
        this.changed()
    }

    #notify({ title, text }: Omit<Signal, 'id'>): void {
        try {
            const shown = new Notification(title, { body: text, silent: true })
            shown.onclick = () => {
                window.focus()
                shown.close()
            }
        } catch (error) {
            // Chrome on Android has them only for a page with a service worker.
            console.warn(error)
        }
    }
}
