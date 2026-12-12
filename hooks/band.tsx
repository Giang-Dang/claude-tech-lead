import type { On } from 'claude-code'

import { bandText } from './lib/band-text'
import { readAgents, readTeam, refreshAgentsQuietly } from './state'

export const registerBand = (on: On): void => {
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const team = await readTeam($)
    if (!team.isOn || e.props.hasSurvey) {
      return next(e)
    }
    const agents = await readAgents($)
    const { Text } = $.ui.resolve(e)
    return <Text wrap="truncate-end">{bandText(team, agents)}</Text>
  })

  on('classic.SubagentStart', async ($, e, next) => {
    const result = await next(e)
    await refreshAgentsQuietly($)
    return result
  }).catch(($, e, next) => next(e))

  on('classic.SubagentStop', async ($, e, next) => {
    const result = await next(e)
    await refreshAgentsQuietly($)
    return result
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined) {
      await refreshAgentsQuietly($)
    }
    return result
  })
}
