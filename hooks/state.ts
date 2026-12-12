import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { RosterAgent, TeamState } from '../types'
import { sequential } from './lib/queue'
import { mergeRoster } from './lib/roster'

export const TEAM_OFF: TeamState = { isOn: false, phase: null, size: null }
const NO_AGENTS: RosterAgent[] = []
const NO_FILES: string[] = []

const teamAtom = atom({ plugin: 'tech-lead', key: 'team' } as const, TEAM_OFF, {
  shape: 'team-1',
})

const agentsAtom = atom({ plugin: 'tech-lead', key: 'agents' } as const, NO_AGENTS, {
  shape: 'agents-1',
})

const remindedAtom = atom({ plugin: 'tech-lead', key: 'reminded' } as const, NO_FILES, {
  shape: 'reminded-1',
})

const uiRemindedAtom = atom({ plugin: 'tech-lead', key: 'uiReminded' } as const, NO_FILES, {
  shape: 'ui-reminded-1',
})

export type ReminderKind = 'redteam' | 'designer'

const inTurn = sequential()

export function readTeam($: EngineInterface): Promise<TeamState> {
  return read($, teamAtom)
}

export function readAgents($: EngineInterface): Promise<RosterAgent[]> {
  return read($, agentsAtom)
}

export async function changeTeam(
  $: EngineInterface,
  change: (team: TeamState) => TeamState,
): Promise<void> {
  await update($, teamAtom, change)
}

const rosterAgentOf = (agent: RosterAgent): RosterAgent => ({
  id: agent.id,
  type: agent.type,
  status: agent.status,
  description: agent.description,
  ...(agent.name === undefined ? {} : { name: agent.name }),
})

export function refreshAgents($: EngineInterface): Promise<RosterAgent[]> {
  return inTurn(async () => {
    const listed = await $.agent.list()
    return update($, agentsAtom, known => mergeRoster(known, listed.map(rosterAgentOf)))
  })
}

export async function forgetAgents($: EngineInterface): Promise<void> {
  await inTurn(() => update($, agentsAtom, () => NO_AGENTS))
}

export async function notYetReminded(
  $: EngineInterface,
  kind: ReminderKind,
  files: readonly string[],
): Promise<string[]> {
  let fresh: string[] = []
  const remember = (known: string[]): string[] => {
    fresh = files.filter(file => !known.includes(file))
    return fresh.length > 0 ? [...known, ...fresh] : known
  }
  if (kind === 'redteam') {
    await update($, remindedAtom, remember)
  } else {
    await update($, uiRemindedAtom, remember)
  }
  return fresh
}

export async function forgetReminders($: EngineInterface): Promise<void> {
  await update($, remindedAtom, () => NO_FILES)
  await update($, uiRemindedAtom, () => NO_FILES)
}

export async function refreshAgentsQuietly($: EngineInterface): Promise<void> {
  const team = await readTeam($)
  if (!team.isOn) {
    return
  }
  await refreshAgents($).catch((error: unknown) => {
    $.ui.log(`tech-lead: agent list not read: ${String(error)}`, { to: 'debug' })
  })
}
