export const DEFAULT_TRIGGER_PHRASES: readonly string[] = [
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
]

const COMBINING_MARKS = /[\u0300-\u036f]/g
const D_WITH_STROKE = /[\u0110\u0111]/g
const WHITESPACE_RUN = /\s+/g
const WORD_CHARACTER = /[\p{L}\p{N}]/u

const TYPED_ORIGINS: readonly string[] = ['composer', 'bridge', 'sdk']

export const foldText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(D_WITH_STROKE, 'd')
    .toLowerCase()
    .replace(WHITESPACE_RUN, ' ')
    .trim()

export const parsePhrases = (raw: unknown): readonly string[] => {
  if (typeof raw !== 'string') {
    return DEFAULT_TRIGGER_PHRASES
  }
  const phrases = raw.split(',').map(foldText).filter(phrase => phrase !== '')
  return phrases.length === 0 ? DEFAULT_TRIGGER_PHRASES : phrases
}

const startsWithPhrase = (folded: string, phrase: string): boolean => {
  if (!folded.startsWith(phrase)) {
    return false
  }
  const following = folded.charAt(phrase.length)
  return following === '' || !WORD_CHARACTER.test(following)
}

export const matchesTrigger = (text: string, phrases: readonly string[]): boolean => {
  const folded = foldText(text)
  return phrases.some(phrase => startsWithPhrase(folded, foldText(phrase)))
}

export const isTypedOrigin = (kind: string): boolean => TYPED_ORIGINS.includes(kind)
