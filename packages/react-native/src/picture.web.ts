/** A browser downloads it by itself. */
export const sharePicture:
    | ((name: string, base64: string) => Promise<void>)
    | undefined = undefined
