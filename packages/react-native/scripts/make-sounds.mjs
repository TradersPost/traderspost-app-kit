// Makes the two sounds of the app: `node packages/react-native/scripts/make-sounds.mjs`. They have the notes of the App Kit in a browser.
import { writeFileSync } from 'node:fs'

const NOTES = {
    // Two notes up.
    fill: [659.25, 987.77],
    // The same two, twice.
    alert: [880, 1174.66, 880, 1174.66],
}
const RATE = 22_050
const NOTE = 0.13
const LAST = NOTE * 2.5
const LOUD = 0.5

for (const [name, notes] of Object.entries(NOTES)) {
    const samples = new Float32Array(
        Math.ceil((NOTE * (notes.length - 1) + LAST) * RATE),
    )
    for (const [at, hertz] of notes.entries()) {
        const start = Math.round(at * NOTE * RATE)
        for (let i = 0; i < LAST * RATE; i++) {
            const seconds = i / RATE
            const fade =
                Math.min(1, seconds / 0.01) * Math.exp((-7 * seconds) / LAST)
            const triangle =
                (2 / Math.PI) *
                Math.asin(Math.sin(2 * Math.PI * hertz * seconds))
            samples[start + i] = (samples[start + i] ?? 0) + triangle * fade
        }
    }
    const data = Buffer.alloc(44 + samples.length * 2)
    data.write('RIFF')
    data.writeUInt32LE(data.length - 8, 4)
    data.write('WAVEfmt ', 8)
    data.writeUInt32LE(16, 16)
    data.writeUInt16LE(1, 20)
    data.writeUInt16LE(1, 22)
    data.writeUInt32LE(RATE, 24)
    data.writeUInt32LE(RATE * 2, 28)
    data.writeUInt16LE(2, 32)
    data.writeUInt16LE(16, 34)
    data.write('data', 36)
    data.writeUInt32LE(samples.length * 2, 40)
    for (const [i, sample] of samples.entries()) {
        const level = Math.max(-1, Math.min(1, sample * LOUD))
        data.writeInt16LE(Math.round(level * 32_767), 44 + i * 2)
    }
    writeFileSync(new URL(`../sounds/${name}.wav`, import.meta.url), data)
}
