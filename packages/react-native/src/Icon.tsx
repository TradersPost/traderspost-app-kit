// The drawings of the app: lines on a field of 24 by 24.
import Svg, { Path } from 'react-native-svg'

const PATHS = {
    portfolio: 'M12 3a9 9 0 1 0 9 9h-9z M16 3.6A9 9 0 0 1 20.4 8H16z',
    trade: 'M7 3v3 M7 15v5 M5 6h4v9H5z M17 4v5 M17 17v3 M15 9h4v8h-4z',
    watchlist:
        'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
    orders: 'M4 6h1 M4 12h1 M4 18h1 M9 6h11 M9 12h11 M9 18h11',
    settings: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4',
    more: 'M5 12h.01 M12 12h.01 M19 12h.01',
    draw: 'M4 20l4-1L19 8l-3-3L5 16z M14 7l3 3',
    bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z M10 21h4',
    down: 'M7 10l5 5 5-5',
    next: 'M10 7l5 5-5 5',
    close: 'M7 7l10 10 M17 7L7 17',
    plus: 'M12 5v14 M5 12h14',
}
export type IconName = keyof typeof PATHS

export const Icon = ({
    name,
    color,
    size = 24,
    isBold = false,
}: {
    name: IconName
    color: string
    size?: number
    isBold?: boolean
}) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
            d={PATHS[name]}
            stroke={color}
            strokeWidth={name === 'more' ? 3 : isBold ? 2.2 : 1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
)
