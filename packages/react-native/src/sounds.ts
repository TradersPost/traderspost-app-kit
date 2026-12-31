// The sounds on a phone. A page makes them itself, and a phone plays files.
import { type SignalPlayer, VOICES } from '@traderspost/accounts'
import {
    type AudioPlayer,
    createAudioPlayer,
    setAudioModeAsync,
} from 'expo-audio'
import { File, Paths } from 'expo-file-system'

const SOUNDS = {
    fill: require('../sounds/fill.wav'),
    alert: require('../sounds/alert.wav'),
}

const players = new Map<string, AudioPlayer>()

async function play(
    name: string,
    source: () => string | number | Promise<string>,
) {
    let one = players.get(name)
    if (one === undefined) {
        // Music goes on, and a phone that is silent stays silent.
        await setAudioModeAsync({
            interruptionMode: 'mixWithOthers',
            playsInSilentMode: false,
        })
        one = createAudioPlayer(await source())
        players.set(name, one)
    }
    await one.seekTo(0)
    one.play()
}

/** The words of a voice are in the App Kit as text, and played from a file. */
async function clipOf(
    voice: string,
    phrase: 'Order filled' | 'Order partly filled',
): Promise<string> {
    const file = new File(
        Paths.cache,
        `${voice}-${phrase.replaceAll(' ', '-').toLowerCase()}.mp3`,
    )
    if (!file.exists) {
        const loaded = await VOICES.find(({ id }) => id === voice)?.load()
        await file.write(loaded?.clips[phrase] ?? '', { encoding: 'base64' })
    }

    return file.uri
}

export const player: SignalPlayer | undefined = {
    chime: kind => {
        play(kind, () => SOUNDS[kind]).catch(console.warn)
    },
    say: (voice, phrase) =>
        play(`${voice} ${phrase}`, () => clipOf(voice, phrase)),
    prepare: voice => {
        clipOf(voice, 'Order filled').catch(console.warn)
    },
}
