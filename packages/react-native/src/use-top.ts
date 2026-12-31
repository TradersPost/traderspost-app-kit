import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Where a screen starts, under the clock of the phone. */
export const useTop = (): number => useSafeAreaInsets().top
