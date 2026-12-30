/** Where the keyboard is in a list that opens from a button, and what is done after a key. */
export type Choice =
    /** At this one, with the list open. */
    | { at: number }
    /** This one was chosen, and the list closes. */
    | { chosen: number }

/**
 * What a key does in a list that works as a `<select>`: the arrows and Home and End move, Enter and the space bar choose, and a letter goes to the
 * next name that starts with it. Null for a key that does nothing. `at` is null while the list is closed, and `chosen` is -1 for none.
 */
export function choiceAt(
    key: string,
    names: string[],
    at: number | null,
    chosen: number,
): Choice | null {
    const last = names.length - 1
    const moves: Record<string, number> = {
        ArrowDown: Math.min((at ?? 0) + 1, last),
        ArrowUp: Math.max((at ?? 0) - 1, 0),
        Home: 0,
        End: last,
    }
    const move = moves[key]
    const opened = { at: Math.max(chosen, 0) }
    if (move !== undefined) {
        return at === null ? opened : { at: move }
    }
    if (key === 'Enter' || key === ' ') {
        return at === null ? opened : { chosen: at }
    }
    if (!/^[\p{L}\p{N}]$/u.test(key)) {
        return null
    }
    const from = (at ?? chosen) + 1
    const next = [...names.keys()]
        .map(step => (from + step) % names.length)
        .find(index =>
            names[index]?.toLowerCase().startsWith(key.toLowerCase()),
        )

    return next === undefined ? null : { at: next }
}
