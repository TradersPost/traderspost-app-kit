// Goes back to a bar of the past, and shows what came after it one bar at a time.
import type { Vela } from '@luxalgo/vela'
import { Store } from '@traderspost/accounts'

/** How many bars a second. */
export const REPLAY_SPEEDS = [1, 2, 5, 10] as const

export class Replay extends Store {
    /** `picking`: the next click on the chart says where it starts. */
    state: 'off' | 'picking' | 'on' = 'off'
    isPlaying = false
    speed: (typeof REPLAY_SPEEDS)[number] = 1
    /** The time of the newest bar that is shown, or null. */
    at: number | null = null
    /** How many bars are still to come. */
    remaining = 0
    #chart: Vela | null = null
    #stopPicking = () => {}

    /** The chart does this itself, for the one it draws. */
    addTo(chart: Vela | null): void {
        this.#stopPicking()
        this.#chart = chart
        this.#set({ state: 'off', isPlaying: false, at: null, remaining: 0 })
        if (chart === null) {
            return
        }
        chart.on('replay:start', ({ cursorTime, remaining }) =>
            this.#set({
                state: 'on',
                isPlaying: false,
                at: cursorTime,
                remaining,
            }),
        )
        chart.on('replay:step', ({ cursorTime, remaining }) =>
            this.#set({ at: cursorTime, remaining }),
        )
        chart.on('replay:play', () => this.#set({ isPlaying: true }))
        chart.on('replay:pause', () => this.#set({ isPlaying: false }))
        chart.on('replay:end', () =>
            this.#set({
                state: 'off',
                isPlaying: false,
                at: null,
                remaining: 0,
            }),
        )
        chart.on('load:start', () => {
            if (this.state === 'picking') {
                this.stop()
            }
        })
    }

    #set(
        change: Partial<
            Pick<Replay, 'state' | 'isPlaying' | 'at' | 'remaining'>
        >,
    ): void {
        Object.assign(this, change)
        this.changed()
    }

    /** Lets the person click the bar to start from. */
    pick(): void {
        const chart = this.#chart
        if (chart === null || this.state === 'picking') {
            return
        }
        chart.replay.pause()
        const { renderer } = chart
        renderer.set({
            crosshairOverride: {
                horizontal: false,
                shadeRight: { color: '#33a5f2', opacity: 0.18 },
            },
            drawingsInteractive: false,
        })
        const stopClicks = renderer.onClick(({ time }) => {
            if (time !== null) {
                this.start(time).catch(console.error)
            }
        })
        this.#stopPicking = () => {
            stopClicks()
            renderer.set({ crosshairOverride: null, drawingsInteractive: true })
            this.#stopPicking = () => {}
        }
        this.#set({ state: 'picking' })
    }

    /** Shows the chart as it was at `time`, in milliseconds. While it replays, this goes to another time. */
    async start(time: number): Promise<void> {
        const chart = this.#chart
        if (chart === null) {
            return
        }
        this.#stopPicking()
        this.#set({ state: chart.replay.state.active ? 'on' : 'off' })
        await chart.replay.start({ from: time })
    }

    step(): void {
        this.#chart?.replay.pause()
        this.#chart?.replay.step()
    }

    toggle(): void {
        if (this.state !== 'on') {
            return
        }
        if (this.isPlaying) {
            this.#chart?.replay.pause()
        } else {
            this.#chart?.replay.play(1000 / this.speed)
        }
    }

    setSpeed(speed: Replay['speed']): void {
        this.speed = speed
        if (this.isPlaying) {
            this.#chart?.replay.play(1000 / speed)
        }
        this.changed()
    }

    /** Goes back to the live chart. */
    stop(): void {
        this.#stopPicking()
        if (this.#chart?.replay.state.active) {
            this.#chart.replay.stop()
        } else {
            this.#set({ state: 'off' })
        }
    }
}
