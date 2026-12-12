import type { EngineInterface, On, ToolCallInput, ToolCallResult } from 'claude-code'

import type { LeadPhase, LeadSize } from '../types'
import { changedFiles } from './changes'
import {
  PHASE_NEEDS_TEAM_MODE,
  UI_STATES_LINE,
  designerReminder,
  finishedStreamsNote,
  phaseSetText,
  redteamReminder,
  streamsSkippedNote,
} from './lib/copy'
import { PHASES, SIZES, parsePhaseInput } from './lib/inputs'
import { groupRoster } from './lib/roster'
import { sensitiveFiles, uiFiles } from './lib/sensitive'
import { changeTeam, notYetReminded, readTeam, refreshAgents } from './state'
import type { ReminderKind } from './state'
import { finishedStreams, readStreams } from './worktrees'
import type { Streams } from './worktrees'

const ROSTER_DESCRIPTION =
  "Lists this session's subagents (name, type, status, description), grouped by tech-lead role (architect, dev, designer, qa, reviewer, researcher, redteam, other). Call it after a compaction to find agents to reuse: continue one with SendMessage to its agent id."

const PHASE_DESCRIPTION =
  'Records the Tech Lead phase and task size for team mode and redraws the band. Call it at every phase change. Size S means the lead works alone; M and L go through the team.'

const PHASE_SCHEMA = {
  type: 'object',
  properties: {
    phase: { type: 'string', enum: PHASES },
    size: { type: 'string', enum: SIZES },
  },
  required: ['phase', 'size'],
  additionalProperties: false,
}

const TOOL_FAILED_TEXT = 'tech-lead: the tool failed; try again or ask the user to check the mod.'

const EMPTY_SCHEMA = { type: 'object', properties: {}, additionalProperties: false }

export async function registerTools($: EngineInterface): Promise<void> {
  await $.tool.register({
    name: 'roster',
    description: ROSTER_DESCRIPTION,
    inputSchema: EMPTY_SCHEMA,
    isDeferred: false,
    isReadOnly: true,
    isConcurrencySafe: true,
  })
  await $.tool.register({
    name: 'phase',
    description: PHASE_DESCRIPTION,
    inputSchema: PHASE_SCHEMA,
    isDeferred: false,
  })
}

async function runRoster($: EngineInterface): Promise<ToolCallResult> {
  const text = JSON.stringify(groupRoster(await refreshAgents($)), null, 2)
  return { result: text, content: [{ type: 'text', text }] }
}

const TEAM_SIZES: readonly LeadSize[] = ['M', 'L']

export type PathWords = {
  sensitive: readonly string[]
  ignored: readonly string[]
  uiExtensions: readonly string[]
}

async function remindOnce(
  $: EngineInterface,
  kind: ReminderKind,
  files: readonly string[],
  reminder: (fresh: readonly string[]) => string,
): Promise<string[]> {
  const fresh = await notYetReminded($, kind, files)
  return fresh.length > 0 ? [reminder(fresh)] : []
}

async function verifyNotes($: EngineInterface, words: PathWords, streams: Streams): Promise<string[]> {
  const changed = await changedFiles($, streams)
  const sensitive = sensitiveFiles(changed, words.sensitive, words.ignored)
  const ui = uiFiles(changed, words.uiExtensions, words.ignored)
  return [
    ...(await remindOnce($, 'redteam', sensitive, redteamReminder)),
    ...(await remindOnce($, 'designer', ui, designerReminder)),
  ]
}

async function reportNotes($: EngineInterface, words: PathWords, streams: Streams): Promise<string[]> {
  const [finished, changed] = await Promise.all([finishedStreams($, streams), changedFiles($, streams)])
  const hasUi = uiFiles(changed, words.uiExtensions, words.ignored).length > 0
  return [...(finished.length > 0 ? [finishedStreamsNote(finished)] : []), ...(hasUi ? [UI_STATES_LINE] : [])]
}

const NOTED_PHASES: readonly LeadPhase[] = ['verify', 'report']

async function phaseNotes($: EngineInterface, phase: LeadPhase, size: LeadSize, words: PathWords): Promise<string[]> {
  if (!TEAM_SIZES.includes(size) || !NOTED_PHASES.includes(phase)) {
    return []
  }
  const streams = await readStreams($)
  const notes = phase === 'verify' ? await verifyNotes($, words, streams) : await reportNotes($, words, streams)
  return streams.skipped > 0 ? [...notes, streamsSkippedNote(streams.skipped)] : notes
}

async function runPhase($: EngineInterface, e: ToolCallInput, words: PathWords): Promise<ToolCallResult> {
  if (!(await readTeam($)).isOn) {
    return { deny: PHASE_NEEDS_TEAM_MODE }
  }
  const input = parsePhaseInput(e)
  if (!input.isValid) {
    return { deny: input.problem }
  }
  await changeTeam($, team => ({ ...team, phase: input.phase, size: input.size }))
  const notes = await phaseNotes($, input.phase, input.size, words)
  const text = [phaseSetText(input.phase, input.size), ...notes].join('\n\n')
  return { result: text, content: [{ type: 'text', text }] }
}

export const registerToolHooks = (on: On, words: PathWords): void => {
  on('tool.run', { tool: 'mcp__tech-lead__roster' }, $ => runRoster($)).catch(() => ({
    deny: TOOL_FAILED_TEXT,
  }))
  on('tool.run', { tool: 'mcp__tech-lead__phase' }, ($, e) => runPhase($, e, words)).catch(() => ({
    deny: TOOL_FAILED_TEXT,
  }))
}
