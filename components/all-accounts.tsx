import { Totals, useStore } from '@traderspost/react'
import { defineComponent } from '../component.ts'

/** Paper is no money, so it is never in one sum with what is live. */
export default defineComponent({
    name: 'All accounts',
    needs: ['accounts'],
    Component({ portfolio }) {
        useStore(portfolio, 250)
        const groups = [
            { title: 'Live', books: portfolio.of('live') },
            { title: 'Paper', books: portfolio.of('paper') },
        ].filter(({ books }) => books.length > 0)

        return (
            <div style={{ display: 'grid', gap: 18, padding: 14 }}>
                {groups.length === 0 && <p>No account is connected yet.</p>}
                {groups.map(({ title, books }) => (
                    <section key={title} aria-label={title}>
                        <h2
                            style={{
                                margin: 0,
                                fontSize: 13,
                                color: 'var(--muted-foreground)',
                            }}
                        >
                            {title}
                        </h2>
                        <Totals portfolio={portfolio} books={books} />
                    </section>
                ))}
            </div>
        )
    },
})
