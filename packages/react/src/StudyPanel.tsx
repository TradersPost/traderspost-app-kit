import type { Goal, Input, InputValue, Space, Tried } from '@traderspost/engine'
import { sizeOf } from '@traderspost/engine'
import type { Study } from '@traderspost/runner'
import {
    findingTexts,
    forwardTestText,
    GOALS,
    inputText,
    percentText,
    SEARCH_TEXT,
    scoreText,
    testProblemText,
} from '@traderspost/runner/text'
import { useState } from 'react'
import { Button } from './Button.tsx'
import { Check, SelectField } from './Field.tsx'
import { cx } from './looks.ts'
import { Table } from './Table.tsx'
import { TypedNumber } from './TypedNumber.tsx'
import { useStore } from './use-store.ts'

/** How many are tried at most when all of them would take too long. */
const MOST = 1_000
/** How many of them are listed. */
const LISTED = 20

interface Range {
    isOn: boolean
    from: number
    to: number
    step: number
}

/** From half of the usual value to twice it, in about ten steps. */
function rangeOf(input: Input, value: InputValue): Range {
    if (input.kind !== 'number') {
        return { isOn: false, from: 0, to: 0, step: 1 }
    }
    const { min = -Infinity, max = Infinity } = input
    const now = Number(value)
    const least = input.step ?? (Number.isInteger(now) ? 1 : 0.1)
    const low = Math.min(now / 2, now * 2)
    const high = Math.max(now / 2, now * 2)
    const step = Math.max(least, Math.round((high - low) / 10 / least) * least)
    const round = (one: number) =>
        Number(
            Math.min(
                max,
                Math.max(min, Math.round(one / least) * least),
            ).toPrecision(12),
        )

    return {
        isOn: true,
        from: round(low),
        to: round(high),
        step: Number(step.toPrecision(12)),
    }
}

/** Looks for better inputs, and tries whether they hold on bars they were not found with. */
export function StudyPanel({
    study,
    allows,
    className = '',
}: {
    study: Study
    /** Leaves out inputs that make no sense together. */
    allows?: (inputs: Record<string, InputValue>) => boolean
    className?: string
}) {
    useStore(study)
    useStore(study.test)
    const { test, isReady, state, looking, progress, error, findings } = study
    const { strategy } = test.plan
    const inputs = Object.entries(strategy.inputs ?? {})
    const [typed, setTyped] = useState<Record<string, Partial<Range>>>({})
    const [goal, setGoal] = useState<Goal>('net')
    // The goal of what is shown, which stays when another one is chosen.
    const [shown, setShown] = useState<Goal>('net')
    const keyOf = (name: string) => `${strategy.name} ${name}`
    const rangeFor = (name: string, input: Input): Range => ({
        ...rangeOf(input, input.default),
        ...typed[keyOf(name)],
    })
    const chosen = inputs.filter(([name, input]) => rangeFor(name, input).isOn)
    const space: Space = Object.fromEntries(
        chosen.map(([name, input]) => {
            const { from, to, step } = rangeFor(name, input)

            return [
                name,
                input.kind === 'number'
                    ? { from, to: Math.max(from, to), step }
                    : input.kind === 'choice'
                      ? input.choices
                      : [true, false],
            ]
        }),
    )
    const count = chosen.length === 0 ? 0 : sizeOf(space)
    const options = {
        space,
        goal,
        way: count > MOST ? ('smart' as const) : ('all' as const),
        tries: MOST,
        fewestTrades: 10,
        ...(allows && { allows }),
    }
    const isBusy = state === 'running'
    const canSearch = isReady && count > 0

    return (
        <section aria-label="Study" className={cx('tp-study', className)}>
            <div className="tp-study-inputs">
                {inputs.map(([name, input]) => (
                    <RangeFields
                        key={keyOf(name)}
                        label={inputText(name, input)}
                        input={input}
                        range={rangeFor(name, input)}
                        onRange={change =>
                            setTyped({
                                ...typed,
                                [keyOf(name)]: {
                                    ...typed[keyOf(name)],
                                    ...change,
                                },
                            })
                        }
                    />
                ))}
            </div>
            <div className="tp-study-bar">
                <SelectField
                    label="Look for"
                    value={goal}
                    options={GOALS}
                    onChange={({ target }) => {
                        const next = GOALS.find(([one]) => one === target.value)
                        if (next !== undefined) {
                            setGoal(next[0])
                        }
                    }}
                />
                <Button
                    look="main"
                    disabled={!canSearch}
                    onClick={() => {
                        setShown(goal)
                        study.search(options)
                    }}
                >
                    {count > MOST
                        ? `Try ${MOST.toLocaleString('en-US')} of ${count.toLocaleString('en-US')}`
                        : `Try ${count === 1 ? 'it' : `all ${count}`}`}
                </Button>
                {!study.isOfSeveral && (
                    <>
                        <Button
                            disabled={!canSearch}
                            onClick={() =>
                                study.walk({
                                    ...options,
                                    // It is done again for each window.
                                    tries: Math.min(200, MOST),
                                    way: count > 200 ? 'smart' : 'all',
                                    fewestTrades: 3,
                                })
                            }
                        >
                            Walk forward
                        </Button>
                        <Button
                            disabled={!isReady}
                            onClick={() => study.inspect()}
                        >
                            Look for mistakes
                        </Button>
                    </>
                )}
                {isBusy && (
                    <Button onClick={() => study.stop()}>
                        Stop
                        {looking === 'mistakes'
                            ? ''
                            : ` at ${Math.round(100 * progress)}%`}
                    </Button>
                )}
            </div>
            <progress
                className="tp-test-progress"
                aria-label="Study"
                aria-hidden={!isBusy}
                data-busy={isBusy || undefined}
                value={progress}
            />
            {state === 'failed' && (
                <p role="alert" className="tp-study-text">
                    {testProblemText(error)}
                </p>
            )}
            {findings !== null && (
                <ul aria-label="Mistakes" className="tp-test-notes">
                    {findingTexts(findings).map(text => (
                        <li key={text}>{text}</li>
                    ))}
                    {findingTexts(findings).length === 0 && (
                        <li>
                            Nothing was found: it does not know the future, and
                            does the same each time.
                        </li>
                    )}
                </ul>
            )}
            {study.forward !== null && <Forward study={study} />}
            {study.tried.length > 0 && (
                <TriedList study={study} goal={shown} names={inputs} />
            )}
        </section>
    )
}

function RangeFields({
    label,
    input,
    range: { isOn, from, to, step },
    onRange,
}: {
    label: string
    input: Input
    range: Range
    onRange: (change: Partial<Range>) => void
}) {
    const field = (
        name: 'from' | 'to' | 'step',
        text: string,
        value: number,
    ) => (
        <TypedNumber
            label={text}
            value={value}
            min={name === 'step' ? Number.MIN_VALUE : undefined}
            {...(name !== 'step' &&
                input.kind === 'number' && { min: input.min, max: input.max })}
            onValue={one => onRange({ [name]: one })}
        />
    )

    return (
        <fieldset className="tp-study-input">
            <Check
                label={label}
                checked={isOn}
                onChange={({ target }) => onRange({ isOn: target.checked })}
            />
            {isOn && input.kind === 'number' && (
                <div>
                    {field('from', 'From', from)}
                    {field('to', 'To', to)}
                    {field('step', 'Step', step)}
                </div>
            )}
        </fieldset>
    )
}

type Named = [name: string, input: Input][]

const inputsText = (names: Named, inputs: Tried['inputs']) =>
    names
        .map(([name, input]) => `${inputText(name, input)} ${inputs[name]}`)
        .join(', ')

function TriedList({
    study,
    goal,
    names,
}: {
    study: Study
    goal: Goal
    names: Named
}) {
    const { tried, test } = study
    const changed = names.filter(
        ([name]) => new Set(tried.map(one => one.inputs[name])).size > 1,
    )
    const goalName = GOALS.find(([one]) => one === goal)?.[1] ?? ''
    const isUsed = ({ inputs }: Tried) =>
        names.every(([name]) => test.inputs[name] === inputs[name])

    return (
        <>
            <p className="tp-study-text">{SEARCH_TEXT}</p>
            <TriedMap study={study} goal={goal} names={changed} />
            <Table
                label="The best inputs"
                cards="named"
                rows={tried.slice(0, LISTED)}
                keyOfRow={({ inputs }) => JSON.stringify(inputs)}
                isChosen={isUsed}
                columns={[
                    ...changed.map(([name, input], index) => ({
                        name: inputText(name, input),
                        isHead: index === 0,
                        cell: (one: Tried) => String(one.inputs[name]),
                    })),
                    {
                        name: goalName,
                        isNumber: true,
                        cell: ({ score }) => scoreText(goal, score),
                    },
                    {
                        name: 'Its neighbors',
                        isNumber: true,
                        cell: ({ nearby }) => scoreText(goal, nearby),
                    },
                    {
                        name: 'Return',
                        isNumber: true,
                        cell: ({ summary }) => percentText(summary.netPercent),
                    },
                    {
                        name: 'Drawdown',
                        isNumber: true,
                        cell: ({ summary }) =>
                            `${summary.maxDrawdownPercent.toFixed(1)}%`,
                    },
                    {
                        name: 'Closed trades',
                        isNumber: true,
                        cell: ({ summary }) => summary.trades,
                    },
                    {
                        name: '',
                        cell: one => (
                            <Button
                                size="small"
                                disabled={isUsed(one)}
                                onClick={() => study.use(one.inputs)}
                            >
                                {isUsed(one) ? 'Used' : 'Use'}
                            </Button>
                        ),
                    },
                ]}
            />
        </>
    )
}

/** The best score for each pair of values of the first two inputs. A good place has good ones around it. */
function TriedMap({
    study,
    goal,
    names,
}: {
    study: Study
    goal: Goal
    names: Named
}) {
    const [across, down] = names.filter(([, { kind }]) => kind === 'number')
    if (across === undefined || down === undefined) {
        return null
    }
    const { tried } = study
    const valuesOf = (name: string) =>
        [...new Set(tried.map(({ inputs }) => Number(inputs[name])))].sort(
            (a, b) => a - b,
        )
    const best = new Map<string, Tried>()
    // The best are first.
    for (const one of tried) {
        const key = `${one.inputs[across[0]]} ${one.inputs[down[0]]}`
        if (!best.has(key)) {
            best.set(key, one)
        }
    }
    const scores = tried.flatMap(({ score }) =>
        score === null || !Number.isFinite(score) ? [] : [score],
    )
    const high = scores.reduce((a, b) => Math.max(a, b), -Infinity)
    const low = scores.reduce((a, b) => Math.min(a, b), Infinity)
    const partOf = (score: number) =>
        high === low ? 0.5 : Math.min(1, (score - low) / (high - low))
    const columns = valuesOf(across[0])
    const label = `${inputText(...across)} across, ${inputText(...down).toLowerCase()} down`

    return (
        <figure className="tp-study-map">
            <div className="tp-result-scroll">
                <table aria-label={label}>
                    <thead>
                        <tr>
                            <td />
                            {columns.map(value => (
                                <th key={value} scope="col">
                                    {value}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>
                        {valuesOf(down[0]).map(row => (
                            <tr key={row}>
                                <th scope="row">{row}</th>
                                {columns.map(column => {
                                    const one = best.get(`${column} ${row}`)
                                    const score = one?.score ?? null

                                    return (
                                        <td key={column}>
                                            {one !== undefined && (
                                                <button
                                                    type="button"
                                                    aria-label={`${inputsText(names, one.inputs)}: ${scoreText(goal, score)}`}
                                                    title={`${inputsText(names, one.inputs)}: ${scoreText(goal, score)}`}
                                                    style={
                                                        score === null
                                                            ? undefined
                                                            : {
                                                                  ['--part' as string]: `${Math.round(8 + 92 * partOf(score))}%`,
                                                              }
                                                    }
                                                    onClick={() =>
                                                        study.use(one.inputs)
                                                    }
                                                />
                                            )}
                                        </td>
                                    )
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            <figcaption>
                {label}. The stronger the color, the better.
            </figcaption>
        </figure>
    )
}

function Forward({ study: { forward, test } }: { study: Study }) {
    if (forward === null) {
        return null
    }
    const names = Object.entries(test.plan.strategy.inputs ?? {})
    const day = (time: number) =>
        new Date(time).toLocaleDateString('en-US', {
            dateStyle: 'medium',
            timeZone: test.timezone,
        })

    return (
        <>
            <p className="tp-study-text">
                {forwardTestText(forward)} All tests together:{' '}
                {percentText(forward.result.summary.netPercent)}.
            </p>
            <Table
                label="Walking forward"
                cards="named"
                rows={forward.windows}
                keyOfRow={({ tested }) => String(tested.from)}
                columns={[
                    {
                        name: 'Tested from',
                        isHead: true,
                        cell: ({ tested }) => day(tested.from),
                    },
                    {
                        name: 'Found inputs',
                        cell: ({ inputs }) => inputsText(names, inputs),
                    },
                    {
                        name: 'Where found',
                        isNumber: true,
                        cell: ({ before }) => percentText(before.netPercent),
                    },
                    {
                        name: 'After that',
                        isNumber: true,
                        cell: ({ after }) => percentText(after.netPercent),
                    },
                    {
                        name: 'Closed trades',
                        isNumber: true,
                        cell: ({ after }) => after.trades,
                    },
                ]}
            />
        </>
    )
}
