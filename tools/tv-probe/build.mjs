// Builds the probe into dist/tv-probe/{app,service}.
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'esbuild'

const here = import.meta.dirname
const out = path.join(here, '../../dist/tv-probe')
const app = path.join(out, 'app')
const service = path.join(out, 'service')
const frame = path.join(service, 'frame')

await rm(out, { recursive: true, force: true })
await cp(path.join(here, 'app'), app, { recursive: true })
await cp(path.join(here, 'service'), service, { recursive: true })
await mkdir(frame)

const source = name => path.join(here, 'src', `${name}.ts`)
const web = { bundle: true, format: 'iife', target: 'chrome87', charset: 'utf8' }
await Promise.all([
  build({ ...web, entryPoints: [source('app')], outfile: path.join(app, 'app.js') }),
  build({ ...web, entryPoints: [source('worker')], outfile: path.join(app, 'worker.js') }),
  build({ ...web, entryPoints: [source('worker')], outfile: path.join(frame, 'worker.js') }),
  build({ ...web, entryPoints: [source('frame')], outfile: path.join(frame, 'frame.js') }),
  build({
    entryPoints: [source('service')],
    outfile: path.join(service, 'service.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node12',
    external: ['webos-service'],
  }),
  cp(path.join(here, 'app/data.json'), path.join(frame, 'data.json')),
  writeFile(path.join(frame, 'frame.html'), '<!doctype html><script src="frame.js"></script>\n'),
])
