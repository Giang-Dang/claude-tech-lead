import type { RosterAgent, TeamState } from '../../types'
import { roleOf } from './roster'

const SEPARATOR = ' \u00b7 '
const UNSET = '-'
const LABEL_END = ':'
const ROLE_AREA_LABEL = /^[A-Za-z]+-[^\s:]+$/
const LIVE_STATUSES: readonly string[] = ['pending', 'running', 'waiting', 'idle']

const descriptionLabel = (description: string): string | undefined => {
  const end = description.indexOf(LABEL_END)
  const prefix = end > 0 ? description.slice(0, end).trim() : ''
  return ROLE_AREA_LABEL.test(prefix) ? prefix : undefined
}

export const agentLabel = (agent: RosterAgent): string =>
  descriptionLabel(agent.description) ?? agent.name ?? roleOf(agent.type)

const liveRoleAgentEntries = (agents: readonly RosterAgent[]): string[] =>
  agents
    .filter(agent => roleOf(agent.type) !== 'other' && LIVE_STATUSES.includes(agent.status))
    .map(agent => `${agentLabel(agent)} (${agent.status})`)

export const bandText = (team: TeamState, agents: readonly RosterAgent[]): string =>
  ['LEAD', team.phase ?? UNSET, team.size ?? UNSET, ...liveRoleAgentEntries(agents)].join(SEPARATOR)
