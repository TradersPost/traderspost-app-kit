// The smallest app that people sign in to: a button, and the accounts of who pressed it.
import { createClient, Scope } from '@traderspost/sdk'
import { SignIn } from '@traderspost/sign-in'

// The mock that `start.ts` runs. For TradersPost itself, leave out `api`.
const signIn = new SignIn({
    appName: 'Sign-in example',
    api: 'http://127.0.0.1:8894',
})
const byId = (id: string): HTMLElement => {
    const element = document.getElementById(id)
    if (element === null) {
        throw new Error(`index.html has no element with the id "${id}".`)
    }

    return element
}
const WHY = {
    refused: 'You did not allow access.',
    failed: 'The sign-in did not finish. Try again.',
}

const result = await signIn.resume()
if (signIn.isSignedIn) {
    const client = createClient(signIn.clientOptions)
    const { data } = await client.connectionAccounts.list()
    byId('accounts').append(
        ...data.map(({ name }) => {
            const item = document.createElement('li')
            item.textContent = name

            return item
        }),
    )
    byId('status').textContent = 'You are signed in.'
    byId('button').textContent = 'Sign out'
    byId('button').onclick = () => signIn.end()
} else {
    byId('status').textContent =
        result === 'refused' || result === 'failed'
            ? WHY[result]
            : 'You are not signed in.'
    byId('button').textContent = 'Sign in to TradersPost'
    byId('button').onclick = () =>
        signIn
            .start([Scope.ReadAccount, Scope.ReadTrading])
            .catch((error: unknown) => {
                console.error(error)
                byId('status').textContent = 'TradersPost did not answer.'
            })
}
