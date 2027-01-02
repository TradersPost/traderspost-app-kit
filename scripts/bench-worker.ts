// A worker of `npm run bench`.
import { parentPort, workerData } from 'node:worker_threads'
import type * as Engine from '../packages/engine/src/index.ts'
import { strategiesOf } from './bench-strategies.ts'

const { engine, indicators } = workerData as Record<string, string>
const { work, ...rest }: typeof Engine = await import(engine ?? '')
const { usual } = strategiesOf(
    { work, ...rest },
    await import(indicators ?? ''),
)
if (parentPort !== null) {
    work([usual as Engine.Strategy], parentPort)
}
