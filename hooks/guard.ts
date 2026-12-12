import type { On } from 'claude-code'

import { denyReason } from './lib/copy'
import { judgeCall, targetPath } from './lib/enforce'
import { readTeam } from './state'

export const registerGuard = (on: On): void => {
  on('tool.call', { tool: ['Edit', 'Write', 'NotebookEdit'] }, async ($, e, next) => {
    if (e.agentId !== undefined) {
      return next(e)
    }
    const verdict = judgeCall({ team: await readTeam($), tool: e.tool, path: targetPath(e) })
    return verdict.isDenied ? { deny: denyReason(verdict.phase, verdict.size) } : next(e)
  }).catch(($, e, next) => next(e))
}
