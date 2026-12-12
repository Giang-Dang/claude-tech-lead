import type { LeadPhase, LeadSize } from '../../types'

export type LeadAction = 'on' | 'off' | 'status' | 'unknown'

const LEAD_ACTIONS: readonly LeadAction[] = ['on', 'off', 'status']

export const PHASES: readonly LeadPhase[] = ['intake', 'evaluate', 'gate', 'deliver', 'verify', 'report']
export const SIZES: readonly LeadSize[] = ['S', 'M', 'L']

const isLeadAction = (value: string): value is LeadAction =>
  (LEAD_ACTIONS as readonly string[]).includes(value)

export const parseLeadArgs = (args: string): LeadAction => {
  const word = args.trim().toLowerCase()
  if (word === '') {
    return 'status'
  }
  return isLeadAction(word) ? word : 'unknown'
}

const isPhase = (value: unknown): value is LeadPhase =>
  typeof value === 'string' && (PHASES as readonly string[]).includes(value)

const isSize = (value: unknown): value is LeadSize =>
  typeof value === 'string' && (SIZES as readonly string[]).includes(value)

export type PhaseInput =
  | { isValid: true; phase: LeadPhase; size: LeadSize }
  | { isValid: false; problem: string }

export const parsePhaseInput = (input: Readonly<Record<string, unknown>>): PhaseInput => {
  const { phase, size } = input
  if (!isPhase(phase)) {
    return { isValid: false, problem: `phase must be one of ${PHASES.join(', ')}.` }
  }
  if (!isSize(size)) {
    return { isValid: false, problem: `size must be one of ${SIZES.join(', ')}.` }
  }
  return { isValid: true, phase, size }
}

const TRAILING_SEPARATORS = /[\\/]+$/

export const parseWorktreeRoot = (raw: unknown): string | undefined => {
  if (typeof raw !== 'string') {
    return undefined
  }
  const root = raw.trim().replace(TRAILING_SEPARATORS, '')
  return root === '' ? undefined : root
}
