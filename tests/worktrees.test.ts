import { describe, expect, test } from 'claude-code/testing'

import { isUnderRoot } from '../hooks/lib/paths'
import { sequential } from '../hooks/lib/queue'
import { worktreeAddPaths } from '../hooks/lib/worktree-command'
import { parseWorktreeList, streamWorktreesOf } from '../hooks/lib/worktree-list'

describe('worktreeAddPaths', () => {
  test('the path after git worktree add is found past -b and its branch', () => {
    expect(worktreeAddPaths('git worktree add F:/repo/app-2a -b feat/x-2a feat/x')).toEqual(['F:/repo/app-2a'])
  })

  test('global options, a cd before it and a quoted Windows path are handled', () => {
    expect(
      worktreeAddPaths(
        'cd /f/repo/app && git -c core.quotePath=false -C /f/repo/app worktree add -b feat/x-2b "F:\\repo\\wt\\app\\2b" feat/x',
      ),
    ).toEqual(['F:\\repo\\wt\\app\\2b'])
  })

  test('flags before the path, including --reason with its value, are skipped', () => {
    expect(worktreeAddPaths('git worktree add --detach --lock --reason "busy now" /f/repo/wt/app/2c HEAD')).toEqual([
      '/f/repo/wt/app/2c',
    ])
  })

  test('PowerShell call syntax with git.exe and a single-quoted path with a space', () => {
    expect(worktreeAddPaths("& git.exe worktree add 'F:\\repo\\a b' feat/x; git status", 'PowerShell')).toEqual([
      'F:\\repo\\a b',
    ])
  })

  test('PowerShell keeps an unquoted backslash path as written', () => {
    expect(worktreeAddPaths('git worktree add F:\\repo\\wt\\x feat/x', 'PowerShell')).toEqual(['F:\\repo\\wt\\x'])
  })

  test('a Bash backslash-escaped space stays inside the path', () => {
    expect(worktreeAddPaths('git worktree add C:/Users/John\\ Doe/wt/app/x feat/x')).toEqual(['C:/Users/John Doe/wt/app/x'])
  })

  test('git after env and an assignment still counts', () => {
    expect(worktreeAddPaths('env GIT_TRACE=1 git worktree add F:/x y')).toEqual(['F:/x'])
  })

  test('git that is not the command word gives nothing: a comment, an echo', () => {
    expect(worktreeAddPaths('cd x\n# git worktree add F:/other/x\ngit status')).toEqual([])
    expect(worktreeAddPaths('echo git worktree add F:/x')).toEqual([])
  })

  test('a heredoc or a PowerShell here-string makes the command unknown', () => {
    expect(worktreeAddPaths("cat > notes.sh <<'EOF'\ngit worktree add C:/tmp/x\nEOF")).toEqual([])
    expect(worktreeAddPaths("$s = @'\ngit worktree add F:/x y\n'@", 'PowerShell')).toEqual([])
  })

  test('two adds in one command line give both paths', () => {
    expect(worktreeAddPaths('git worktree add ../a -b x-a x; git worktree add /f/b -b x-b x')).toEqual(['../a', '/f/b'])
  })

  test('the path after -- is taken even when it starts with a dash', () => {
    expect(worktreeAddPaths('git worktree add -- -odd x')).toEqual(['-odd'])
  })

  test('other worktree subcommands and other git commands give nothing', () => {
    expect(worktreeAddPaths('git worktree list --porcelain && git worktree remove F:/repo/app-1c && git add .')).toEqual([])
  })
})

describe('isUnderRoot', () => {
  const root = 'F:/repo/wt'

  test('a Git Bash drive path under the root is inside', () => {
    expect(isUnderRoot('/f/repo/wt/app/2a', root)).toBe(true)
  })

  test('backslashes and case do not matter', () => {
    expect(isUnderRoot('F:\\Repo\\WT\\app\\2a', root)).toBe(true)
  })

  test('a sibling folder sharing the prefix is outside', () => {
    expect(isUnderRoot('F:/repo/wt2/app', root)).toBe(false)
  })

  test('dot-dot segments are resolved before comparing', () => {
    expect(isUnderRoot('F:/repo/wt/../app-2a', root)).toBe(false)
  })

  test('a root given with a trailing slash still matches itself', () => {
    expect(isUnderRoot('F:/repo/wt', 'F:/repo/wt/')).toBe(true)
  })

  test('relative paths, variables and a path of the other style than the root are unknown', () => {
    expect(isUnderRoot('../wt/app/2a', root)).toBeUndefined()
    expect(isUnderRoot('$HOME/wt/app', root)).toBeUndefined()
    expect(isUnderRoot('$env:TEMP\\wt', root)).toBeUndefined()
    expect(isUnderRoot('~/wt/app', '/home/u/wt')).toBeUndefined()
    expect(isUnderRoot('/tmp/wt', root)).toBeUndefined()
    expect(isUnderRoot('F:/repo/app-2a', '/home/u/wt')).toBeUndefined()
  })

  test('POSIX roots on macOS and Linux compare like drive roots', () => {
    expect(isUnderRoot('/home/u/wt/app/2a', '/home/u/wt')).toBe(true)
    expect(isUnderRoot('/Users/u/wt/app/2a/', '/Users/u/wt')).toBe(true)
    expect(isUnderRoot('/home/u/app-2a', '/home/u/wt')).toBe(false)
    expect(isUnderRoot('/home/u/wt2/app', '/home/u/wt')).toBe(false)
    expect(isUnderRoot('/Users/u/wt/../app-2a', '/Users/u/wt')).toBe(false)
  })

  test('WSL and Cygwin drive mounts count as the drive', () => {
    expect(isUnderRoot('/mnt/f/repo/wt/app/2a', root)).toBe(true)
    expect(isUnderRoot('/cygdrive/f/repo/app-2a', root)).toBe(false)
  })
})

const PORCELAIN = [
  'worktree F:/repo/app',
  'HEAD 6f6ace8aaaa',
  'branch refs/heads/feat/x',
  '',
  'worktree F:/repo/wt/app/2a',
  'HEAD adc7633bbbb',
  'branch refs/heads/feat/x-2a',
  '',
  'worktree F:/repo/wt/app/2b',
  'HEAD 6f6ace8aaaa',
  'branch refs/heads/feat/x-2b',
  'locked busy',
  '',
  'worktree F:/repo/old',
  'HEAD 0794ceecccc',
  'detached',
  'prunable gitdir file points to non-existent location',
  '',
  'worktree F:/repo/wt/app/y1',
  'HEAD be86956dddd',
  'branch refs/heads/feat/xy-1',
  '',
].join('\n')

describe('parseWorktreeList', () => {
  test('each block gives its path, short branch name, lock and prunable flags', () => {
    expect(parseWorktreeList(PORCELAIN.split('\n').filter(line => line !== ''))).toEqual([
      { path: 'F:/repo/app', branch: 'feat/x', isLocked: false, isPrunable: false },
      { path: 'F:/repo/wt/app/2a', branch: 'feat/x-2a', isLocked: false, isPrunable: false },
      { path: 'F:/repo/wt/app/2b', branch: 'feat/x-2b', isLocked: true, isPrunable: false },
      { path: 'F:/repo/old', branch: undefined, isLocked: false, isPrunable: true },
      { path: 'F:/repo/wt/app/y1', branch: 'feat/xy-1', isLocked: false, isPrunable: false },
    ])
  })
})

describe('streamWorktreesOf', () => {
  const entries = parseWorktreeList(PORCELAIN.split('\n'))

  test('only linked worktrees whose branch is <current>- something are streams', () => {
    expect(streamWorktreesOf(entries, '/f/repo/app', 'feat/x').map(entry => entry.path)).toEqual([
      'F:/repo/wt/app/2a',
      'F:/repo/wt/app/2b',
    ])
  })

  test('the worktree the session runs in is never its own stream', () => {
    expect(streamWorktreesOf(entries, 'F:\\repo\\wt\\app\\2a', 'feat/x').map(entry => entry.path)).toEqual([
      'F:/repo/wt/app/2b',
    ])
  })
})

describe('sequential', () => {
  test('a second task starts only after the first one settles', async () => {
    const run = sequential()
    const order: string[] = []
    let release = (): void => undefined
    const gate = new Promise<void>(resolve => {
      release = resolve
    })

    const first = run(async () => {
      await gate
      order.push('first')
    })
    const second = run(async () => {
      order.push('second')
    })
    await Promise.resolve()
    await Promise.resolve()
    expect(order).toEqual([])

    release()
    await Promise.all([first, second])
    expect(order).toEqual(['first', 'second'])
  })

  test('a failed task does not stop the next one', async () => {
    const run = sequential()

    const failed = run(() => Promise.reject(new Error('list failed')))
    const next = run(() => Promise.resolve(7))

    await expect(failed).rejects.toThrow('list failed')
    expect(await next).toBe(7)
  })
})
