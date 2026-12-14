import { ref, onMounted } from 'vue'

/**
 * Load something from storage when the view mounts. `error` is set when the
 * browser refuses storage (private browsing, strict privacy settings).
 */
export function useLoad(loader) {
  const data = ref(null)
  const loading = ref(true)
  const error = ref(null)
  async function reload() {
    try {
      data.value = await loader()
      error.value = null
    } catch (e) {
      error.value = e
    } finally {
      loading.value = false
    }
  }
  onMounted(reload)
  return { data, loading, error, reload }
}
