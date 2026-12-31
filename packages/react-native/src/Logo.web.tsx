import type { Logo as OnPhone } from './Logo'

export const Logo: typeof OnPhone = ({ uri, size, onError }) => (
    <img src={uri} alt="" width={size} height={size} onError={onError} />
)
