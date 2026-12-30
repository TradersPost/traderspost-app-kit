// Buys as many shares as lose $200 at the stop loss, after asking. On invented accounts: nothing in it is real.
// With `--yes` nobody is asked, which only a test may do.
import { createInterface } from 'node:readline/promises'
import {
    AccountBook,
    Capabilities,
    idOf,
    messageOf,
    openAccounts,
} from '@traderspost/accounts'
import { startMock } from '@traderspost/mock'
import { Ticket, Trader } from '@traderspost/orders'
import { reviewOf, sentText, whyText } from '@traderspost/orders/text'
import { createClient } from '@traderspost/sdk'

const mock = await startMock({
    port: 0,
    accounts: [{ broker: 'traderspost', mode: 'paper', cash: 100_000 }],
})
const client = createClient({ baseUrl: mock.url, token: mock.token })
const { stream, accounts } = await openAccounts(client, ['write:trading:paper'])
const [account] = accounts
const book = new AccountBook(client, stream)
book.follow(account)

const symbol = 'AAPL'
const { last } = await client.quotes.get({
    id: idOf(account),
    symbol,
    assetClass: 'us_equity',
})
const price = Number(last)

const trader = new Trader(client, book, {
    onSent: (what, sent) => console.log(`\n${sentText(what, sent)}`),
})
const ticket = new Ticket({
    book,
    trader,
    capabilities: new Capabilities(client, () => {}),
    priceOf: () => price,
    pointValueOf: () => 1,
})

// What a person does in a form.
await ticket.trade({ symbol, assetClass: 'us_equity', about: 'Apple' })
if (!ticket.isReady) {
    throw new Error(whyText(ticket, account) || messageOf(ticket.error))
}
ticket.set({ side: 'buy', risk: '200', loss: (price * 0.98).toFixed(2) })
ticket.review()

// Nothing is sent yet: the broker is asked what would happen.
const { confirmation } = trader
await new Promise<void>(resolve => {
    const stop = confirmation.onChange(() => {
        if (confirmation.asked?.step !== 'checking') {
            stop()
            resolve()
        }
    })
})
if (confirmation.asked === null) {
    throw new Error('There is nothing to confirm.')
}
const { title, about, figures, notes, action } = reviewOf(confirmation.asked)
console.log(`${title}: ${ticket.summary.quantity} ${symbol}, ${about}`)
for (const { name, value, note = '' } of figures) {
    console.log(`  ${name}: ${value} ${note}`)
}
for (const { title, texts } of notes) {
    console.log(`  ${title}: ${texts.join(' ')}`)
}

// Only a yes of the person sends it, and only once.
if (process.argv.includes('--yes') || (await isYes(`\n${action}? (y/n) `))) {
    await confirmation.send()
}
for (const { title, texts } of confirmation.asked === null
    ? []
    : reviewOf(confirmation.asked).notes) {
    console.log(`\n${title}: ${texts.join(' ')}`)
}
await mock.close()
process.exit()

async function isYes(question: string): Promise<boolean> {
    const input = createInterface(process.stdin, process.stdout)
    const answer = await input.question(question)
    input.close()

    return answer.trim().toLowerCase() === 'y'
}
