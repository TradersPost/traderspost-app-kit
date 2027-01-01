// For an app that uses `virtual:traderspost-library`: `"types": ["@traderspost/vite/library"]` in its tsconfig.json.
declare module 'virtual:traderspost-library' {
    import type { Indicator, Strategy } from '@traderspost/engine'

    /** By the name of the file, without its ending. */
    export const indicators: Record<string, Indicator>
    export const strategies: Record<string, Strategy>
    /** The files that could not be loaded. */
    export const problems: { file: string; text: string }[]
}
