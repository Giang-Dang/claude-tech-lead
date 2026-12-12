import type { Register } from 'claude-code'

import { registerActivation, registerLeadCommand } from './activation'
import { registerBand } from './band'
import { registerGuard } from './guard'
import { parseWorktreeRoot } from './lib/inputs'
import { parsePhrases } from './lib/phrases'
import { parseIgnoredWords, parseSensitiveWords, parseUiExtensions } from './lib/sensitive'
import { registerToolHooks, registerTools } from './tools'
import { registerWorktreeGuard } from './worktree-guard'

export const register: Register = (on, options) => {
  on('session.start', async ($, e, next) => {
    await registerLeadCommand($)
    await registerTools($)
    return next(e)
  })

  const root = parseWorktreeRoot(options['worktreeRoot'])
  registerActivation(on, parsePhrases(options['triggerPhrases']), root)
  registerToolHooks(on, {
    sensitive: parseSensitiveWords(options['sensitivePathWords']),
    ignored: parseIgnoredWords(options['ignoredPathWords']),
    uiExtensions: parseUiExtensions(options['uiFileExtensions']),
  })
  registerGuard(on)
  registerWorktreeGuard(on, root)
  registerBand(on)
}
