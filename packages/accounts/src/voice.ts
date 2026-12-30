// Words said by the voice of the browser or the device. Nothing is loaded or sent by the app.

/** Whether there is a voice at all. */
export const canSpeak = (): boolean =>
    globalThis.speechSynthesis !== undefined &&
    globalThis.SpeechSynthesisUtterance !== undefined

/** Says it once at a time: with many fills in a moment, a queue of the same words would go on long after. */
export function speak(words: string): void {
    if (!speechSynthesis.speaking && !speechSynthesis.pending) {
        const said = new SpeechSynthesisUtterance(words)
        said.lang = 'en-US'
        speechSynthesis.speak(said)
    }
}
