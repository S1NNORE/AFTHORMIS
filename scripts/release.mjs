#!/usr/bin/env node
// Выпуск версии одной командой:
//   npm run release -- patch "Новый режим X" "Исправил Y"
//   npm run release -- minor "..."          (1.2.3 → 1.3.0)
//   npm run release -- 2.0.0 "..."          (точная версия)
// Поднимает версию везде, дописывает «Что нового», коммитит и пушит в main.
// Тег vX.Y.Z GitHub поставит сам при сборке.
// GitHub Actions соберёт установщики, а приложения покажут кнопку «Обновить».
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { execSync } from 'node:child_process'

const [bump = 'patch', ...notes] = process.argv.slice(2)
const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const [a, b, c] = pkg.version.split('.').map(Number)
const next = /^\d+\.\d+\.\d+$/.test(bump) ? bump : bump === 'major' ? `${a + 1}.0.0` : bump === 'minor' ? `${a}.${b + 1}.0` : `${a}.${b}.${c + 1}`
const lines = notes.length ? notes : ['Исправления и улучшения']
const date = new Date().toISOString().slice(0, 10)
const sh = cmd => execSync(cmd, { stdio: 'inherit' })

pkg.version = next
writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n')

const conf = JSON.parse(readFileSync('src-tauri/tauri.conf.json', 'utf8'))
conf.version = next
writeFileSync('src-tauri/tauri.conf.json', JSON.stringify(conf, null, 2) + '\n')

const cargo = readFileSync('src-tauri/Cargo.toml', 'utf8').replace(/^version = ".*"$/m, `version = "${next}"`)
writeFileSync('src-tauri/Cargo.toml', cargo)

const cl = readFileSync('src/changelog.ts', 'utf8').replace(
  'export const CHANGELOG: Release[] = [',
  `export const CHANGELOG: Release[] = [\n  {\n    version: '${next}',\n    date: '${date}',\n    notes: [\n${lines.map(l => `      ${JSON.stringify(l)},`).join('\n')}\n    ],\n  },`,
)
writeFileSync('src/changelog.ts', cl)

const md = existsSync('CHANGELOG.md') ? readFileSync('CHANGELOG.md', 'utf8') : '# История версий\n'
writeFileSync('CHANGELOG.md', md.replace(/^# История версий\n/, `# История версий\n\n## ${next} — ${date}\n${lines.map(l => `- ${l}`).join('\n')}\n`))

sh('git add -A')
sh(`git commit -m "Release v${next}"`)
try { sh('git push origin main'); console.log(`\n✓ v${next} отправлена. Сборка: https://github.com/S1NNORE/AFTHORMIS/actions`) }
catch { console.log(`\nВерсия v${next} готова локально. Отправь: git push origin main`) }
