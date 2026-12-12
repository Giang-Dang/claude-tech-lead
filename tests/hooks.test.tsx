import { describe, expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { AgentInfo, On, PromptOrigin, SessionMessage } from 'claude-code'

const COMPOSER: PromptOrigin = { kind: 'composer' }
const PRESENTATION = { isFullscreen: true, columns: 160 } as const
const SKILL = 'tech-lead:playbook'
const DOT = ' \u00b7 '

const DEV_AGENT: AgentInfo = {
  id: 'a1',
  name: 'dev-auth',
  type: 'tech-lead:dev',
  status: 'running',
  description: 'Implement the login form',
  kind: 'local_agent',
  taskStatus: 'running',
  label: 'Implement the login form',
  startTime: 1_000,
  cwd: 'F:/repo/app',
  tokenCount: 0,
  tokenSamples: [],
  hasRow: true,
}

const EXPLORE_AGENT: AgentInfo = {
  id: 'a2',
  type: 'Explore',
  status: 'completed',
  description: 'Find the auth files',
  kind: 'local_agent',
  taskStatus: 'completed',
  label: 'Find the auth files',
  startTime: 2_000,
  cwd: 'F:/repo/app',
  tokenCount: 0,
  tokenSamples: [],
  hasRow: true,
}

const BAND = {
  plugin: 'tech-lead',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 120,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

const stubEngine = (on: On, agents: AgentInfo[] = []): void => {
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'lead' } }))
  on('tool.register', (_, e) => ({ value: { tool: `mcp__tech-lead__${e.name}` } }))
  on('agent.list', () => ({ value: agents }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('tool.call', () => ({ result: { isWritten: true } }))
  on('classic.SubagentStart', () => ({}))
  on('ui.render', ($, e) => {
    const { Text } = $.ui.resolve(e)
    return <Text>engine</Text>
  })
}

const start = async ($: Engine, on: On, agents: AgentInfo[] = []): Promise<void> => {
  stubEngine(on, agents)
  await $.session.start({ cwd: 'F:/repo/app', surface: 'terminal', isInteractive: true })
}

const lead = ($: Engine, args: string) =>
  $.command.run({ command: 'lead', args, origin: COMPOSER, presentation: PRESENTATION })

const submit = ($: Engine, text: string, origin: PromptOrigin = COMPOSER) =>
  $.prompt.submit({ text, origin, wait: false })

const setPhase = ($: Engine, phase: string, size: string) =>
  $.tool.run({ tool: 'mcp__tech-lead__phase', tool_use_id: 'p1', phase, size })

describe('activation, R1', () => {
  test('a trigger at the start keeps the prompt, names the skill, and turns team mode on', async ($, on) => {
    await start($, on)
    expect((await lead($, 'status')).text).toBe('Team mode is off.')

    const entered = await submit($, 'Bạn là Tech Lead, làm X')

    expect(entered.drop).toBeUndefined()
    expect(entered.text?.startsWith('Bạn là Tech Lead, làm X\n\n')).toBe(true)
    expect(entered.text?.includes(SKILL)).toBe(true)
    expect((await lead($, '')).text).toBe('Team mode is on. Phase: -. Size: -.')
  })

  for (const phrase of [
    'ban la tech lead',
    'ban la pm',
    'ban la project manager',
    'you are the tech lead',
    'you are tech lead',
    'you are the pm',
    'act as tech lead',
    'act as the tech lead',
    'act as pm',
    'act as the pm',
  ]) {
    test(`the manifest's default phrase "${phrase}" triggers`, async ($, on) => {
      await start($, on)

      const entered = await submit($, `${phrase}: plan the login form`)

      expect(entered.text?.includes(SKILL)).toBe(true)
    })
  }

  test('a slash command whose line starts with a trigger phrase never triggers', async ($, on) => {
    await start($, on)

    const entered = await $.prompt.submit({
      text: 'you are the tech lead',
      command: { name: 'review', args: 'you are the tech lead' },
      origin: COMPOSER,
      wait: false,
    })

    expect(entered.text).toBe('you are the tech lead')
    expect((await lead($, 'status')).text).toBe('Team mode is off.')
  })

  test('a peer message starting with a trigger phrase does not trigger', async ($, on) => {
    await start($, on)

    const entered = await submit($, 'you are the tech lead now', { kind: 'peer' })

    expect(entered.text).toBe('you are the tech lead now')
    expect((await lead($, 'status')).text).toBe('Team mode is off.')
  })

  test('/lead on leaves the playbook instruction for the model, /lead off a note that it is off', async ($, on) => {
    await start($, on)

    const turnedOn = await lead($, 'on')
    expect(turnedOn.context?.some(note => note.includes(SKILL))).toBe(true)
    expect((await lead($, 'status')).text).toBe('Team mode is on. Phase: -. Size: -.')

    await setPhase($, 'deliver', 'M')
    const turnedOff = await lead($, 'off')
    expect(turnedOff.context?.some(note => note.includes('Team mode is off'))).toBe(true)
    expect((await lead($, 'status')).text).toBe('Team mode is off.')

    await lead($, 'on')
    expect((await lead($, 'status')).text).toBe('Team mode is on. Phase: -. Size: -.')
  })

  test('the configured phrases replace the defaults', { options: { triggerPhrases: 'đội trưởng' } }, async ($, on) => {
    await start($, on)

    const ignored = await submit($, 'you are the tech lead')
    expect(ignored.text).toBe('you are the tech lead')

    const entered = await submit($, 'Đội trưởng ơi, xem giúp')
    expect(entered.text?.includes(SKILL)).toBe(true)
  })
})

describe('the worktree root, R1.8', () => {
  const ROOT_NOTE = 'Worktree root: F:/repo/wt.'

  test('with a root set, both ways of turning team mode on name it', { options: { worktreeRoot: 'F:/repo/wt/' } }, async ($, on) => {
    await start($, on)

    const entered = await submit($, 'you are the tech lead, plan X')
    expect(entered.text?.includes(ROOT_NOTE)).toBe(true)
    expect(entered.text?.includes('F:/repo/wt/<repo>/<stream>')).toBe(true)

    await lead($, 'off')
    const turnedOn = await lead($, 'on')
    expect(turnedOn.context?.some(note => note.includes(ROOT_NOTE))).toBe(true)
  })

  test('with no root set, nothing mentions a worktree root', async ($, on) => {
    await start($, on)

    const entered = await submit($, 'you are the tech lead, plan X')
    expect(entered.text?.includes('Worktree root')).toBe(false)

    await lead($, 'off')
    const turnedOn = await lead($, 'on')
    expect(turnedOn.context?.some(note => note.includes('Worktree root'))).toBe(false)
  })
})

describe('the system prompt section, R1.5', () => {
  const ENGINE_SECTIONS = [{ id: 'intro', text: 'You are Claude Code.', scope: 'shared' }] as const
  const compose = ($: Engine, traits: readonly ('teammate' | 'skills')[] = []) =>
    $.prompt.compose({
      model: 'claude-opus-5-5',
      promptModel: 'claude-opus-5-5',
      surfaces: ['terminal'],
      tools: ['Agent', 'Edit'],
      outputStyle: null,
      traits,
    })

  test('while off the sections pass through; while on one session section is appended last', async ($, on) => {
    on('prompt.compose', () => ({ sections: ENGINE_SECTIONS }))
    await start($, on)

    expect((await compose($)).sections).toEqual(ENGINE_SECTIONS)

    await lead($, 'on')
    const sections = (await compose($)).sections
    expect(sections.length).toBe(2)
    expect(sections[0]).toEqual(ENGINE_SECTIONS[0])
    expect(sections[1]?.id).toBe('tech-lead:persona')
    expect(sections[1]?.scope).toBe('session')
    expect(sections[1]?.text.includes(SKILL)).toBe(true)

    expect((await compose($, ['teammate'])).sections).toEqual(ENGINE_SECTIONS)
  })
})

describe('compaction, R1.6', () => {
  const TRANSCRIPT: SessionMessage[] = [{ role: 'user', text: 'Plan the login form.', toolUses: [] }]
  const SUMMARY: SessionMessage[] = [{ role: 'user', text: 'Summary: the login form was planned.', toolUses: [] }]
  const userRows = (rows: ReturnType<ReturnType<typeof mock.session>['appended']>) =>
    rows.filter(row => row.message.type === 'user')

  test('a main compaction with team mode on re-adds the playbook pointer as one user row', async ($, on) => {
    const session = mock.session(on)
    on('session.compact', () => ({ messages: SUMMARY }))
    await start($, on)

    await $.session.compact({ trigger: 'auto', messages: TRANSCRIPT })
    expect(userRows(session.appended())).toEqual([])

    await lead($, 'on')
    await $.session.compact({ trigger: 'precompute', messages: TRANSCRIPT })
    await $.session.compact({ trigger: 'auto', agentId: 'a1', messages: TRANSCRIPT })
    expect(userRows(session.appended())).toEqual([])

    await $.session.compact({ trigger: 'manual', messages: TRANSCRIPT })
    const rows = userRows(session.appended())
    expect(rows.length).toBe(1)
    expect(JSON.stringify(rows[0]?.message.content).includes(SKILL)).toBe(true)
  })

  test('the row after a compaction also names the worktree root when one is set', { options: { worktreeRoot: 'F:/repo/wt' } }, async ($, on) => {
    const session = mock.session(on)
    on('session.compact', () => ({ messages: SUMMARY }))
    await start($, on)
    await lead($, 'on')

    await $.session.compact({ trigger: 'manual', messages: TRANSCRIPT })

    const rows = userRows(session.appended())
    expect(JSON.stringify(rows[0]?.message.content).includes('Worktree root: F:/repo/wt.')).toBe(true)
  })

  test('a compaction that was skipped adds nothing', async ($, on) => {
    const session = mock.session(on)
    on('session.compact', () => ({ skip: 'blocked by a PreCompact hook' }))
    await start($, on)
    await lead($, 'on')

    await $.session.compact({ trigger: 'manual', messages: TRANSCRIPT })

    expect(userRows(session.appended())).toEqual([])
  })
})

describe('the phase and roster tools, R2', () => {
  test('phase while team mode is off is an error that says to turn it on', async ($, on) => {
    await start($, on)

    const answer = await setPhase($, 'deliver', 'M')

    expect(answer.deny?.includes('/lead on')).toBe(true)
  })

  test('phase stores phase and size, and a bad size is an error that changes nothing', async ($, on) => {
    await start($, on)
    await lead($, 'on')

    const answer = await setPhase($, 'evaluate', 'L')
    expect(answer.deny).toBeUndefined()
    expect((await lead($, 'status')).text).toBe('Team mode is on. Phase: evaluate. Size: L.')

    const refused = await setPhase($, 'deliver', 'XL')
    expect(refused.deny?.startsWith('size')).toBe(true)
    expect((await lead($, 'status')).text).toBe('Team mode is on. Phase: evaluate. Size: L.')
  })

  test('roster groups the listed agents by role', async ($, on) => {
    await start($, on, [DEV_AGENT, EXPLORE_AGENT])

    const answer = await $.tool.run({ tool: 'mcp__tech-lead__roster', tool_use_id: 'r1' })

    expect(typeof answer.result).toBe('string')
    expect(JSON.parse(String(answer.result))).toEqual({
      dev: [{ id: 'a1', name: 'dev-auth', type: 'tech-lead:dev', status: 'running', description: 'Implement the login form' }],
      other: [{ id: 'a2', name: null, type: 'Explore', status: 'completed', description: 'Find the auth files' }],
    })
  })
})

describe('the band, R3', () => {
  for (const surface of ['terminal', 'desktop'] as const) {
    test(`hidden while off, then LEAD with phase, size and named role agents, on ${surface}`, async ($, on) => {
      await start($, on, [DEV_AGENT, EXPLORE_AGENT])

      const off = await $.ui.mount({ ...BAND, surface })
      expect((await off.find({ type: 'Text' }))?.text).toBe('engine')
      await off.unmount()

      await lead($, 'on')
      const unset = await $.ui.mount({ ...BAND, surface })
      expect((await unset.find({ type: 'Text' }))?.text).toBe(`LEAD${DOT}-${DOT}-${DOT}dev-auth (running)`)
      await unset.unmount()

      await setPhase($, 'deliver', 'M')
      const set = await $.ui.mount({ ...BAND, surface })
      expect((await set.find({ type: 'Text' }))?.text).toBe(`LEAD${DOT}deliver${DOT}M${DOT}dev-auth (running)`)
      await set.unmount()
    })
  }
})

describe('the band learns of agents as they start, R3', () => {
  test('an agent started after team mode came on appears once SubagentStart fires', async ($, on) => {
    const agents: AgentInfo[] = []
    await start($, on, agents)
    await lead($, 'on')
    agents.push(DEV_AGENT)

    await $.classic.SubagentStart({ agent_id: 'a1', agent_type: 'tech-lead:dev' })

    const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await band.find({ type: 'Text' }))?.text).toBe(`LEAD${DOT}-${DOT}-${DOT}dev-auth (running)`)
    await band.unmount()
  })
})

describe('enforcement, R4', () => {
  const edit = ($: Engine, path: string, agentId?: string) =>
    $.tool.call({
      tool: 'Edit',
      file_path: path,
      old_string: 'a',
      new_string: 'b',
      ...(agentId === undefined ? {} : { agentId }),
    })

  const isRefused = (answer: { deny?: string; isError?: true }): boolean =>
    answer.deny !== undefined || answer.isError === true

  const refusalText = (answer: { deny?: string; text?: string }): string => answer.deny ?? answer.text ?? ''

  test('in deliver M the lead may not edit code but may edit prose, and a subagent may edit code', async ($, on) => {
    await start($, on)
    await lead($, 'on')
    await setPhase($, 'deliver', 'M')

    const blocked = await edit($, 'F:\\repo\\app\\src\\auth.ts')
    expect(isRefused(blocked)).toBe(true)
    const reason = refusalText(blocked)
    expect(reason.includes('dev subagent')).toBe(true)
    expect(reason.includes('deliver')).toBe(true)
    expect(reason.includes('size M')).toBe(true)
    expect(reason.includes('/lead off')).toBe(true)

    expect(isRefused(await edit($, 'F:\\repo\\app\\docs\\plan.md'))).toBe(false)
    expect(isRefused(await edit($, 'F:\\repo\\app\\src\\auth.ts', 'a1'))).toBe(false)
  })

  test('/clear turns team mode off, so a main-loop code edit is allowed and the band is hidden', async ($, on) => {
    on('session.end', (_, e) => ({ sessionId: e.sessionId }))
    await start($, on)
    await lead($, 'on')
    await setPhase($, 'deliver', 'M')
    expect(isRefused(await edit($, 'F:/repo/app/src/auth.ts'))).toBe(true)

    await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })

    expect(isRefused(await edit($, 'F:/repo/app/src/auth.ts'))).toBe(false)
    const band = await $.ui.mount({ ...BAND, surface: 'terminal' })
    expect((await band.find({ type: 'Text' }))?.text).toBe('engine')
    await band.unmount()
    expect((await lead($, 'status')).text).toBe('Team mode is off.')
  })

  test('re-declaring size S lets the lead edit code again', async ($, on) => {
    await start($, on)
    await lead($, 'on')
    await setPhase($, 'deliver', 'L')
    expect(isRefused(await edit($, 'F:/repo/app/src/auth.ts'))).toBe(true)

    await setPhase($, 'deliver', 'S')

    expect(isRefused(await edit($, 'F:/repo/app/src/auth.ts'))).toBe(false)
  })
})

describe('the roster keeps agents the engine drops, R2.1', () => {
  test('an agent seen running stays listed as completed after agent.list drops it, until /clear', async ($, on) => {
    on('session.end', (_, e) => ({ sessionId: e.sessionId }))
    const agents: AgentInfo[] = [DEV_AGENT]
    await start($, on, agents)
    await lead($, 'on')
    agents.pop()

    const roster = async (): Promise<unknown> =>
      JSON.parse(String((await $.tool.run({ tool: 'mcp__tech-lead__roster', tool_use_id: 'r2' })).result))

    expect(await roster()).toEqual({
      dev: [{ id: 'a1', name: 'dev-auth', type: 'tech-lead:dev', status: 'completed', description: 'Implement the login form' }],
    })

    await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })

    expect(await roster()).toEqual({})
  })
})

describe('the verify reminder, R2.3', () => {
  type GitRepo = { baseRefs: Record<string, string>; diffs: Record<string, string>; untracked: string }

  const gitRepo = (on: On, repo: GitRepo): void => {
    on('process.run', (_, e) => {
      const args = e.argv.slice(e.argv.indexOf('git') + 3)
      const [command, first, second] = args
      const answer = (stdout: string | undefined) =>
        stdout === undefined
          ? { value: { exitCode: 128, stdout: '', stderr: 'fatal', isStdoutTruncated: false, isStderrTruncated: false } }
          : { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
      if (command === 'merge-base' && second === 'HEAD') {
        const sha = first === undefined ? undefined : repo.baseRefs[first]
        return answer(sha === undefined ? undefined : `${sha}\n`)
      }
      if (command === 'diff' && args.length === 3) {
        return answer(args[2] === undefined ? undefined : repo.diffs[args[2]])
      }
      if (command === 'ls-files') {
        return answer(repo.untracked)
      }
      return answer(undefined)
    })
  }

  const verifyText = async ($: Engine, size = 'M'): Promise<string> => String((await setPhase($, 'verify', size)).result)

  test('the branch diff from the first origin base that exists is checked, untracked files too', async ($, on) => {
    gitRepo(on, {
      baseRefs: { 'origin/main': 'abc123' },
      diffs: { abc123: 'app/(auth)/login/actions.ts\nlib/format/date.ts\n', HEAD: 'lib/supabase/stale.ts\n' },
      untracked: 'lib/data/questions.ts\nnotes.txt\n',
    })
    await start($, on)
    await lead($, 'on')

    const text = await verifyText($)

    expect(text.startsWith('Phase set to verify, size M.')).toBe(true)
    expect(text.includes('app/(auth)/login/actions.ts')).toBe(true)
    expect(text.includes('lib/data/questions.ts')).toBe(true)
    expect(text.includes('lib/supabase/stale.ts')).toBe(false)
    expect(text.includes('date.ts')).toBe(false)
    expect(text.includes('notes.txt')).toBe(false)
    expect(text.includes('tech-lead:redteam')).toBe(true)
  })

  test('with no origin base the uncommitted changes are checked', async ($, on) => {
    gitRepo(on, { baseRefs: {}, diffs: { HEAD: 'lib/supabase/server.ts\n' }, untracked: '' })
    await start($, on)
    await lead($, 'on')

    expect((await verifyText($)).includes('lib/supabase/server.ts')).toBe(true)
  })

  test('no reminder at size S, outside verify, or when nothing sensitive changed', async ($, on) => {
    const repo: GitRepo = { baseRefs: { 'origin/HEAD': 'def456' }, diffs: { def456: 'lib/supabase/server.ts\n' }, untracked: '' }
    gitRepo(on, repo)
    await start($, on)
    await lead($, 'on')

    expect(await verifyText($, 'S')).toBe('Phase set to verify, size S.')
    expect(String((await setPhase($, 'deliver', 'L')).result)).toBe('Phase set to deliver, size L.')
    repo.diffs['def456'] = 'lib/format/date.ts\n'
    expect(await verifyText($, 'L')).toBe('Phase set to verify, size L.')
  })

  test('a failing or missing git still sets the phase, without a reminder', async ($, on) => {
    on('process.run', () => {
      throw new Error('git not found')
    })
    await start($, on)
    await lead($, 'on')

    expect(await verifyText($)).toBe('Phase set to verify, size M.')
    expect((await lead($, 'status')).text).toBe('Team mode is on. Phase: verify. Size: M.')
  })

  test('the configured words replace the defaults', { options: { sensitivePathWords: 'billing' } }, async ($, on) => {
    gitRepo(on, {
      baseRefs: { 'origin/HEAD': 'def456' },
      diffs: { def456: 'lib/billing/charge.ts\nlib/supabase/server.ts\n' },
      untracked: '',
    })
    await start($, on)
    await lead($, 'on')

    const text = await verifyText($)

    expect(text.includes('lib/billing/charge.ts')).toBe(true)
    expect(text.includes('lib/supabase/server.ts')).toBe(false)
  })
})

describe('reminders are not repeated, R2.3', () => {
  const gitBase = (on: On, files: { list: string }): void => {
    on('process.run', (_, e) => {
      const args = e.argv.slice(e.argv.indexOf('git') + 3).join(' ')
      const answers: Record<string, string> = {
        'merge-base origin/HEAD HEAD': 'def456\n',
        'diff --name-only def456': files.list,
        'ls-files --others --exclude-standard --full-name': '',
      }
      const stdout = answers[args]
      return stdout === undefined
        ? { value: { exitCode: 128, stdout: '', stderr: 'fatal', isStdoutTruncated: false, isStderrTruncated: false } }
        : { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })
  }

  test('files already named are not named again; a new one is named alone; /lead off and /clear reset', async ($, on) => {
    on('session.end', (_, e) => ({ sessionId: e.sessionId }))
    const files = { list: 'lib/supabase/server.ts\n' }
    gitBase(on, files)
    await start($, on)
    await lead($, 'on')
    const verify = async (): Promise<string> => String((await setPhase($, 'verify', 'M')).result)

    expect((await verify()).includes('lib/supabase/server.ts')).toBe(true)
    expect(await verify()).toBe('Phase set to verify, size M.')

    files.list = 'lib/supabase/server.ts\nlib/auth/guard.ts\n'
    const third = await verify()
    expect(third.includes('lib/auth/guard.ts')).toBe(true)
    expect(third.includes('lib/supabase/server.ts')).toBe(false)

    await lead($, 'off')
    await lead($, 'on')
    expect((await verify()).includes('lib/supabase/server.ts')).toBe(true)

    await $.session.end({ reason: 'clear', sessionId: 's1', resume: { id: 's1' } })
    await lead($, 'on')
    expect((await verify()).includes('lib/auth/guard.ts')).toBe(true)
  })
})

describe('stream worktrees, R2.3 and R2.4', () => {
  type GitAnswer = { out: string; code?: number; throws?: true }

  const gitTable = (on: On, table: Record<string, GitAnswer>): void => {
    on('process.run', (_, e) => {
      const answer = table[e.argv.slice(e.argv.indexOf('git') + 3).join(' ')]
      if (answer?.throws === true) {
        throw new Error('timed out')
      }
      return answer === undefined
        ? { value: { exitCode: 128, stdout: '', stderr: 'fatal', isStdoutTruncated: false, isStderrTruncated: false } }
        : { value: { exitCode: answer.code ?? 0, stdout: answer.out, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })
  }

  const PORCELAIN = [
    'worktree F:/repo/app',
    'HEAD 1111111',
    'branch refs/heads/feat/x',
    '',
    'worktree F:/repo/wt/app/a',
    'HEAD 2222222',
    'branch refs/heads/feat/x-a',
    '',
    'worktree F:/repo/wt/app/b',
    'HEAD 1111111',
    'branch refs/heads/feat/x-b',
    '',
    'worktree F:/repo/wt/app/c',
    'HEAD 1111111',
    'branch refs/heads/feat/x-c',
    'locked',
    '',
    'worktree F:/repo/wt/app/d',
    'HEAD 3333333',
    'branch refs/heads/feat/x-d',
    '',
    'worktree F:/repo/other',
    'HEAD 4444444',
    'branch refs/heads/feat/other-1',
    '',
  ].join('\n')

  const REPO: Record<string, GitAnswer> = {
    'rev-parse --show-toplevel': { out: 'F:/repo/app\n' },
    'rev-parse --abbrev-ref HEAD': { out: 'feat/x\n' },
    'worktree list --porcelain': { out: PORCELAIN },
    'merge-base --is-ancestor feat/x-a HEAD': { out: '' },
    'merge-base --is-ancestor feat/x-b HEAD': { out: '' },
    'merge-base --is-ancestor feat/x-c HEAD': { out: '' },
    'merge-base --is-ancestor feat/x-d HEAD': { out: '', code: 1 },
    'merge-base --is-ancestor feat/other-1 HEAD': { out: '' },
    '-C F:/repo/wt/app/a status --porcelain': { out: '' },
    '-C F:/repo/wt/app/b status --porcelain': { out: ' M app/page.tsx\n' },
    '-C F:/repo/wt/app/c status --porcelain': { out: '' },
    '-C F:/repo/wt/app/d status --porcelain': { out: '' },
    '-C F:/repo/other status --porcelain': { out: '' },
  }

  test('at report, only merged, clean, unlocked stream worktrees are named for removal', async ($, on) => {
    gitTable(on, REPO)
    await start($, on)
    await lead($, 'on')

    const text = String((await setPhase($, 'report', 'L')).result)

    expect(text.startsWith('Phase set to report, size L.')).toBe(true)
    expect(text.includes('F:/repo/wt/app/a (feat/x-a)')).toBe(true)
    expect(text.includes('git worktree remove')).toBe(true)
    expect(text.includes('F:/repo/wt/app/b')).toBe(false)
    expect(text.includes('F:/repo/wt/app/c')).toBe(false)
    expect(text.includes('F:/repo/wt/app/d')).toBe(false)
    expect(text.includes('F:/repo/other')).toBe(false)
  })

  test('a stream whose git call fails drops only itself from the verify reminder', async ($, on) => {
    gitTable(on, {
      ...REPO,
      'merge-base origin/HEAD HEAD': { out: 'base111\n' },
      'diff --name-only base111': { out: 'lib/auth/server.ts\n' },
      'ls-files --others --exclude-standard --full-name': { out: '' },
      '-C F:/repo/wt/app/b ls-files --others --exclude-standard --full-name': { out: '', throws: true },
      '-C F:/repo/wt/app/b diff --name-only HEAD': { out: 'app/api/posts/route.ts\n' },
      'diff --name-only HEAD...feat/x-d': { out: 'lib/supabase/rls.ts\n' },
    })
    await start($, on)
    await lead($, 'on')

    const text = String((await setPhase($, 'verify', 'M')).result)

    expect(text.includes('lib/auth/server.ts')).toBe(true)
    expect(text.includes('lib/supabase/rls.ts')).toBe(true)
    expect(text.includes('app/api/posts/route.ts')).toBe(false)
  })

  test('no worktree note at size S or when no stream is finished', async ($, on) => {
    const table = { ...REPO, '-C F:/repo/wt/app/a status --porcelain': { out: '?? notes.txt\n' } }
    gitTable(on, table)
    await start($, on)
    await lead($, 'on')

    expect(String((await setPhase($, 'report', 'S')).result)).toBe('Phase set to report, size S.')
    expect(String((await setPhase($, 'report', 'M')).result)).toBe('Phase set to report, size M.')
  })

  test('at verify, files a stream worktree changed count, committed or not, and other worktrees do not', async ($, on) => {
    gitTable(on, {
      ...REPO,
      'merge-base origin/HEAD HEAD': { out: 'base111\n' },
      'diff --name-only base111': { out: 'lib/format/date.ts\n' },
      'ls-files --others --exclude-standard --full-name': { out: '' },
      'diff --name-only HEAD...feat/x-d': { out: 'lib/supabase/rls.ts\n' },
      '-C F:/repo/wt/app/b diff --name-only HEAD': { out: 'app/api/posts/route.ts\n' },
      '-C F:/repo/wt/app/c ls-files --others --exclude-standard --full-name': { out: 'lib/data/drafts.ts\n' },
      'diff --name-only HEAD...feat/other-1': { out: 'lib/auth/other.ts\n' },
      '-C F:/repo/other diff --name-only HEAD': { out: 'lib/auth/other-wip.ts\n' },
    })
    await start($, on)
    await lead($, 'on')

    const text = String((await setPhase($, 'verify', 'M')).result)

    expect(text.includes('lib/supabase/rls.ts')).toBe(true)
    expect(text.includes('app/api/posts/route.ts')).toBe(true)
    expect(text.includes('lib/data/drafts.ts')).toBe(true)
    expect(text.includes('lib/auth/other')).toBe(false)
    expect(text.includes('date.ts')).toBe(false)
  })
})

describe('the worktree root guard, R4.6', () => {
  const shell = ($: Engine, command: string, tool: 'Bash' | 'PowerShell' = 'Bash') => $.tool.call({ tool, command })
  const isDenied = (answer: { deny?: string; isError?: true }): boolean =>
    answer.deny !== undefined || answer.isError === true

  test('with team mode on, a worktree outside the root is refused and one inside runs', { options: { worktreeRoot: 'F:/repo/wt/' } }, async ($, on) => {
    await start($, on)
    await lead($, 'on')

    const refused = await shell($, 'git worktree add F:/repo/app-2a -b feat/x-2a feat/x')
    expect(isDenied(refused)).toBe(true)
    expect((refused.deny ?? '').includes('F:/repo/wt/<repo>/<stream>')).toBe(true)
    expect(isDenied(await shell($, "git worktree add 'F:\\repo\\app-2b' feat/x", 'PowerShell'))).toBe(true)
    expect(isDenied(await shell($, 'git worktree add F:\\repo\\app-2e feat/x', 'PowerShell'))).toBe(true)
    expect(isDenied(await shell($, 'git worktree add /f/repo/wt/app/2a -b feat/x-2a feat/x'))).toBe(false)
    expect(isDenied(await shell($, 'git worktree add ../app-2c feat/x'))).toBe(false)
    expect(isDenied(await shell($, 'git worktree remove F:/repo/app-1c'))).toBe(false)
    expect(isDenied(await shell($, 'cd F:/repo/app\n# git worktree add F:/repo/app-2d feat/x\ngit status'))).toBe(false)
  })

  test('a POSIX root refuses a POSIX path outside it and allows one inside', { options: { worktreeRoot: '/home/u/wt' } }, async ($, on) => {
    await start($, on)
    await lead($, 'on')

    const refused = await shell($, 'git worktree add /home/u/app-2a -b feat/x-2a feat/x')
    expect(isDenied(refused)).toBe(true)
    expect((refused.deny ?? '').includes('/home/u/wt/<repo>/<stream>')).toBe(true)
    expect(isDenied(await shell($, 'git worktree add /home/u/wt/app/2a -b feat/x-2a feat/x'))).toBe(false)
  })

  test('with team mode off nothing is refused', { options: { worktreeRoot: 'F:/repo/wt' } }, async ($, on) => {
    await start($, on)

    expect(isDenied(await shell($, 'git worktree add F:/repo/app-2a feat/x'))).toBe(false)
  })

  test('with no root set nothing is refused', async ($, on) => {
    await start($, on)
    await lead($, 'on')

    expect(isDenied(await shell($, 'git worktree add F:/repo/app-2a feat/x'))).toBe(false)
  })
})

describe('the designer reminder and the UI states line, R2.6', () => {
  const gitFiles = (on: On, files: { list: string }): void => {
    on('process.run', (_, e) => {
      const args = e.argv.slice(e.argv.indexOf('git') + 3).join(' ')
      const answers: Record<string, string> = {
        'merge-base origin/HEAD HEAD': 'def456\n',
        'diff --name-only def456': files.list,
        'ls-files --others --exclude-standard --full-name': '',
      }
      const stdout = answers[args]
      return stdout === undefined
        ? { value: { exitCode: 128, stdout: '', stderr: 'fatal', isStdoutTruncated: false, isStderrTruncated: false } }
        : { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })
  }

  test('at verify, changed UI files ask for a designer review once; a new one alone; tests are left out', async ($, on) => {
    const files = { list: 'components/organisms/TopicSidebar.tsx\ncomponents/organisms/TopicSidebar.test.tsx\nlib/format/date.ts\n' }
    gitFiles(on, files)
    await start($, on)
    await lead($, 'on')
    const verify = async (): Promise<string> => String((await setPhase($, 'verify', 'M')).result)

    const first = await verify()
    expect(first.includes('tech-lead:designer')).toBe(true)
    expect(first.includes('components/organisms/TopicSidebar.tsx')).toBe(true)
    expect(first.includes('TopicSidebar.test.tsx')).toBe(false)
    expect(first.includes('tech-lead:redteam')).toBe(false)
    expect(await verify()).toBe('Phase set to verify, size M.')

    files.list = 'components/organisms/TopicSidebar.tsx\napp/globals.css\n'
    const third = await verify()
    expect(third.includes('app/globals.css')).toBe(true)
    expect(third.includes('TopicSidebar.tsx')).toBe(false)
  })

  test('a file that is both UI and security-sensitive gets both reminders; /lead off resets the designer one', async ($, on) => {
    gitFiles(on, { list: 'components/organisms/LoginForm.tsx\n' })
    await start($, on)
    await lead($, 'on')
    const verify = async (): Promise<string> => String((await setPhase($, 'verify', 'M')).result)

    const first = await verify()
    expect(first.includes('tech-lead:redteam')).toBe(true)
    expect(first.includes('tech-lead:designer')).toBe(true)

    await lead($, 'off')
    await lead($, 'on')
    expect((await verify()).includes('tech-lead:designer')).toBe(true)
  })

  test('no designer reminder when no UI file changed, nor at size S', async ($, on) => {
    const files = { list: 'lib/format/date.ts\n' }
    gitFiles(on, files)
    await start($, on)
    await lead($, 'on')

    expect(String((await setPhase($, 'verify', 'L')).result)).toBe('Phase set to verify, size L.')
    files.list = 'components/organisms/TopicSidebar.tsx\n'
    expect(String((await setPhase($, 'verify', 'S')).result)).toBe('Phase set to verify, size S.')
  })

  test('at report, a branch that changed UI asks for the UI states line, every time', async ($, on) => {
    gitFiles(on, { list: 'components/organisms/TopicSidebar.tsx\n' })
    await start($, on)
    await lead($, 'on')

    expect(String((await setPhase($, 'report', 'M')).result).includes('UI states reviewed:')).toBe(true)
    expect(String((await setPhase($, 'report', 'M')).result).includes('UI states reviewed:')).toBe(true)
  })

  test('at report, a branch without UI changes gets no UI states line', async ($, on) => {
    gitFiles(on, { list: 'lib/format/date.ts\n' })
    await start($, on)
    await lead($, 'on')

    expect(String((await setPhase($, 'report', 'M')).result)).toBe('Phase set to report, size M.')
  })

  test('the configured extensions replace the defaults', { options: { uiFileExtensions: '.vue' } }, async ($, on) => {
    gitFiles(on, { list: 'components/organisms/TopicSidebar.tsx\nsrc/Sidebar.vue\n' })
    await start($, on)
    await lead($, 'on')

    const text = String((await setPhase($, 'verify', 'M')).result)

    expect(text.includes('src/Sidebar.vue')).toBe(true)
    expect(text.includes('TopicSidebar.tsx')).toBe(false)
  })
})

describe('the stream worktree limit, R2.3', () => {
  const STREAM_COUNT = 21
  const names = Array.from({ length: STREAM_COUNT }, (_, index) => `s${String(index + 1).padStart(2, '0')}`)

  test('twenty streams are checked and the rest are counted as not checked', async ($, on) => {
    const porcelain = [
      'worktree F:/repo/app',
      'branch refs/heads/feat/x',
      ...names.flatMap(name => [`worktree F:/repo/wt/app/${name}`, `branch refs/heads/feat/x-${name}`]),
    ].join('\n')
    on('process.run', (_, e) => {
      const args = e.argv.slice(e.argv.indexOf('git') + 3).join(' ')
      const known: Record<string, string> = {
        'rev-parse --show-toplevel': 'F:/repo/app\n',
        'rev-parse --abbrev-ref HEAD': 'feat/x\n',
        'worktree list --porcelain': porcelain,
      }
      const isCheck = args.startsWith('merge-base --is-ancestor') || args.endsWith('status --porcelain')
      const stdout = known[args] ?? (isCheck ? '' : undefined)
      return stdout === undefined
        ? { value: { exitCode: 128, stdout: '', stderr: 'fatal', isStdoutTruncated: false, isStderrTruncated: false } }
        : { value: { exitCode: 0, stdout, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
    })
    await start($, on)
    await lead($, 'on')

    const text = String((await setPhase($, 'report', 'L')).result)

    expect(text.includes('F:/repo/wt/app/s20 (feat/x-s20)')).toBe(true)
    expect(text.includes('F:/repo/wt/app/s21')).toBe(false)
    expect(text.includes('1 more stream worktree was not checked')).toBe(true)
  })
})
