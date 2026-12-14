// Seasons keyed by climate, not by calendar (design §3.4, PHASE1.md §4).
const TEMPERATE = [
  'early-spring', 'spring', 'late-spring',
  'early-summer', 'summer', 'late-summer',
  'early-autumn', 'autumn', 'late-autumn',
  'early-winter', 'winter', 'late-winter',
]

export const CLIMATES = {
  'temperate-north': TEMPERATE,
  'temperate-south': TEMPERATE,
  tropical: ['wet', 'transition', 'dry'],
}

export const CLIMATE_IDS = Object.keys(CLIMATES)

export function isClimate(value) {
  return Object.prototype.hasOwnProperty.call(CLIMATES, value)
}

export function phasesOf(climate) {
  return isClimate(climate) ? CLIMATES[climate] : []
}

/** A suggestion only: never saved until the visitor chooses. */
export function suggestClimate(locale) {
  return { ja: 'temperate-north', id: 'tropical' }[locale] ?? null
}

/** A valid { climate, phase } pair, or null. */
export function normalizeSeason(raw) {
  if (!raw || typeof raw !== 'object') return null
  const { climate, phase } = raw
  if (!isClimate(climate) || !CLIMATES[climate].includes(phase)) return null
  return { climate, phase }
}

/** Translation key for a phase, e.g. season.temperate.late-autumn. */
export function phaseKey(climate, phase) {
  return `season.${climate === 'tropical' ? 'tropical' : 'temperate'}.${phase}`
}
