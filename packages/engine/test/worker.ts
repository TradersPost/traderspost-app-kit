// The file of a worker, as an app has one.
import { parentPort } from 'node:worker_threads'
import { work } from '../src/index.ts'
import { averages, broken } from './averages.ts'

if (parentPort !== null) {
    work([averages, { ...broken, start: () => () => {} }], parentPort)
}
