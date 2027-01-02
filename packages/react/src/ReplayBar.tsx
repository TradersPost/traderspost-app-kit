import { REPLAY_SPEEDS, type Replay } from '@traderspost/chart'
import { useEffect } from 'react'
import { Button } from './Button.tsx'
import { Choice } from './Field.tsx'
import { BAR_CHOICE } from './looks.ts'
import { useStore } from './use-store.ts'

const TIME = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
})

/** Plays the past of a chart bar by bar. Nothing is drawn while it is off. `ChartStage` has it already. */
export function ReplayBar({ replay }: { replay: Replay }) {
    useStore(replay)
    const { state, isPlaying, speed, at, remaining } = replay
    const isPicking = state === 'picking'
    useEffect(() => {
        if (!isPicking) {
            return
        }
        const pressed = ({ key }: KeyboardEvent) => {
            if (key === 'Escape') {
                replay.stop()
            }
        }
        document.addEventListener('keydown', pressed)

        return () => document.removeEventListener('keydown', pressed)
    }, [isPicking, replay])
    if (state === 'off') {
        return null
    }

    return (
        <section className="tp-replay" aria-label="Replay">
            {isPicking ? (
                <>
                    <span role="status">Click the bar to start from</span>
                    <Button size="small" onClick={() => replay.stop()}>
                        Cancel
                    </Button>
                </>
            ) : (
                <>
                    <Button
                        size="small"
                        look="main"
                        disabled={remaining === 0}
                        onClick={() => replay.toggle()}
                    >
                        {isPlaying ? 'Pause' : 'Play'}
                    </Button>
                    <Button
                        size="small"
                        disabled={remaining === 0}
                        onClick={() => replay.step()}
                    >
                        Next bar
                    </Button>
                    <Choice
                        size="sm"
                        aria-label="Speed"
                        className={BAR_CHOICE}
                        options={REPLAY_SPEEDS.map(
                            one => [String(one), `${one}×`] as const,
                        )}
                        value={speed}
                        onChange={({ target }) =>
                            replay.setSpeed(
                                Number(target.value) as Replay['speed'],
                            )
                        }
                    />
                    <span className="tp-replay-left">
                        {at !== null && TIME.format(at)}
                        {remaining === 0 && ', the newest bar'}
                    </span>
                    <Button size="small" onClick={() => replay.stop()}>
                        Back to live
                    </Button>
                </>
            )}
        </section>
    )
}
