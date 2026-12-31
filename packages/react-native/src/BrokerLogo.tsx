import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Logo } from './Logo'
import { Words } from './Words'

/** TradersPost has the logo of every broker there, by the name the API gives it. */
const logoOf = (name: string): string =>
    `https://djvmrazth1gp2.cloudfront.net/images/icons/${encodeURIComponent(name)}.svg`

/** The logo of a broker, or its first letter when there is none. Its name is always beside it, so a screen reader skips it. */
export function BrokerLogo({
    name,
    size = 36,
}: {
    name: string
    size?: number
}) {
    const [missing, setMissing] = useState('')

    return (
        <View
            aria-hidden
            style={[
                styles.logo,
                { width: size, height: size, borderRadius: size * 0.28 },
            ]}
        >
            {missing === name ? (
                <Words look="strong" color="#0e141a">
                    {name.charAt(0).toUpperCase()}
                </Words>
            ) : (
                <Logo
                    key={name}
                    uri={logoOf(name)}
                    size={size * 0.7}
                    onError={() => setMissing(name)}
                />
            )}
        </View>
    )
}

const styles = StyleSheet.create({
    logo: {
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        backgroundColor: '#fff',
    },
})
