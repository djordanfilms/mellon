// Builds the TV app into dist/mellon/{app,service}.
// `--skip-upstream` reuses the last OpenTubeX build.
import { execFileSync } from 'node:child_process'
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { build } from 'esbuild'

const root = path.join(import.meta.dirname, '..')
const from = (...parts) => path.join(root, ...parts)
const out = from('dist/mellon')
const web = path.join(out, 'service/web')

if (!process.argv.includes('--skip-upstream')) {
  await rm(from('upstream/dist/web'), { recursive: true, force: true })
  execFileSync(process.execPath, [
    '_scripts/rspack/production.mjs', 'build', '--mode=production', '--config', from('app/rspack.config.cjs'),
  ], { cwd: from('upstream'), stdio: 'inherit' })
}

await rm(out, { recursive: true, force: true })
await mkdir(path.join(out, 'app'), { recursive: true })
for (const file of ['appinfo.json', 'index.html', 'icon.png', 'largeIcon.png']) {
  await cp(from('app', file), path.join(out, 'app', file))
}
for (const file of ['package.json', 'services.json']) {
  await cp(from('service', file), path.join(out, 'service', file))
}
await cp(from('upstream/dist/web'), web, { recursive: true })
await cp(from('app/frame.html'), path.join(web, 'mellon.html'))
await cp(from('app/shell.css'), path.join(web, 'mellon-shell.css'))

const page = { bundle: true, format: 'iife', target: 'chrome132', charset: 'utf8' }
await Promise.all([
  build({ ...page, entryPoints: [from('app/src/launcher.ts')], outfile: path.join(out, 'app/launcher.js') }),
  build({ ...page, entryPoints: [from('app/src/frame.ts')], outfile: path.join(web, 'mellon-frame.js') }),
  build({ ...page, entryPoints: [from('app/src/shell.ts')], outfile: path.join(web, 'mellon-shell.js') }),
  build({
    entryPoints: [from('service/src/service.ts')],
    outfile: path.join(out, 'service/service.js'),
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    external: ['webos-service'],
  }),
])

// The shell must run before OpenTubeX. Its service worker only keeps files for
// offline use, which are on the TV anyway, and could show an old version.
const html = await readFile(path.join(web, 'index.html'), 'utf8')
const changed = html
  .replace(/<script src="register-service-worker\.js"[^>]*><\/script>/, '')
  .replace('<title>', '<script src="mellon-shell.js"></script><link rel="stylesheet" href="mellon-shell.css"><title>')
if (changed.includes('register-service-worker') || !changed.includes('mellon-shell.js')) {
  throw new Error('OpenTubeX\'s start page has changed, so tools/build-app.mjs needs an update')
}
await writeFile(path.join(web, 'index.html'), changed)

// The licenses ask for their text and, for mellon and OpenTubeX, for the source code to come with the app.
const upstreamCommit = execFileSync('git', ['rev-parse', 'HEAD:upstream'], { cwd: root, encoding: 'utf8' }).trim()
const packages = Object.values(JSON.parse(execFileSync('npx', [
  '--yes', 'pnpm@12.15.0', 'licenses', 'list', '--prod', '--json',
], { cwd: from('upstream'), encoding: 'utf8', maxBuffer: 2 ** 26 }))).flat()
const notices = []
for (const { name, versions, license, homepage, paths } of packages.sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
  const texts = []
  for (const file of (await readdir(paths[0])).sort()) {
    if (/^(licen[cs]e|copying|notice)/i.test(file)) texts.push((await readFile(path.join(paths[0], file), 'utf8')).trim())
  }
  notices.push([`${name} ${versions.join(', ')} (${license})`, homepage, ...texts].filter(Boolean).join('\n\n'))
}
await cp(from('LICENSE'), path.join(out, 'app/LICENSE.txt'))
await writeFile(path.join(out, 'app/NOTICES.txt'), [
  `mellon, AGPL-3.0-or-later, see LICENSE.txt
Source code: https://github.com/djordanfilms/mellon

It contains OpenTubeX, AGPL-3.0-or-later, which is based on FreeTube.
Source code: https://github.com/OpenTubeX/OpenTubeX/tree/${upstreamCommit}

OpenTubeX uses the packages below. The licenses of its fonts are in the service's folder web/fonts/licenses.`,
  ...notices,
].join(`\n\n${'-'.repeat(80)}\n\n`) + '\n')
