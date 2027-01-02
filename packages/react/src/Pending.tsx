/**
 * Holds the place of words or a number that are on their way, so that nothing moves when they come. What it is in says to a screen reader that it is busy.
 * It looks as the skeleton of `@traderspost/ui`, which is a box and cannot be in a line of text.
 */
export const Pending = ({ width = '5ch' }: { width?: string }) => (
    <span
        className="tp:inline-block tp:h-[0.75em] tp:max-w-full tp:animate-pulse tp:rounded-sm tp:bg-accent tp:align-baseline tp:motion-reduce:animate-none"
        style={{ width }}
        data-pending
    />
)
