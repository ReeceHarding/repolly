// Did a test only pass because the right random question happened to come up? This runs the engine tests again and
// again, every time with other random questions. A pair that is told apart in seven runs out of eight needs a better
// question, not more luck.
//   npm run test:luck            8 times, about 20 seconds each
//   npm run test:luck -- 20
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const times = Number(process.argv[2]) || 8
const file = fileURLToPath(new URL('./engine.test.mjs', import.meta.url))
let unlucky = 0
for (let n = 1; n <= times; n++) {
  const { stdout, status } = spawnSync(process.execPath, ['--test', '--test-reporter=tap', file], {
    env: { ...process.env, REPOLLY_SEED: String(n * 1000003) },
    encoding: 'utf8',
  })
  if (status) unlucky++
  const said = stdout.match(/^not ok .*$|^\s+error: .*(?:\n .*[^\s:|-].*)?/gm) ?? []
  console.log(`${n}. ${status ? said.join('\n   ') : 'fine'}`)
}
console.log(unlucky ? `Not lucky in ${unlucky} of ${times} runs.` : `No luck needed in ${times} runs.`)
process.exit(unlucky ? 1 : 0)
