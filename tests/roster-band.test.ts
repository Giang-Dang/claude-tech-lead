import { describe, expect, test } from 'claude-code/testing'

import type { RosterAgent } from '../types'
import { bandText } from '../hooks/lib/band-text'
import { groupRoster, mergeRoster, roleOf } from '../hooks/lib/roster'

const DEV: RosterAgent = {
  id: 'a1',
  name: 'dev-auth',
  type: 'tech-lead:dev',
  status: 'running',
  description: 'Implement the login form',
}

const EXPLORER: RosterAgent = {
  id: 'a2',
  type: 'Explore',
  status: 'completed',
  description: 'Find the auth files',
}

const UNNAMED_QA: RosterAgent = {
  id: 'a3',
  type: 'tech-lead:qa',
  status: 'idle',
  description: 'Verify the login form',
}

const NAMED_STRANGER: RosterAgent = {
  id: 'a4',
  name: 'helper',
  type: 'general-purpose',
  status: 'running',
  description: 'Look something up',
}

describe('roleOf', () => {
  test('only a tech-lead: type naming a known role has that role', () => {
    expect(roleOf('tech-lead:dev')).toBe('dev')
    expect(roleOf('tech-lead:researcher')).toBe('researcher')
    expect(roleOf('tech-lead:redteam')).toBe('redteam')
    expect(roleOf('tech-lead:intern')).toBe('other')
    expect(roleOf('dev')).toBe('other')
    expect(roleOf('Explore')).toBe('other')
  })
})

describe('groupRoster', () => {
  test('a tech-lead:dev agent goes under dev and an unrelated type under other', () => {
    expect(groupRoster([EXPLORER, DEV])).toEqual({
      dev: [
        {
          id: 'a1',
          name: 'dev-auth',
          type: 'tech-lead:dev',
          status: 'running',
          description: 'Implement the login form',
        },
      ],
      other: [
        {
          id: 'a2',
          name: null,
          type: 'Explore',
          status: 'completed',
          description: 'Find the auth files',
        },
      ],
    })
  })

  test('no agents gives no groups', () => {
    expect(groupRoster([])).toEqual({})
  })
})

describe('bandText', () => {
  test('with phase and size unset both show -', () => {
    expect(bandText({ isOn: true, phase: null, size: null }, [])).toBe('LEAD \u00b7 - \u00b7 -')
  })

  test('it lists live role agents only: by description label, else name, else role', () => {
    const labelled: RosterAgent = {
      id: 'a5',
      name: 'a5',
      type: 'tech-lead:redteam',
      status: 'running',
      description: 'redteam-rls: probe comment policies',
    }
    const finished: RosterAgent = { ...UNNAMED_QA, id: 'a7', status: 'completed' }
    const agents = [DEV, EXPLORER, UNNAMED_QA, NAMED_STRANGER, labelled, finished]
    expect(bandText({ isOn: true, phase: 'deliver', size: 'M' }, agents)).toBe(
      'LEAD \u00b7 deliver \u00b7 M \u00b7 dev-auth (running) \u00b7 qa (idle) \u00b7 redteam-rls (running)',
    )
  })

  test('a colon prefix that is not role-area shaped is not a label', () => {
    const agents: RosterAgent[] = [
      { id: 'a6', type: 'tech-lead:architect', status: 'idle', description: 'Plan the schema: posts and comments' },
      { id: 'a8', type: 'tech-lead:dev', status: 'running', description: 'Fix: the login bug' },
    ]
    expect(bandText({ isOn: true, phase: 'evaluate', size: 'L' }, agents)).toBe(
      'LEAD \u00b7 evaluate \u00b7 L \u00b7 architect (idle) \u00b7 dev (running)',
    )
  })
})

describe('mergeRoster', () => {
  test('an agent the engine stopped listing stays, marked completed unless it already ended', () => {
    const failed: RosterAgent = { ...EXPLORER, status: 'failed' }
    expect(mergeRoster([DEV, failed, UNNAMED_QA], [UNNAMED_QA])).toEqual([
      { ...DEV, status: 'completed' },
      failed,
      UNNAMED_QA,
    ])
  })

  test('a listed agent replaces its earlier entry in place and a new one goes last', () => {
    const finished: RosterAgent = { ...DEV, status: 'completed' }
    expect(mergeRoster([DEV, UNNAMED_QA], [EXPLORER, finished])).toEqual([
      finished,
      { ...UNNAMED_QA, status: 'completed' },
      EXPLORER,
    ])
  })
})
