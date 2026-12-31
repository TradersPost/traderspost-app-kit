import { File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'

/** Offers the picture of the chart to the other apps of the phone. */
export const sharePicture:
    | ((name: string, base64: string) => Promise<void>)
    | undefined = async (name, base64) => {
    const file = new File(Paths.cache, `${name.replace(/[^\w.-]+/g, '-')}.png`)
    await file.write(base64, { encoding: 'base64' })
    await Sharing.shareAsync(file.uri, { mimeType: 'image/png' })
}
