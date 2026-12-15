// The visitor's choice to be asked questions at the seams (PHASE3B.md).
// Off unless they turn it on in Settings.
import { ref } from 'vue'
import { readSetting, writeSetting } from '../services/settings.js'

const enabled = ref(readSetting('seamQuestions', false) === true)
// Set once any seam has the browser's model ready, so the others stop
// offering a download that has already happened.
const modelReady = ref(false)

export function useSeamQuestions() {
  function setEnabled(on) {
    enabled.value = on === true
    writeSetting('seamQuestions', enabled.value)
  }
  return { enabled, setEnabled, modelReady }
}
