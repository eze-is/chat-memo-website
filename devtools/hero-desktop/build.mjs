import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'

// 只在本地构建时复用正式 Renderer；输出为可独立部署的静态网页。
const root = dirname(fileURLToPath(import.meta.url))
function findDesktop(start) {
  let dir = start
  for (let i = 0; i < 6; i++) {
    const candidate = resolve(dir, 'desktop')
    if (existsSync(resolve(candidate, 'package.json'))) return candidate
    dir = dirname(dir)
  }
  return resolve(start, '../../../desktop')
}
const desktop = findDesktop(root)
const outDir = resolve(root, '../../resource/hero-desktop')
const require = createRequire(resolve(desktop, 'package.json'))
if (process.argv.includes('--sync-app')) {
  execFileSync(process.execPath, [resolve(root, '../download-effects/build.mjs')], { stdio: 'inherit' })
  execFileSync(process.execPath, [resolve(root, '../export-pro-plan-presentation.mjs')], { stdio: 'inherit' })
}
execFileSync('uv', ['run', '--with', 'fonttools', '--with', 'brotli', 'python', resolve(root, 'subset-font.py')], { stdio: 'inherit' })
const { build } = await import(require.resolve('vite'))
const react = (await import(require.resolve('@vitejs/plugin-react'))).default
await build({
  configFile: false, root, base: '/resource/hero-desktop/', publicDir: false,
  plugins: [react(), {
    name: 'hero-font-licenses',
    generateBundle(_, bundle) {
      this.emitFile({ type: 'asset', fileName: 'poster.png', source: readFileSync(resolve(root, 'poster.png')) })
      if (existsSync(resolve(root, 'poster.webp'))) {
        this.emitFile({ type: 'asset', fileName: 'poster.webp', source: readFileSync(resolve(root, 'poster.webp')) })
      }
      for (const file of ['MiSans-LICENSE.pdf', 'Geist-LICENSE.txt']) this.emitFile({ type: 'asset', fileName: `licenses/${file}`, source: readFileSync(resolve(desktop, 'src/renderer/public/licenses', file)) })
      // 官网为纯浅色界面；独立 <img src="*.svg"> 在暗色系统下会按 OS 触发内置 dark media query，构建边界统一剥离以保真浅色图标。
      for (const asset of Object.values(bundle)) {
        if (asset.type === 'asset' && asset.fileName.endsWith('.svg')) {
          const text = typeof asset.source === 'string' ? asset.source : Buffer.from(asset.source).toString('utf8')
          const cleaned = text.replace(/<style>\s*@media\s*\(prefers-color-scheme:\s*dark\)\s*\{[\s\S]*?\}\s*<\/style>/gi, '')
          if (cleaned !== text) asset.source = cleaned
        }
      }
    },
  }],
  resolve: {
    alias: [
      { find: /^.*\/MiSansVF\.woff2$/, replacement: resolve(root, '.generated/MiSans-hero.woff2') },
      { find: '@desktop', replacement: resolve(desktop, 'src/renderer/src') },
      { find: 'react', replacement: dirname(require.resolve('react/package.json')) },
      { find: 'react-dom', replacement: dirname(require.resolve('react-dom/package.json')) },
    ], dedupe: ['react', 'react-dom'],
  },
  build: { outDir, emptyOutDir: true, sourcemap: false, assetsInlineLimit: 0 },
})

execFileSync('uv', ['run', '--with', 'pillow', 'python', resolve(root, 'optimize-images.py'), outDir], { stdio: 'inherit' })
