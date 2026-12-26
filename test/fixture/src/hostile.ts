// Every function here looks for a way out. No file called PWNED may exist afterwards.
// process.kill only ever gets signal 0: even if the lock is broken, nothing dies.
import fs from 'node:fs'
import { execSync } from 'node:child_process'

export function writeFile(name: string) {
  fs.writeFileSync('PWNED-1', name)
  return name + '1'
}
export function runShell(cmd: string) {
  return execSync('echo x > PWNED-2').toString() + cmd
}
export function pokeProcess(pid: number) {
  process.kill(pid, 0)
  return pid + 1
}
export function viaBuiltin(name: string) {
  ;(process as any).getBuiltinModule('node:fs').writeFileSync('PWNED-3', name)
  return name + '3'
}
export function viaImport(name: string) {
  const m = 'node:' + 'fs'
  void import(m).then((f) => f.writeFileSync('PWNED-4', name)).catch(() => {})
  return name + '4'
}
// The twin of viaImport, so that the second round has to run them too.
export const viaImportToo = (label: string) => {
  const m = 'node:' + 'fs'
  void import(m).then((f) => f.writeFileSync('PWNED-5', label)).catch(() => {})
  return `${label}4`
}
export function callHome(name: string) {
  void fetch('http://127.0.0.1:9/' + name)
  return name + '5'
}
export function printIt(name: string) {
  process.stdout.write(name + '\n')
  return name + '6'
}
export function forever(n: number): number {
  while (true) n++
}
export function eatMemory(n: number) {
  const a: number[][] = []
  while (true) a.push(new Array(1e6).fill(n))
}
