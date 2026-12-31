/** What Metro needs to know: the SDK looks for the package `ws` on servers only. A phone has a WebSocket of its own, so there is nothing to bundle. */
exports.withTradersPost = config => {
    const before = config.resolver.resolveRequest
    config.resolver.resolveRequest = (context, name, platform) =>
        name === 'ws'
            ? { type: 'empty' }
            : (before ?? context.resolveRequest)(context, name, platform)

    return config
}
