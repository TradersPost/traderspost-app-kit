import type { HeldPosition } from '@traderspost/accounts'
import { positionText } from '@traderspost/accounts/text'
import type { OrderSide } from '@traderspost/sdk'
import type { PositionAction } from './position-actions.ts'
import { actionText } from './text.ts'

/** One with a `why` cannot be chosen, and says so. */
export interface MenuAction {
    label: string
    /** Of the order it starts. */
    side?: OrderSide
    why?: string
    run: () => void
}

/** Some actions, for a menu at a place of the page. */
export interface Menu {
    title: string
    actions: MenuAction[]
    /** Its left and top edge, from its width and height. */
    placed: (width: number, height: number) => [left: number, top: number]
}

/** What can be done with a position besides closing it. */
export const positionMenu = (
    position: HeldPosition,
    actions: PositionAction[],
    { x, y }: { x: number; y: number },
): Menu => ({
    title: positionText(position),
    actions: actions.map(action => {
        const [label, why] = actionText(action)

        return { label, why, run: action.run }
    }),
    placed: () => [x - 20, y + 14],
})
