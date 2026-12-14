import { ref } from 'vue'
import { readSetting, writeSetting } from '../services/settings.js'
import { isClimate } from '../services/seasons.js'

const stored = readSetting('climate')
const climate = ref(isClimate(stored) ? stored : null)

export function useClimate() {
  function setClimate(next) {
    climate.value = isClimate(next) ? next : null
    writeSetting('climate', climate.value)
  }
  return { climate, setClimate }
}
