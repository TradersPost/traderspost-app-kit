// Short sounds, made here: there is no file to load.

/** The notes of each, in hertz. */
const NOTES = {
    // Two notes up.
    fill: [659.25, 987.77],
    // The same two, twice.
    alert: [880, 1174.66, 880, 1174.66],
}
const NOTE_SECONDS = 0.13
const LOUD = 0.16

let audio: AudioContext | null = null

/** Where all sounds go. Null when there is none, as on a server. */
export const audioNow = (): AudioContext | null => {
    if (audio === null && globalThis.AudioContext !== undefined) {
        audio = new AudioContext()
    }

    return audio
}

/** A browser plays nothing before the person did something in the page. The first click or key makes the sounds possible. */
export function unlockSound(): void {
    if (globalThis.document === undefined) {
        return
    }
    const names = ['pointerup', 'keydown'] as const
    const unlock = () => {
        for (const name of names) {
            document.removeEventListener(name, unlock)
        }
        audioNow()?.resume().catch(console.warn)
    }
    for (const name of names) {
        document.addEventListener(name, unlock)
    }
}

export function chime(kind: keyof typeof NOTES): void {
    const context = audioNow()
    // One that waits for a click would sound late, for something that is over.
    if (context?.state !== 'running') {
        return
    }
    for (const [at, note] of NOTES[kind].entries()) {
        const start = context.currentTime + at * NOTE_SECONDS
        const end = start + NOTE_SECONDS * 2.5
        const volume = context.createGain()
        volume.gain.setValueAtTime(0, start)
        volume.gain.linearRampToValueAtTime(LOUD, start + 0.01)
        volume.gain.exponentialRampToValueAtTime(0.0001, end)
        volume.connect(context.destination)
        const tone = context.createOscillator()
        tone.type = 'triangle'
        tone.frequency.value = note
        tone.connect(volume)
        tone.start(start)
        tone.stop(end)
    }
}
