import type { EngineInterface } from 'claude-code'

import { linesOf } from './git'
import { parseWorktreeList, streamWorktreesOf } from './lib/worktree-list'
import type { StreamWorktree } from './lib/worktree-list'

export const STREAM_LIMIT = 20

export type Streams = { checked: StreamWorktree[]; skipped: number }

const NO_STREAMS: Streams = { checked: [], skipped: 0 }

async function listStreams($: EngineInterface): Promise<Streams> {
  const [top] = (await linesOf($, ['rev-parse', '--show-toplevel'])) ?? []
  const [branch] = (await linesOf($, ['rev-parse', '--abbrev-ref', 'HEAD'])) ?? []
  const listed = await linesOf($, ['worktree', 'list', '--porcelain'])
  if (top === undefined || branch === undefined || branch === 'HEAD' || listed === undefined) {
    return NO_STREAMS
  }
  const all = streamWorktreesOf(parseWorktreeList(listed), top, branch)
  return { checked: all.slice(0, STREAM_LIMIT), skipped: Math.max(0, all.length - STREAM_LIMIT) }
}

async function isFinished($: EngineInterface, worktree: StreamWorktree): Promise<boolean> {
  const isMerged = (await linesOf($, ['merge-base', '--is-ancestor', worktree.branch, 'HEAD'])) !== undefined
  const status = isMerged ? await linesOf($, ['-C', worktree.path, 'status', '--porcelain']) : undefined
  return status !== undefined && status.length === 0
}

export async function readStreams($: EngineInterface): Promise<Streams> {
  try {
    return await listStreams($)
  } catch (error: unknown) {
    $.ui.log(`tech-lead: worktrees not read: ${String(error)}`, { to: 'debug' })
    return NO_STREAMS
  }
}

const fulfilled = <T>(results: readonly PromiseSettledResult<T>[]): T[] =>
  results.flatMap(result => (result.status === 'fulfilled' ? [result.value] : []))

export async function finishedStreams($: EngineInterface, streams: Streams): Promise<StreamWorktree[]> {
  const unlocked = streams.checked.filter(entry => !entry.isLocked)
  const judged = unlocked.map(async worktree => ({ worktree, isDone: await isFinished($, worktree) }))
  const verdicts = fulfilled(await Promise.allSettled(judged))
  return verdicts.filter(verdict => verdict.isDone).map(verdict => verdict.worktree)
}

async function filesOf($: EngineInterface, worktree: StreamWorktree): Promise<string[]> {
  const lists = await Promise.all([
    linesOf($, ['diff', '--name-only', `HEAD...${worktree.branch}`]),
    linesOf($, ['-C', worktree.path, 'diff', '--name-only', 'HEAD']),
    linesOf($, ['-C', worktree.path, 'ls-files', '--others', '--exclude-standard', '--full-name']),
  ])
  return lists.flatMap(list => list ?? [])
}

export async function streamChanges($: EngineInterface, streams: Streams): Promise<string[]> {
  return fulfilled(await Promise.allSettled(streams.checked.map(worktree => filesOf($, worktree)))).flat()
}
