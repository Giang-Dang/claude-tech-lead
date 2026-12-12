import type { LeadPhase, LeadSize, TeamState } from '../../types'

const PROSE_EXTENSIONS: readonly string[] = ['.md', '.mdx']
const PROSE_FOLDERS: readonly string[] = ['docs', 'plans', '.claude']
const INSTRUCTION_FILES: readonly string[] = ['claude.md', 'agents.md']
const GUARDED_TOOLS: readonly string[] = ['Edit', 'Write', 'NotebookEdit']
const GUARDED_SIZES: readonly LeadSize[] = ['M', 'L']
const GUARDED_PHASES: readonly LeadPhase[] = ['deliver', 'verify']

const segmentsOf = (path: string): string[] =>
  path
    .replace(/\\/g, '/')
    .toLowerCase()
    .split('/')
    .filter(segment => segment !== '')

const WORKTREE_PARENT = ['.claude', 'worktrees'] as const
const WORKTREE_PREFIX_LENGTH = WORKTREE_PARENT.length + 1

const isWorktreeParentAt = (segments: readonly string[], index: number): boolean =>
  segments[index] === WORKTREE_PARENT[0] && segments[index + 1] === WORKTREE_PARENT[1]

const insideWorktree = (segments: readonly string[]): string[] => {
  const starts = segments.map((_, index) => index).filter(index => isWorktreeParentAt(segments, index))
  const lastStart = starts.at(-1)
  return lastStart === undefined ? [...segments] : segments.slice(lastStart + WORKTREE_PREFIX_LENGTH)
}

export const isCodeFile = (path: string): boolean => {
  const segments = insideWorktree(segmentsOf(path))
  const fileName = segments.at(-1) ?? ''
  const folders = segments.slice(0, -1)
  const isProse = PROSE_EXTENSIONS.some(extension => fileName.endsWith(extension))
  const isInProseFolder = folders.some(folder => PROSE_FOLDERS.includes(folder))
  const isInstructionFile = INSTRUCTION_FILES.includes(fileName)
  return !(isProse || isInProseFolder || isInstructionFile)
}

export type GuardedCall = {
  team: TeamState
  tool: string
  agentId?: string
  path?: string
}

export type Verdict = { isDenied: false } | { isDenied: true; phase: LeadPhase; size: LeadSize }

const ALLOWED: Verdict = { isDenied: false }

const isLeadEdit = (call: GuardedCall): boolean =>
  call.agentId === undefined && GUARDED_TOOLS.includes(call.tool)

export const judgeCall = (call: GuardedCall): Verdict => {
  const { isOn, phase, size } = call.team
  if (!isOn || phase === null || size === null || !isLeadEdit(call)) {
    return ALLOWED
  }
  const isDelivering = GUARDED_PHASES.includes(phase) && GUARDED_SIZES.includes(size)
  const isCode = call.path !== undefined && isCodeFile(call.path)
  return isDelivering && isCode ? { isDenied: true, phase, size } : ALLOWED
}

export const targetPath = (input: Readonly<Record<string, unknown>>): string | undefined => {
  const path = input['file_path'] ?? input['notebook_path']
  return typeof path === 'string' ? path : undefined
}
