import { isSamePath } from './paths'

export type WorktreeEntry = {
  path: string
  branch: string | undefined
  isLocked: boolean
  isPrunable: boolean
}

const WORKTREE_LINE = 'worktree '
const BRANCH_LINE = 'branch refs/heads/'

const withLine = (entry: WorktreeEntry, line: string): WorktreeEntry => {
  if (line.startsWith(BRANCH_LINE)) {
    return { ...entry, branch: line.slice(BRANCH_LINE.length) }
  }
  if (line === 'locked' || line.startsWith('locked ')) {
    return { ...entry, isLocked: true }
  }
  if (line === 'prunable' || line.startsWith('prunable ')) {
    return { ...entry, isPrunable: true }
  }
  return entry
}

export const parseWorktreeList = (lines: readonly string[]): WorktreeEntry[] => {
  const entries: WorktreeEntry[] = []
  let current: WorktreeEntry | undefined
  for (const line of lines) {
    if (line.startsWith(WORKTREE_LINE)) {
      if (current !== undefined) {
        entries.push(current)
      }
      current = { path: line.slice(WORKTREE_LINE.length), branch: undefined, isLocked: false, isPrunable: false }
    } else if (current !== undefined) {
      current = withLine(current, line)
    }
  }
  return current === undefined ? entries : [...entries, current]
}

export type StreamWorktree = WorktreeEntry & { branch: string }

const isStreamOf =
  (currentPath: string, currentBranch: string) =>
  (entry: WorktreeEntry): entry is StreamWorktree =>
    entry.branch !== undefined &&
    entry.branch.startsWith(`${currentBranch}-`) &&
    !entry.isPrunable &&
    !isSamePath(entry.path, currentPath)

export const streamWorktreesOf = (
  entries: readonly WorktreeEntry[],
  currentPath: string,
  currentBranch: string,
): StreamWorktree[] => entries.slice(1).filter(isStreamOf(currentPath, currentBranch))
