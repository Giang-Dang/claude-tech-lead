import type { RosterAgent } from '../../types'

export const ROLES = ['architect', 'dev', 'designer', 'qa', 'reviewer', 'researcher', 'redteam'] as const

export type Role = (typeof ROLES)[number] | 'other'

const ROLE_ORDER: readonly Role[] = [...ROLES, 'other']
const PLUGIN_PREFIX = 'tech-lead:'

export type RosterEntry = {
  id: string
  name: string | null
  type: string
  status: string
  description: string
}

export type RosterGroups = Partial<Record<Role, RosterEntry[]>>

const isTeamRole = (value: string): value is (typeof ROLES)[number] =>
  (ROLES as readonly string[]).includes(value)

export const roleOf = (type: string): Role => {
  if (!type.startsWith(PLUGIN_PREFIX)) {
    return 'other'
  }
  const role = type.slice(PLUGIN_PREFIX.length)
  return isTeamRole(role) ? role : 'other'
}

const entryOf = (agent: RosterAgent): RosterEntry => ({
  id: agent.id,
  name: agent.name ?? null,
  type: agent.type,
  status: agent.status,
  description: agent.description,
})

export const groupRoster = (agents: readonly RosterAgent[]): RosterGroups => {
  const groups: RosterGroups = {}
  for (const role of ROLE_ORDER) {
    const members = agents.filter(agent => roleOf(agent.type) === role).map(entryOf)
    if (members.length > 0) {
      groups[role] = members
    }
  }
  return groups
}

const ENDED_STATUSES: readonly RosterAgent['status'][] = ['completed', 'failed', 'killed']

const endedAgent = (agent: RosterAgent): RosterAgent =>
  ENDED_STATUSES.includes(agent.status) ? agent : { ...agent, status: 'completed' }

export const mergeRoster = (
  known: readonly RosterAgent[],
  listed: readonly RosterAgent[],
): RosterAgent[] => {
  const listedById = new Map(listed.map(agent => [agent.id, agent]))
  const knownIds = new Set(known.map(agent => agent.id))
  const kept = known.map(agent => listedById.get(agent.id) ?? endedAgent(agent))
  const added = listed.filter(agent => !knownIds.has(agent.id))
  return [...kept, ...added]
}
