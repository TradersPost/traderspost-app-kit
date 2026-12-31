/** Some logos only say how large they are. Without a `viewBox` a phone cuts them off when it draws them smaller. */
export function scalable(svg: string): string {
    const [tag = ''] = /<svg[^>]*>/.exec(svg) ?? []
    const [width, height] = ['width', 'height'].map(
        name => new RegExp(`\\s${name}="([\\d.]+)(px)?"`).exec(tag)?.[1],
    )

    return /\sviewBox=/.test(tag) || width === undefined || height === undefined
        ? svg
        : svg.replace('<svg', `<svg viewBox="0 0 ${width} ${height}"`)
}
