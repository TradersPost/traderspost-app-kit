import { useEffect, useRef, useState } from 'react'
// The logos have style sheets, which the plain `SvgXml` leaves out.
import { SvgCss } from 'react-native-svg/css'
import { scalable } from './svg'

const loaded = new Map<string, Promise<string>>()

/** Each logo is loaded once, however often it is shown. */
function load(uri: string): Promise<string> {
    let logo = loaded.get(uri)
    if (logo === undefined) {
        logo = fetch(uri).then(async answer => {
            if (!answer.ok) {
                throw new Error(`No logo: ${answer.status}`)
            }

            return scalable(await answer.text())
        })
        logo.catch(() => loaded.delete(uri))
        loaded.set(uri, logo)
    }

    return logo
}

/** A drawing from the web. A phone has no pictures of this kind, so it is drawn here. */
export function Logo({
    uri,
    size,
    onError,
}: {
    uri: string
    size: number
    onError: () => void
}) {
    const [svg, setSvg] = useState<string | null>(null)
    const failed = useRef(onError)
    failed.current = onError
    useEffect(() => {
        let isGone = false
        load(uri).then(
            text => isGone || setSvg(text),
            () => isGone || failed.current(),
        )

        return () => {
            isGone = true
        }
    }, [uri])

    return svg && <SvgCss xml={svg} width={size} height={size} />
}
