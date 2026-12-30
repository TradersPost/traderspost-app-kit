// The build of an app with the tokens of a person in its page: it runs no script of others, and talks to TradersPost only.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Plugin } from 'vite'

/** What stands for the policy in `index.html`. */
const PLACE = '%CONTENT_SECURITY_POLICY%'
const API = 'https://api.traderspost.io'
/** Where TradersPost has the logos of the brokers. */
const LOGOS = 'https://djvmrazth1gp2.cloudfront.net'
/** While developing, React's plugin has a script in the page itself. This lets that one in, and the built app has neither. */
const DEV_NONCE = 'dev'

export interface TradersPostOptions {
    /** The port on this computer. TradersPost sends the person back to it after the sign-in, so it is always the same. */
    port: number
    /** Other addresses the page may call, as `https://news.example.com`. Default: none. */
    connect?: string[]
    /** Other addresses the page may show images from. Default: none. */
    images?: string[]
}

/** A content security policy for the page, and the rest of the build an app on TradersPost needs. The API is `VITE_TRADERSPOST_API` of the environment, or TradersPost itself. */
export function traderspost({
    port,
    connect = [],
    images = [],
}: TradersPostOptions): Plugin {
    const address = { host: '127.0.0.1', port, strictPort: true }
    let policy = ''
    let notice = ''

    return {
        name: 'traderspost',
        config: (_, { command }) => ({
            ...(command === 'serve' ? { html: { cspNonce: DEV_NONCE } } : {}),
            server: address,
            preview: address,
            // The policy allows no font from a data address.
            build: { assetsInlineLimit: 0 },
        }),
        configResolved({ command, env, root }) {
            policy = policyOf({
                api: String(env.VITE_TRADERSPOST_API || API),
                isDev: command === 'serve',
                connect,
                images,
            })
            notice = join(root, 'NOTICE')
        },
        transformIndexHtml(html) {
            if (!html.includes(PLACE)) {
                throw new Error(
                    `index.html has no policy. Put this in its head: <meta http-equiv="Content-Security-Policy" content="${PLACE}" />`,
                )
            }

            return html.replace(PLACE, policy)
        },
        // The licenses of what is built in ask for it wherever the app is passed on.
        generateBundle() {
            if (existsSync(notice)) {
                this.emitFile({
                    type: 'asset',
                    fileName: 'NOTICE.txt',
                    source: readFileSync(notice),
                })
            }
        },
    }
}

const policyOf = ({
    api,
    isDev,
    connect,
    images,
}: {
    api: string
    isDev: boolean
    connect: string[]
    images: string[]
}): string =>
    [
        "default-src 'self'",
        `script-src 'self'${isDev ? ` 'nonce-${DEV_NONCE}'` : ''}`,
        "style-src 'self' 'unsafe-inline'",
        ["img-src 'self' data: blob:", LOGOS, ...images].join(' '),
        ["connect-src 'self'", sourcesOf(api), ...connect].join(' '),
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'self'",
    ].join('; ')

/** Where the page may connect to: the API and its streams, which can be on a host beside it. */
export function sourcesOf(api: string): string {
    const { protocol, hostname, host } = new URL(api)
    const isNumber = /^[\d.]+$/.test(hostname)
    const [, ...parent] = hostname.split('.')
    const hosts =
        isNumber || parent.length < 2 ? [host] : [host, `*.${parent.join('.')}`]
    const stream = protocol === 'https:' ? 'wss:' : 'ws:'

    return hosts
        .flatMap(one => [`${protocol}//${one}`, `${stream}//${one}`])
        .join(' ')
}
