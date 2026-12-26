import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/** Schreibt sw.js mit der Liste aller gebauten Dateien */
function serviceWorker(): Plugin {
  let out = 'dist'
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(c) { out = c.build.outDir },
    closeBundle() {
      const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]))
      const files = walk(out).filter((f) => !f.endsWith('sw.js') && !f.endsWith('.map')).sort()
      const h = createHash('sha256')
      for (const f of files) h.update(relative(out, f)).update(readFileSync(f))
      const list = ['./', ...files.map((f) => './' + relative(out, f).replaceAll('\\', '/')).filter((f) => f !== './index.html')]
      writeFileSync(join(out, 'sw.js'), readFileSync('src/sw.js', 'utf8').replace("'klavierstunde-__VERSION__'", `'klavierstunde-${h.digest('hex').slice(0, 12)}'`).replace('= __FILES__', `= ${JSON.stringify(list)}`))
    },
  }
}

/** Kürzel des letzten Commits, damit sich auch zwei Stände mit gleicher Nummer unterscheiden lassen */
const build = () => { try { return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() } catch { return '' } }

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build()) },
  plugins: [serviceWorker()],
  build: { target: 'es2022', chunkSizeWarningLimit: 1500 },
})
