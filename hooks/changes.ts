import type { EngineInterface } from 'claude-code'

import { linesOf } from './git'
import { streamChanges } from './worktrees'
import type { Streams } from './worktrees'

const BASE_REFS = ['origin/HEAD', 'origin/main', 'origin/master']

async function mergeBase($: EngineInterface): Promise<string | undefined> {
  for (const ref of BASE_REFS) {
    const found = await linesOf($, ['merge-base', ref, 'HEAD'])
    if (found?.[0] !== undefined) {
      return found[0]
    }
  }
  return undefined
}

async function trackedChanges($: EngineInterface): Promise<string[]> {
  const base = await mergeBase($)
  if (base !== undefined) {
    return (await linesOf($, ['diff', '--name-only', base])) ?? []
  }
  $.ui.log('tech-lead: no origin base branch found; listing uncommitted changes only', { to: 'debug' })
  return (await linesOf($, ['diff', '--name-only', 'HEAD'])) ?? []
}

export async function changedFiles($: EngineInterface, streams: Streams): Promise<string[]> {
  try {
    const tracked = await trackedChanges($)
    const untracked = (await linesOf($, ['ls-files', '--others', '--exclude-standard', '--full-name'])) ?? []
    return [...tracked, ...untracked, ...(await streamChanges($, streams))]
  } catch (error: unknown) {
    $.ui.log(`tech-lead: changed files not read: ${String(error)}`, { to: 'debug' })
    return []
  }
}
