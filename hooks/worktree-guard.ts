import type { On } from 'claude-code'

import { worktreeDenyReason } from './lib/copy'
import { isUnderRoot } from './lib/paths'
import { worktreeAddPaths } from './lib/worktree-command'
import { readTeam } from './state'

export const registerWorktreeGuard = (on: On, root: string | undefined): void => {
  if (root === undefined) {
    return
  }
  on('tool.call', { tool: ['Bash', 'PowerShell'] }, async ($, e, next) => {
    if (e.tool !== 'Bash' && e.tool !== 'PowerShell') {
      return next(e)
    }
    const outside = worktreeAddPaths(e.command, e.tool).find(path => isUnderRoot(path, root) === false)
    if (outside === undefined || !(await readTeam($)).isOn) {
      return next(e)
    }
    return { deny: worktreeDenyReason(outside, root) }
  }).catch(($, e, next) => next(e))
}
