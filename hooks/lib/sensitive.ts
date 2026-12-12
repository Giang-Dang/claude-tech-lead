export const DEFAULT_SENSITIVE_WORDS: readonly string[] = [
  'auth',
  'oauth',
  'login',
  'session',
  'cookie',
  'token',
  'secret',
  'security',
  'permission',
  'permissions',
  'role',
  'policy',
  'policies',
  'rls',
  'admin',
  'guard',
  'middleware',
  'proxy',
  'actions',
  'api',
  'route',
  'data',
  'supabase',
  'migrations',
  'sql',
]

export const DEFAULT_UI_EXTENSIONS: readonly string[] = ['tsx', 'jsx', 'vue', 'svelte', 'astro', 'css', 'scss', 'html']

export const DEFAULT_IGNORED_WORDS: readonly string[] = ['test', 'tests', 'e2e', 'spec', 'specs', 'docs', 'md', 'mdx']

const CAMEL_BOUNDARY = /([a-z0-9])([A-Z])/g
const WORD_SEPARATORS = /[\\/._\-\s()[\]@"]+/
const LIST_SEPARATOR = ','
const PATH_SEPARATORS = /[\\/]+/
const QUOTE = /"/g
const LEADING_DOTS = /^\.+/

const parseWordList = (raw: unknown, defaults: readonly string[]): readonly string[] => {
  if (typeof raw !== 'string') {
    return defaults
  }
  const words = raw
    .split(LIST_SEPARATOR)
    .map(word => word.trim().toLowerCase())
    .filter(word => word !== '')
  return words.length > 0 ? words : defaults
}

export const parseSensitiveWords = (raw: unknown): readonly string[] => parseWordList(raw, DEFAULT_SENSITIVE_WORDS)

export const parseIgnoredWords = (raw: unknown): readonly string[] => parseWordList(raw, DEFAULT_IGNORED_WORDS)

export const parseUiExtensions = (raw: unknown): readonly string[] => {
  const extensions = parseWordList(raw, DEFAULT_UI_EXTENSIONS)
    .map(extension => extension.replace(LEADING_DOTS, ''))
    .filter(extension => extension !== '')
  return extensions.length > 0 ? extensions : DEFAULT_UI_EXTENSIONS
}

const wordsOf = (path: string): string[] =>
  path.replace(CAMEL_BOUNDARY, '$1 $2').toLowerCase().split(WORD_SEPARATORS)

const foldersAndNameParts = (path: string): string[] => {
  const segments = path.replace(QUOTE, '').toLowerCase().split(PATH_SEPARATORS).filter(segment => segment !== '')
  const fileName = segments.pop() ?? ''
  return [...segments, ...fileName.split('.')]
}

const isIgnored = (path: string, ignored: readonly string[]): boolean =>
  foldersAndNameParts(path).some(part => ignored.includes(part))

const uniquePaths = (paths: readonly string[]): string[] => [
  ...new Set(paths.map(path => path.trim()).filter(path => path !== '')),
]

export const sensitiveFiles = (
  paths: readonly string[],
  words: readonly string[],
  ignored: readonly string[] = [],
): string[] =>
  uniquePaths(paths).filter(path => wordsOf(path).some(part => words.includes(part)) && !isIgnored(path, ignored))

const extensionOf = (path: string): string => foldersAndNameParts(path).at(-1) ?? ''

export const uiFiles = (
  paths: readonly string[],
  extensions: readonly string[],
  ignored: readonly string[],
): string[] => uniquePaths(paths).filter(path => extensions.includes(extensionOf(path)) && !isIgnored(path, ignored))
