import type { CommandRunResult, EngineInterface, On } from 'claude-code'

import {
  COMPACTION_ROW,
  LEAD_USAGE,
  PERSONA_SECTION_ID,
  PERSONA_TEXT,
  ACTIVATION_TRAILER,
  TEAM_OFF_ROW,
  TEAM_OFF_TEXT,
  TEAM_ON_TEXT,
  statusText,
  withTrailer,
  worktreeNotes,
} from './lib/copy'
import { parseLeadArgs } from './lib/inputs'
import { isTypedOrigin, matchesTrigger } from './lib/phrases'
import { TEAM_OFF, changeTeam, forgetAgents, forgetReminders, readTeam, refreshAgentsQuietly } from './state'

const LEAD_COMMAND = 'lead'
const LEAD_DESCRIPTION = 'Team mode: /lead on, /lead off or /lead status'
const LEAD_FAILED_TEXT = 'tech-lead: /lead failed; team mode is unchanged.'

export async function registerLeadCommand($: EngineInterface): Promise<void> {
  await $.command.register({ name: LEAD_COMMAND, description: LEAD_DESCRIPTION })
}

async function turnTeamOn($: EngineInterface): Promise<void> {
  await changeTeam($, team => ({ ...team, isOn: true }))
  await refreshAgentsQuietly($)
}

async function runLead($: EngineInterface, args: string, root: string | undefined): Promise<CommandRunResult> {
  switch (parseLeadArgs(args)) {
    case 'on':
      await turnTeamOn($)
      return { text: TEAM_ON_TEXT, context: [ACTIVATION_TRAILER, ...worktreeNotes(root)] }
    case 'off':
      await changeTeam($, () => TEAM_OFF)
      await forgetReminders($)
      return { text: TEAM_OFF_TEXT, context: [TEAM_OFF_ROW] }
    case 'status':
      return { text: statusText(await readTeam($)) }
    case 'unknown':
      return { text: LEAD_USAGE }
  }
}

export const registerActivation = (on: On, phrases: readonly string[], root: string | undefined): void => {
  on('prompt.submit', async ($, e, next) => {
    const isTyped = e.command === undefined && e.isMeta === undefined && isTypedOrigin(e.origin.kind)
    if (!isTyped || !matchesTrigger(e.text, phrases) || (await readTeam($)).isOn) {
      return next(e)
    }
    await turnTeamOn($)
    return next({ ...e, text: withTrailer(e.text, root) })
  }).catch(($, e, next) => next(e))

  on('command.run', { command: LEAD_COMMAND }, ($, e) => runLead($, e.args, root)).catch(() => ({
    text: LEAD_FAILED_TEXT,
  }))

  on('prompt.compose', async ($, e, next) => {
    const composed = await next(e)
    const team = await readTeam($)
    if (!team.isOn || e.traits.includes('teammate')) {
      return composed
    }
    const persona = { id: PERSONA_SECTION_ID, text: PERSONA_TEXT, scope: 'session' } as const
    return { sections: [...composed.sections, persona] }
  })

  on('session.compact', async ($, e, next) => {
    const compacted = await next(e)
    const isMainInstall = e.agentId === undefined && e.trigger !== 'precompute'
    if (!isMainInstall || compacted.messages === undefined || !(await readTeam($)).isOn) {
      return compacted
    }
    const text = [COMPACTION_ROW, ...worktreeNotes(root)].join('\n')
    await $.session.append({ message: { type: 'user', content: [{ type: 'text', text }] } })
    return compacted
  }).catch(($, e, next) => next(e))

  on('session.end', { reason: 'clear' }, async ($, e, next) => {
    await changeTeam($, () => TEAM_OFF)
    await forgetAgents($)
    await forgetReminders($)
    return next(e)
  }).catch(($, e, next) => next(e))
}
