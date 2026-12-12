import { describe, expect, test } from 'claude-code/testing'

import { isTypedOrigin, matchesTrigger, parsePhrases } from '../hooks/lib/phrases'

const SPEC_PHRASES = [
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

describe('matchesTrigger with the default phrases', () => {
  test('a Vietnamese prompt with diacritics and capitals triggers', () => {
    expect(matchesTrigger('Bạn là Tech Lead, làm X', SPEC_PHRASES)).toBe(true)
  })

  test('leading whitespace and capitals are ignored', () => {
    expect(matchesTrigger('  you are the PM, plan the migration', SPEC_PHRASES)).toBe(true)
  })

  test('a newline between the words still reads as one phrase', () => {
    expect(matchesTrigger('act as\nthe tech lead please', SPEC_PHRASES)).toBe(true)
  })

  test('a paste that holds the phrase only in its middle does not trigger', () => {
    const paste = 'Here is the old transcript:\nUser: bạn là tech lead, làm X\nAssistant: ok'
    expect(matchesTrigger(paste, SPEC_PHRASES)).toBe(false)
  })

  test('a phrase that runs on into a longer word does not trigger', () => {
    expect(matchesTrigger('you are the pmo owner now', SPEC_PHRASES)).toBe(false)
  })
})

describe('parsePhrases', () => {
  test('a configured list is split on commas, folded and stripped of empty entries', () => {
    expect(parsePhrases(' Đội Trưởng , , Act  As Lead ')).toEqual(['doi truong', 'act as lead'])
  })

  test('a configured phrase with d-stroke matches a prompt that spells it with capitals', () => {
    const phrases = parsePhrases('đội trưởng')
    expect(matchesTrigger('Đội trưởng ơi, xem giúp', phrases)).toBe(true)
    expect(matchesTrigger('you are the tech lead', phrases)).toBe(false)
  })

  test('a list of only commas and spaces falls back to the defaults, so no empty phrase matches', () => {
    expect(parsePhrases(' , ,')).toEqual(SPEC_PHRASES)
    expect(matchesTrigger('!? anything', parsePhrases(' , ,'))).toBe(false)
  })

  test('a value that is not a string falls back to the defaults', () => {
    expect(parsePhrases(true)).toEqual(SPEC_PHRASES)
  })
})

describe('isTypedOrigin', () => {
  test('the person typing at the terminal or through the bridge counts as typed', () => {
    expect(isTypedOrigin('composer')).toBe(true)
    expect(isTypedOrigin('bridge')).toBe(true)
  })

  test('a peer message and a task notification do not', () => {
    expect(isTypedOrigin('peer')).toBe(false)
    expect(isTypedOrigin('task-notification')).toBe(false)
  })
})
