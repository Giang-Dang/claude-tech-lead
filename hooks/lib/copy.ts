import type { LeadPhase, LeadSize, TeamState } from '../../types'

export const SKILL_NAME = 'tech-lead:playbook'
export const ROSTER_TOOL = 'mcp__tech-lead__roster'
export const PHASE_TOOL = 'mcp__tech-lead__phase'
export const PERSONA_SECTION_ID = 'tech-lead:persona'

export const ACTIVATION_TRAILER = `[tech-lead] Team mode is on. Before acting, load the ${SKILL_NAME} skill (the Tech Lead playbook) with the Skill tool and follow it.`

export const TEAM_OFF_ROW = `[tech-lead] Team mode is off. Stop following the ${SKILL_NAME} playbook and work as a normal session again.`

export const COMPACTION_ROW = `[tech-lead] Team mode is still on after this compaction. Load the ${SKILL_NAME} skill again with the Skill tool before continuing, and call ${ROSTER_TOOL} to find agents to reuse by agent id.`

export const PERSONA_TEXT = [
  '# Team mode (tech-lead)',
  'This section applies to the main session only. If you are a subagent or a teammate, ignore it.',
  `In the main session you are the Tech Lead and PM: you size the work, evaluate requirements with a team of role subagents, consult the advisor, gate on the user, delegate delivery and report. Follow the ${SKILL_NAME} skill; load it with the Skill tool when its content is not in your context.`,
].join('\n')

export const PHASE_NEEDS_TEAM_MODE = `Team mode is off. Ask the user to turn it on with /lead on, or to start a prompt with a trigger phrase such as "you are the tech lead".`

export const LEAD_USAGE = 'Usage: /lead on|off|status'
export const TEAM_ON_TEXT = 'Team mode on.'
export const TEAM_OFF_TEXT = 'Team mode off.'

export const worktreeNotes = (root: string | undefined): string[] =>
  root === undefined
    ? []
    : [
        `[tech-lead] Worktree root: ${root}. Make each parallel stream's worktree at ${root}/<repo>/<stream> as the playbook's Deliver section says.`,
      ]

export const withTrailer = (text: string, root: string | undefined): string =>
  [text, '', ACTIVATION_TRAILER, ...worktreeNotes(root)].join('\n')

const shown = (value: string | null): string => value ?? '-'

export const statusText = (team: TeamState): string =>
  team.isOn
    ? `Team mode is on. Phase: ${shown(team.phase)}. Size: ${shown(team.size)}.`
    : 'Team mode is off.'

export const phaseSetText = (phase: LeadPhase, size: LeadSize): string =>
  `Phase set to ${phase}, size ${size}.`

const LISTED_FILES_LIMIT = 10

const listedFiles = (files: readonly string[]): string => {
  const shownFiles = files.slice(0, LISTED_FILES_LIMIT).join(', ')
  const hidden = files.length - LISTED_FILES_LIMIT
  return hidden > 0 ? `${shownFiles} and ${hidden} more` : shownFiles
}

export const redteamReminder = (files: readonly string[]): string =>
  `Changed files on this branch touch security-sensitive paths: ${listedFiles(files)}. Run a tech-lead:redteam agent on this branch as the playbook's Verify section says, or state in your report why it is not needed.`

export const designerReminder = (files: readonly string[]): string =>
  `Changed files on this branch change rendered UI: ${listedFiles(files)}. If this work changed any of them, run a tech-lead:designer review of the built UI against the flow's state inventory, with one screenshot per state at each breakpoint, as the playbook's Verify section says; otherwise state in your report why it is not needed. The list covers the whole branch, so brief the designer with the files this work changed.`

export const UI_STATES_LINE = `This branch changes rendered UI. Carry the line "UI states reviewed: <list>; not reviewed: <list>" in your report, or "UI states reviewed: none, this work changed no UI" when it did not, and never call UI done from default-state screenshots alone.`

export const streamsSkippedNote = (count: number): string =>
  count === 1
    ? '1 more stream worktree was not checked (limit reached).'
    : `${count} more stream worktrees were not checked (limit reached).`

export const finishedStreamsNote = (worktrees: readonly { path: string; branch: string }[]): string =>
  `Stream worktrees that look finished (branch merged into this one, no uncommitted changes, not locked): ${worktrees
    .map(worktree => `${worktree.path} (${worktree.branch})`)
    .join(', ')}. Another session may still be using one, so confirm each is yours and done, then remove it as the playbook's Deliver section says: git worktree remove <path>, git branch -d <branch>, then git worktree prune. Name any you keep in your report.`

export const worktreeDenyReason = (path: string, root: string): string =>
  `tech-lead: ${path} is outside the worktree root ${root}. Make stream worktrees at ${root}/<repo>/<stream>, as the playbook's Deliver section says, and run the command again with that path.`

export const denyReason = (phase: LeadPhase, size: LeadSize): string =>
  `tech-lead: team mode is in phase ${phase} with size ${size}, so this code change belongs to a dev subagent: delegate it. If the task is genuinely small, re-declare size S with the phase tool (${PHASE_TOOL}); the user can also turn team mode off with /lead off.`
