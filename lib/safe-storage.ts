/**
 * Safe LocalStorage Utility
 * Protects against QuotaExceededError and private-browsing restrictions.
 * In case of quota exhaustion, cleans up disposable caches and falls back
 * to in-memory and sessionStorage stores without crashing the application.
 */

const memoryCache = new Map<string, string>()
const MAX_LOCALSTORAGE_ITEM_CHARS = 350_000

export function safeLocalStorageSetItem(key: string, value: string): boolean {
  if (typeof window === 'undefined') return false

  // 1. Always keep memoryCache updated as the fastest live cache
  memoryCache.set(key, value)

  // Skip writing oversized payloads (>350KB) to localStorage so small critical keys never hit QuotaExceeded
  if (value.length > MAX_LOCALSTORAGE_ITEM_CHARS) {
    try {
      localStorage.removeItem(key)
    } catch {}
    try {
      sessionStorage.setItem(key, value)
    } catch {}
    return true
  }

  try {
    // 2. Remove the previous key value first to free up quota before writing new content
    localStorage.removeItem(key)
    localStorage.setItem(key, value)
    try {
      sessionStorage.setItem(key, value)
    } catch {}
    return true
  } catch (err: any) {
    console.warn(`[SafeStorage] localStorage.setItem failed for key "${key}" (QuotaExceeded), running cache eviction...`, err?.message)

    try {
      // 3. Clean disposable / oversized caches if present (preserve values in memoryCache first)
      const disposablePrefixes = [
        'temp_',
        'cache_',
        'salges_debug_',
        'salges_pdf_',
        'draft_',
        'salges_history_',
        'salges_backup_',
      ]
      const disposableExactKeys = new Set([
        'salges_clients_list',
        'salges_article_images',
      ])
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i)
        if (!k) continue
        if (disposableExactKeys.has(k) || disposablePrefixes.some((p) => k.startsWith(p))) {
          localStorage.removeItem(k)
          continue
        }
        if (k !== key) {
          const existingVal = localStorage.getItem(k)
          if (existingVal && existingVal.length > 200_000) {
            memoryCache.set(k, existingVal)
            localStorage.removeItem(k)
          }
        }
      }

      // 4. Retry setItem after cleanup
      localStorage.removeItem(key)
      localStorage.setItem(key, value)
      try {
        sessionStorage.setItem(key, value)
      } catch {}
      return true
    } catch {
      // 5. Fallback: remove stale key from localStorage so safeLocalStorageGetItem never returns old data
      try {
        localStorage.removeItem(key)
      } catch {}
      try {
        sessionStorage.setItem(key, value)
      } catch {}
      memoryCache.set(key, value)
      return false
    }
  }
}

export function safeLocalStorageGetItem(key: string): string | null {
  if (typeof window === 'undefined') return null

  // 1. If modified during the current active session in memory, return latest live value
  if (memoryCache.has(key)) {
    return memoryCache.get(key) || null
  }

  // 2. Try localStorage
  try {
    const val = localStorage.getItem(key)
    if (val !== null) {
      memoryCache.set(key, val)
      return val
    }
  } catch {}

  // 3. Try sessionStorage
  try {
    const sVal = sessionStorage.getItem(key)
    if (sVal !== null) {
      memoryCache.set(key, sVal)
      return sVal
    }
  } catch {}

  return null
}

export function safeLocalStorageRemoveItem(key: string): void {
  if (typeof window === 'undefined') return
  memoryCache.delete(key)
  try {
    localStorage.removeItem(key)
  } catch {}
  try {
    sessionStorage.removeItem(key)
  } catch {}
}
