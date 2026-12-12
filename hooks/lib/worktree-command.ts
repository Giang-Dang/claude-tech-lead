type Token = { text: string; isBreak: boolean }

export type Shell = 'Bash' | 'PowerShell'

const BREAK_CHARS: ReadonlySet<string> = new Set([';', '|', '&', '\n', '\r'])
const QUOTE_CHARS: ReadonlySet<string> = new Set(['"', "'"])
const SPACE = /\s/
const GIT_NAMES: ReadonlySet<string> = new Set(['git', 'git.exe'])
const GIT_OPTIONS_WITH_VALUE: ReadonlySet<string> = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace'])
const ADD_OPTIONS_WITH_VALUE: ReadonlySet<string> = new Set(['-b', '-B', '--reason'])
const END_OF_OPTIONS = '--'
const UNKNOWN_MARKS: readonly string[] = ['<<', "@'", '@"']
const COMMAND_PREFIXES: ReadonlySet<string> = new Set(['sudo', 'env', 'command', 'time', 'exec', 'nohup'])
const ASSIGNMENT = /^[A-Za-z_][A-Za-z0-9_]*=/
const BACKSLASH = '\\'

class Tokenizer {
  readonly tokens: Token[] = []
  private word = ''
  private hasWord = false
  private quote: string | undefined
  private isEscaping = false

  constructor(private readonly isBash: boolean) {}

  feed(char: string): void {
    if (this.isEscaping) {
      this.word += char
      this.isEscaping = false
    } else if (this.quote !== undefined) {
      this.feedQuoted(char)
    } else if (QUOTE_CHARS.has(char)) {
      this.quote = char
      this.hasWord = true
    } else if (this.isBash && char === BACKSLASH) {
      this.isEscaping = true
      this.hasWord = true
    } else if (BREAK_CHARS.has(char)) {
      this.flush()
      this.tokens.push({ text: char, isBreak: true })
    } else if (SPACE.test(char)) {
      this.flush()
    } else {
      this.word += char
      this.hasWord = true
    }
  }

  flush(): void {
    if (this.hasWord) {
      this.tokens.push({ text: this.word, isBreak: false })
    }
    this.word = ''
    this.hasWord = false
  }

  private feedQuoted(char: string): void {
    if (char === this.quote) {
      this.quote = undefined
    } else {
      this.word += char
    }
  }
}

const shellTokens = (command: string, shell: Shell): Token[] => {
  const tokenizer = new Tokenizer(shell === 'Bash')
  for (const char of command) {
    tokenizer.feed(char)
  }
  tokenizer.flush()
  return tokenizer.tokens
}

const commandsOf = (tokens: readonly Token[]): string[][] => {
  const commands: string[][] = [[]]
  for (const token of tokens) {
    if (token.isBreak) {
      commands.push([])
    } else {
      commands.at(-1)?.push(token.text)
    }
  }
  return commands.filter(words => words.length > 0)
}

const isGit = (word: string): boolean => GIT_NAMES.has(word.replace(/\\/g, '/').split('/').at(-1) ?? '')

const skipOptions = (words: readonly string[], start: number, withValue: ReadonlySet<string>): number => {
  let index = start
  while (index < words.length && (words[index] ?? '').startsWith('-') && words[index] !== END_OF_OPTIONS) {
    index += withValue.has(words[index] ?? '') ? 2 : 1
  }
  return index
}

const commandWordAt = (words: readonly string[]): number => {
  let index = 0
  while (index < words.length && (COMMAND_PREFIXES.has(words[index] ?? '') || ASSIGNMENT.test(words[index] ?? ''))) {
    index += 1
  }
  return index
}

const addPathOf = (words: readonly string[]): string | undefined => {
  const gitAt = commandWordAt(words)
  if (!isGit(words[gitAt] ?? '')) {
    return undefined
  }
  const subcommandAt = skipOptions(words, gitAt + 1, GIT_OPTIONS_WITH_VALUE)
  if (words[subcommandAt] !== 'worktree' || words[subcommandAt + 1] !== 'add') {
    return undefined
  }
  const pathAt = skipOptions(words, subcommandAt + 2, ADD_OPTIONS_WITH_VALUE)
  return words[pathAt] === END_OF_OPTIONS ? words[pathAt + 1] : words[pathAt]
}

export const worktreeAddPaths = (command: string, shell: Shell = 'Bash'): string[] => {
  if (UNKNOWN_MARKS.some(mark => command.includes(mark))) {
    return []
  }
  return commandsOf(shellTokens(command, shell))
    .map(addPathOf)
    .filter((path): path is string => path !== undefined)
}
