import type { TrafficQuery } from '../providers/types'

export const marineTrafficPause = (
  query: TrafficQuery | null,
  hidden: boolean,
  online: boolean,
  intentionallyPaused: boolean,
  viewportIneligible = false,
) => ({
  networkPaused: hidden || !online || intentionallyPaused || viewportIneligible,
  viewportPaused: query === null,
})
