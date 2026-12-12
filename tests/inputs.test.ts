import { describe, expect, test } from 'claude-code/testing'

import { parseLeadArgs, parsePhaseInput, parseWorktreeRoot } from '../hooks/lib/inputs'

describe('parseLeadArgs', () => {
  test('no argument means status, R1.4', () => {
    expect(parseLeadArgs('')).toBe('status')
    expect(parseLeadArgs('   ')).toBe('status')
  })

  test('on, off and status are read whatever their case and spacing', () => {
    expect(parseLeadArgs(' ON ')).toBe('on')
    expect(parseLeadArgs('off')).toBe('off')
    expect(parseLeadArgs('Status')).toBe('status')
  })

  test('anything else is unknown', () => {
    expect(parseLeadArgs('start')).toBe('unknown')
  })
})

describe('parsePhaseInput', () => {
  test('a known phase and size are accepted', () => {
    expect(parsePhaseInput({ phase: 'deliver', size: 'M' })).toEqual({
      isValid: true,
      phase: 'deliver',
      size: 'M',
    })
  })

  test('an unknown phase or size is refused, naming the field', () => {
    const badPhase = parsePhaseInput({ phase: 'ship', size: 'M' })
    const badSize = parsePhaseInput({ phase: 'deliver', size: 'm' })
    expect(badPhase.isValid).toBe(false)
    expect(badSize.isValid).toBe(false)
    expect(!badPhase.isValid && badPhase.problem.startsWith('phase')).toBe(true)
    expect(!badSize.isValid && badSize.problem.startsWith('size')).toBe(true)
  })
})

describe('parseWorktreeRoot', () => {
  test('a folder is trimmed and loses trailing separators of either kind', () => {
    expect(parseWorktreeRoot('  F:/repo/wt/ ')).toBe('F:/repo/wt')
    expect(parseWorktreeRoot('F:\\repo\\wt\\')).toBe('F:\\repo\\wt')
  })

  test('blank, unset or a value that is not a string means no root', () => {
    expect(parseWorktreeRoot('  ')).toBeUndefined()
    expect(parseWorktreeRoot(undefined)).toBeUndefined()
    expect(parseWorktreeRoot(42)).toBeUndefined()
  })
})
