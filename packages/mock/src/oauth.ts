// The sign-in of the mock: the same steps as at TradersPost, with a page that only asks to allow or to refuse. There is no password.
import { createHash, randomUUID } from 'node:crypto'
import { signInPage } from './page.ts'

interface Grant {
    /** The same after it is renewed. */
    owner: string
    scope: string
    access: string
    refresh: string
}

/** An answer in the way of OAuth. */
export interface OAuthAnswer {
    status: number
    body: Record<string, unknown>
}

const REFUSED: OAuthAnswer = { status: 400, body: { error: 'invalid_grant' } }

/** This computer, as an address can name it. */
const HERE = ['127.0.0.1', '[::1]', 'localhost']

/** Whether an address is of an app on this computer: a page of it, or an app with a scheme of its own, as `com.example.app://signed-in`. */
function isHere(address: string): boolean {
    if (!URL.canParse(address)) {
        return false
    }
    const { protocol, hostname } = new URL(address)

    return ['http:', 'https:'].includes(protocol)
        ? HERE.includes(hostname)
        : protocol.includes('.')
}

/** A token that is always there, so that a script or a test needs no sign-in. It opens nothing but the mock. */
export const TOKEN = 'mock-token'
const ALL_SCOPES =
    'read:account read:trading read:analytics write:config write:trading:paper write:trading:live stream:market stream:trading stream:events'

export class MockOAuth {
    #issuer: string
    #lifetime: number
    #codes = new Map<string, URLSearchParams>()
    #grants = new Set<Grant>()

    /** `lifetime` is how many seconds an access token lasts. */
    constructor(issuer: string, lifetime: number) {
        this.#issuer = issuer
        this.#lifetime = lifetime
    }

    get metadata() {
        const at = (name: string) => `${this.#issuer}/oauth/${name}`

        return {
            issuer: this.#issuer,
            authorization_endpoint: at('authorize'),
            token_endpoint: at('token'),
            registration_endpoint: at('register'),
            revocation_endpoint: at('revoke'),
            response_types_supported: ['code'],
            grant_types_supported: ['authorization_code', 'refresh_token'],
            code_challenge_methods_supported: ['S256'],
            token_endpoint_auth_methods_supported: ['none'],
            authorization_response_iss_parameter_supported: true,
        }
    }

    /**
     * The page that asks, or where to go at once with `prompt=none`, as OpenID calls it. Only an app on this computer is sent back to.
     */
    page(asked: URLSearchParams): { html: string } | { to: string } | null {
        const back = asked.get('redirect_uri') ?? ''
        if (!isHere(back)) {
            return null
        }
        const scopes = (asked.get('scope') ?? '')
            .split(' ')
            .filter(scope => /^[a-z:]+$/.test(scope))
        const code = randomUUID()
        this.#codes.set(code, asked)
        const link = (answer: Record<string, string>) => {
            const url = new URL(back)
            for (const [name, value] of Object.entries({
                ...answer,
                state: asked.get('state') ?? '',
                iss: this.#issuer,
            })) {
                url.searchParams.set(name, value)
            }

            return url.href
        }
        if (asked.get('prompt') === 'none') {
            return { to: link({ code }) }
        }
        const written = (to: string) =>
            to.replaceAll('&', '&amp;').replaceAll('"', '&quot;')

        return {
            html: signInPage({
                scopes,
                allow: written(link({ code })),
                refuse: written(link({ error: 'access_denied' })),
            }),
        }
    }

    token(sent: URLSearchParams): OAuthAnswer {
        if (sent.get('grant_type') === 'refresh_token') {
            const grant = [...this.#grants].find(
                ({ refresh }) => refresh === sent.get('refresh_token'),
            )
            if (grant === undefined) {
                return REFUSED
            }
            this.#grants.delete(grant)

            return this.#grant(grant.scope, grant.owner)
        }
        const code = sent.get('code') ?? ''
        const asked = this.#codes.get(code)
        this.#codes.delete(code)
        const challenge = createHash('sha256')
            .update(sent.get('code_verifier') ?? '')
            .digest('base64url')
        const isRight =
            asked?.get('code_challenge') === challenge &&
            asked.get('redirect_uri') === sent.get('redirect_uri')

        return isRight ? this.#grant(asked.get('scope') ?? '') : REFUSED
    }

    revoke(token: string | null): void {
        for (const grant of this.#grants) {
            if ([grant.access, grant.refresh].includes(token ?? '')) {
                this.#grants.delete(grant)
            }
        }
    }

    /** Ends every sign-in, so that the person has to do it again. */
    forget(): void {
        this.#grants.clear()
    }

    /** Who has a token and what it allows, or null when it is over. */
    signedIn(token: string): { scopes: string[]; owner: string } | null {
        const grant =
            token === TOKEN
                ? { scope: ALL_SCOPES, owner: TOKEN }
                : [...this.#grants].find(({ access }) => access === token)

        return grant === undefined
            ? null
            : { scopes: grant.scope.split(' '), owner: grant.owner }
    }

    #grant(scope: string, owner: string = randomUUID()): OAuthAnswer {
        const grant = {
            owner,
            scope,
            access: `mock-access-${randomUUID()}`,
            refresh: `mock-refresh-${randomUUID()}`,
        }
        this.#grants.add(grant)

        return {
            status: 200,
            body: {
                access_token: grant.access,
                refresh_token: grant.refresh,
                token_type: 'Bearer',
                expires_in: this.#lifetime,
                scope,
            },
        }
    }
}
