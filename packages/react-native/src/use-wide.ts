import { useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** How high the menu of a phone is. */
export const BAR = 62

/** Whether there is room for things beside each other, as on a Mac or a tablet. */
export const useWide = (): boolean => useWindowDimensions().width >= 900

/** What a screen leaves free below for the menu that floats over it. */
export const useBottom = (): number => {
    const { bottom } = useSafeAreaInsets()

    return useWide() ? bottom : Math.max(bottom - 8, 12) + BAR + 12
}
