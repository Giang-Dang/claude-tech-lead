import { describe, expect, test } from 'claude-code/testing'

import type { LeadPhase, LeadSize, TeamState } from '../types'
import { isCodeFile, judgeCall, targetPath } from '../hooks/lib/enforce'

const team = (phase: LeadPhase | null, size: LeadSize | null, isOn = true): TeamState => ({
  isOn,
  phase,
  size,
})

const CODE = 'F:\\repo\\app\\src\\auth.ts'

type Row = {
  name: string
  team: TeamState
  tool: string
  path: string
  agentId?: string
  isDenied: boolean
}

const ROWS: readonly Row[] = [
  { name: 'main Edit of code in deliver M', team: team('deliver', 'M'), tool: 'Edit', path: CODE, isDenied: true },
  { name: 'main Write of code in verify L', team: team('verify', 'L'), tool: 'Write', path: CODE, isDenied: true },
  {
    name: 'main NotebookEdit in deliver L',
    team: team('deliver', 'L'),
    tool: 'NotebookEdit',
    path: 'F:/repo/app/nb/model.ipynb',
    isDenied: true,
  },
  {
    name: 'subagent Edit of code in deliver M',
    team: team('deliver', 'M'),
    tool: 'Edit',
    path: CODE,
    agentId: 'a1',
    isDenied: false,
  },
  { name: 'size S in deliver', team: team('deliver', 'S'), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'phase intake', team: team('intake', 'M'), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'phase evaluate', team: team('evaluate', 'L'), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'phase gate', team: team('gate', 'M'), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'phase report', team: team('report', 'M'), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'phase not declared', team: team(null, 'M'), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'size not declared', team: team('deliver', null), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'team mode off', team: team('deliver', 'M', false), tool: 'Edit', path: CODE, isDenied: false },
  { name: 'a Bash call', team: team('deliver', 'M'), tool: 'Bash', path: CODE, isDenied: false },
  { name: 'a .md file', team: team('deliver', 'M'), tool: 'Edit', path: 'F:/repo/app/README.md', isDenied: false },
  { name: 'docs/x.ts', team: team('deliver', 'M'), tool: 'Write', path: 'docs/x.ts', isDenied: false },
  { name: 'CLAUDE.md', team: team('verify', 'M'), tool: 'Edit', path: 'F:/repo/app/CLAUDE.md', isDenied: false },
  {
    name: 'code inside a worktree',
    team: team('deliver', 'M'),
    tool: 'Edit',
    path: 'F:/r/.claude/worktrees/feat/src/a.ts',
    isDenied: true,
  },
  {
    name: 'code inside a worktree, backslashes and capitals',
    team: team('deliver', 'M'),
    tool: 'Write',
    path: 'F:\\r\\.Claude\\WORKTREES\\feat\\src\\a.ts',
    isDenied: true,
  },
  {
    name: 'docs inside a worktree',
    team: team('deliver', 'M'),
    tool: 'Edit',
    path: 'F:/r/.claude/worktrees/feat/docs/x.ts',
    isDenied: false,
  },
  {
    name: 'a README inside a worktree',
    team: team('deliver', 'M'),
    tool: 'Edit',
    path: 'F:/r/.claude/worktrees/feat/README.md',
    isDenied: false,
  },
  {
    name: 'settings under a project .claude folder',
    team: team('deliver', 'M'),
    tool: 'Edit',
    path: 'F:/r/.claude/settings.json',
    isDenied: false,
  },
  {
    name: 'memory under the user .claude folder',
    team: team('deliver', 'M'),
    tool: 'Write',
    path: 'C:/Users/u/.claude/projects/x/memory/m.md',
    isDenied: false,
  },
]

describe('judgeCall, the R4 decision table', () => {
  for (const row of ROWS) {
    test(`${row.name}: ${row.isDenied ? 'denied' : 'allowed'}`, () => {
      const verdict = judgeCall({
        team: row.team,
        tool: row.tool,
        path: row.path,
        ...(row.agentId === undefined ? {} : { agentId: row.agentId }),
      })
      expect(verdict.isDenied).toBe(row.isDenied)
    })
  }

  test('a denial names the phase and size it was judged in', () => {
    expect(judgeCall({ team: team('verify', 'L'), tool: 'Edit', path: CODE })).toEqual({
      isDenied: true,
      phase: 'verify',
      size: 'L',
    })
  })
})

describe('isCodeFile, R4.2', () => {
  const CASES: readonly (readonly [string, boolean])[] = [
    ['F:\\repo\\app\\src\\auth.ts', true],
    ['F:/repo/app/src/auth.ts', true],
    ['F:/repo/app/mydocs/x.ts', true],
    ['F:/repo/app/docs-site/x.ts', true],
    ['F:/repo/app/src/notes.md', false],
    ['F:/repo/app/src/Page.MDX', false],
    ['F:\\repo\\app\\docs\\x.ts', false],
    ['docs/x.ts', false],
    ['F:/repo/app/plans/step.ts', false],
    ['F:/repo/app/.claude/settings.json', false],
    ['C:\\Users\\you\\.claude\\projects\\memory\\facts.json', false],
    ['F:/repo/app/CLAUDE.md', false],
    ['F:/repo/app/AGENTS.md', false],
    ['F:\\R\\.Claude\\Worktrees\\feat\\src\\a.ts', true],
    ['F:/r/.claude/worktrees/feat/.claude/settings.json', false],
    ['F:/r/.claude/worktrees/feat/plans/a.ts', false],
  ]
  for (const [path, isCode] of CASES) {
    test(`${path} is ${isCode ? '' : 'not '}a code file`, () => {
      expect(isCodeFile(path)).toBe(isCode)
    })
  }
})

describe('targetPath', () => {
  test('Edit and Write name the file as file_path, NotebookEdit as notebook_path', () => {
    expect(targetPath({ file_path: 'F:/a.ts', old_string: 'x' })).toBe('F:/a.ts')
    expect(targetPath({ notebook_path: 'F:/nb.ipynb', new_source: 'y' })).toBe('F:/nb.ipynb')
    expect(targetPath({ command: 'ls' })).toBeUndefined()
  })
})
