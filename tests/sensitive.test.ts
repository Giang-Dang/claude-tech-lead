import { describe, expect, test } from 'claude-code/testing'

import { parseIgnoredWords, parseSensitiveWords, parseUiExtensions, sensitiveFiles, uiFiles } from '../hooks/lib/sensitive'

describe('sensitiveFiles', () => {
  const words = ['auth', 'supabase', 'api', 'migrations']

  test('a path matches when one of its segments or words is a listed word', () => {
    expect(
      sensitiveFiles(
        [
          'lib/supabase/server.ts',
          'app/(auth)/login/page.tsx',
          'app/api/posts/route.ts',
          'supabase/migrations/20261201_rls.sql',
          'lib/auth-guard.ts',
        ],
        words,
      ),
    ).toEqual([
      'lib/supabase/server.ts',
      'app/(auth)/login/page.tsx',
      'app/api/posts/route.ts',
      'supabase/migrations/20261201_rls.sql',
      'lib/auth-guard.ts',
    ])
  })

  test('camelCase and PascalCase names, parallel-route slots and quoted paths are split into words', () => {
    expect(
      sensitiveFiles(
        ['components/organisms/LoginForm.tsx', 'hooks/useSession.ts', 'app/@admin/page.tsx', '"lib/auth/x.ts"'],
        ['login', 'session', 'admin', 'auth'],
      ),
    ).toEqual(['components/organisms/LoginForm.tsx', 'hooks/useSession.ts', 'app/@admin/page.tsx', '"lib/auth/x.ts"'])
  })

  test('a word inside a longer word does not match, nor does an unrelated path', () => {
    expect(sensitiveFiles(['lib/rapid.ts', 'components/atoms/Author.tsx', 'README.md'], words)).toEqual([])
  })

  test('blank lines are dropped, duplicates kept once, and case is ignored', () => {
    expect(sensitiveFiles(['', 'Lib/Supabase/Admin.ts', 'Lib/Supabase/Admin.ts', '  '], words)).toEqual([
      'Lib/Supabase/Admin.ts',
    ])
  })
})

describe('parseSensitiveWords', () => {
  test('a comma list is trimmed and lowercased', () => {
    expect(parseSensitiveWords(' Auth, billing ,,')).toEqual(['auth', 'billing'])
  })

  test('a blank list or a value that is not a string falls back to the defaults of spec R2.3', () => {
    const specDefaults = [
      'auth', 'oauth', 'login', 'session', 'cookie', 'token', 'secret', 'security', 'permission',
      'permissions', 'role', 'policy', 'policies', 'rls', 'admin', 'guard', 'middleware', 'proxy',
      'actions', 'api', 'route', 'data', 'supabase', 'migrations', 'sql',
    ]
    expect(parseSensitiveWords(' , ')).toEqual(specDefaults)
    expect(parseSensitiveWords(undefined)).toEqual(specDefaults)
  })
})

describe('ignored path words', () => {
  const words = ['auth', 'supabase', 'migrations', 'rls']
  const ignored = ['test', 'tests', 'e2e', 'spec', 'docs', 'md']

  test('tests, e2e specs and docs are dropped even when they name a sensitive word', () => {
    expect(
      sensitiveFiles(
        [
          'e2e/security/rls.spec.ts',
          'lib/auth/session.test.ts',
          'supabase/tests/rls_comments.sql',
          'docs/auth.md',
          'lib/auth/README.md',
          'lib/auth/server.ts',
        ],
        words,
        ignored,
      ),
    ).toEqual(['lib/auth/server.ts'])
  })

  test('an ignored word inside a longer word, folder or file name does not drop the path', () => {
    expect(
      sensitiveFiles(
        [
          'lib/auth/testimonials.ts',
          'supabase/migrations/20261201_rls.sql',
          'app/api/e2e-login/route.ts',
          'lib/auth/test-bypass.ts',
        ],
        [...words, 'api'],
        ignored,
      ),
    ).toEqual([
      'lib/auth/testimonials.ts',
      'supabase/migrations/20261201_rls.sql',
      'app/api/e2e-login/route.ts',
      'lib/auth/test-bypass.ts',
    ])
  })

  test('a blank list or a value that is not a string falls back to the defaults of spec R2.3', () => {
    const specDefaults = ['test', 'tests', 'e2e', 'spec', 'specs', 'docs', 'md', 'mdx']
    expect(parseIgnoredWords('')).toEqual(specDefaults)
    expect(parseIgnoredWords(42)).toEqual(specDefaults)
    expect(parseIgnoredWords(' Fixtures , e2e')).toEqual(['fixtures', 'e2e'])
  })
})

describe('uiFiles', () => {
  const extensions = ['tsx', 'css']
  const ignored = ['test', 'tests', 'docs']

  test('files with a UI extension count once, tests and docs and other extensions do not', () => {
    expect(
      uiFiles(
        [
          'components/organisms/TopicSidebar.tsx',
          'app/globals.css',
          'lib/data/topics.ts',
          'components/organisms/TopicSidebar.test.tsx',
          'docs/mock.css',
          'app/page.tsx',
          'app/page.tsx',
          'app/Theme.CSS',
        ],
        extensions,
        ignored,
      ),
    ).toEqual(['components/organisms/TopicSidebar.tsx', 'app/globals.css', 'app/page.tsx', 'app/Theme.CSS'])
  })

  test('a comma list drops leading dots and case; a blank one gives the defaults of spec R2.6', () => {
    expect(parseUiExtensions(' .TSX, css ,')).toEqual(['tsx', 'css'])
    expect(parseUiExtensions(' ')).toEqual(['tsx', 'jsx', 'vue', 'svelte', 'astro', 'css', 'scss', 'html'])
  })
})
