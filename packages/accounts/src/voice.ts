// Words said by a voice. They are clips, as the voices of browsers differ and most sound like a machine.
import { audioNow } from './chime.ts'

/** What can be said. */
export type Phrase = 'Order filled' | 'Order partly filled'
export type Clips = Record<Phrase, string>

/** The voices to choose from. Only what the person chose is loaded. */
export const VOICES = [
    {
        id: 'heart',
        name: 'Heart',
        about: 'American, warm',
        load: () => import('./voices/heart.ts'),
    },
    {
        id: 'bella',
        name: 'Bella',
        about: 'American, bright',
        load: () => import('./voices/bella.ts'),
    },
    {
        id: 'nicole',
        name: 'Nicole',
        about: 'American, quiet',
        load: () => import('./voices/nicole.ts'),
    },
    {
        id: 'michael',
        name: 'Michael',
        about: 'American, calm',
        load: () => import('./voices/michael.ts'),
    },
    {
        id: 'fenrir',
        name: 'Fenrir',
        about: 'American, firm',
        load: () => import('./voices/fenrir.ts'),
    },
    {
        id: 'puck',
        name: 'Puck',
        about: 'American, lively',
        load: () => import('./voices/puck.ts'),
    },
    {
        id: 'emma',
        name: 'Emma',
        about: 'British, clear',
        load: () => import('./voices/emma.ts'),
    },
    {
        id: 'george',
        name: 'George',
        about: 'British, deep',
        load: () => import('./voices/george.ts'),
    },
] as const satisfies readonly {
    id: string
    name: string
    about: string
    load: () => Promise<{ clips: Clips }>
}[]

export type Voice = (typeof VOICES)[number]['id']

export const isVoice = (id: unknown): id is Voice =>
    VOICES.some(voice => voice.id === id)

type Decoded = Record<Phrase, AudioBuffer>
const loaded = new Map<Voice, Promise<Decoded>>()

async function decode(id: Voice, context: AudioContext): Promise<Decoded> {
    const clips = await VOICES.find(voice => voice.id === id)?.load()
    if (clips === undefined) {
        throw new Error(`There is no voice ${id}`)
    }
    const sound = (phrase: Phrase) =>
        context.decodeAudioData(
            Uint8Array.from(atob(clips.clips[phrase]), letter =>
                letter.charCodeAt(0),
            ).buffer,
        )

    return {
        'Order filled': await sound('Order filled'),
        'Order partly filled': await sound('Order partly filled'),
    }
}

/** Loads a voice before it is needed, so that the first words are not late. */
export function loadVoice(id: Voice): Promise<Decoded> | null {
    const context = audioNow()
    if (context === null) {
        return null
    }
    let voice = loaded.get(id)
    if (voice === undefined) {
        voice = decode(id, context)
        loaded.set(id, voice)
        // Tried again the next time.
        voice.catch(() => loaded.delete(id))
    }

    return voice
}

let playing: AudioBufferSourceNode | null = null

/**
 * Says it, one at a time: with many fills in a moment, a queue of the same words would go on long after. Nothing
 * is said before the first click in the page. `isChosen` says it over what is said now, to hear a voice that was just chosen.
 */
export async function speak(
    id: Voice,
    phrase: Phrase,
    isChosen = false,
): Promise<void> {
    const context = audioNow()
    const voice = await loadVoice(id)
    if (
        voice === null ||
        context?.state !== 'running' ||
        (playing !== null && !isChosen)
    ) {
        return
    }
    playing?.stop()
    const said = context.createBufferSource()
    said.buffer = voice[phrase]
    said.connect(context.destination)
    said.onended = () => {
        if (playing === said) {
            playing = null
        }
    }
    said.start()
    playing = said
}
