import type { EngineInterface } from 'claude-code'

const GIT = ['git', '-c', 'core.quotePath=false']
const TIMEOUT_MS = 5000
const LINE_BREAK = /\r?\n/

export async function linesOf($: EngineInterface, args: readonly string[]): Promise<string[] | undefined> {
  const ran = await $.process.run([...GIT, ...args], { timeoutMs: TIMEOUT_MS })
  return ran.exitCode === 0 ? ran.stdout.split(LINE_BREAK).filter(line => line.trim() !== '') : undefined
}
