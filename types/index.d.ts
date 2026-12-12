export type LeadPhase = 'intake' | 'evaluate' | 'gate' | 'deliver' | 'verify' | 'report'

export type LeadSize = 'S' | 'M' | 'L'

export type TeamState = {
  isOn: boolean
  phase: LeadPhase | null
  size: LeadSize | null
}

export type RosterStatus =
  | 'pending'
  | 'running'
  | 'waiting'
  | 'idle'
  | 'completed'
  | 'failed'
  | 'killed'

export type RosterAgent = {
  id: string
  name?: string
  type: string
  status: RosterStatus
  description: string
}

declare module 'claude-code' {
  interface PluginState {
    'tech-lead': {
      team: Shaped<TeamState>
      agents: Shaped<RosterAgent[]>
      reminded: Shaped<string[]>
      uiReminded: Shaped<string[]>
    }
  }
}
