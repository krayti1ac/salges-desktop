import { createBrowserClient } from '@supabase/ssr'

let supabaseBrowserCircuitOpenUntil = 0
const SUPABASE_BROWSER_TIMEOUT_MS = 350
const SUPABASE_BROWSER_COOLDOWN_MS = 180_000

const fastBrowserOfflineResponse = () =>
  new Response(JSON.stringify({ message: 'Fast offline fallback', data: null }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' },
  })

const fastBrowserFetch: typeof fetch = async (input, init) => {
  if (Date.now() < supabaseBrowserCircuitOpenUntil) {
    return fastBrowserOfflineResponse()
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SUPABASE_BROWSER_TIMEOUT_MS)
  try {
    const res = await fetch(input, {
      ...init,
      signal: controller.signal,
    })
    clearTimeout(timer)
    return res
  } catch {
    clearTimeout(timer)
    supabaseBrowserCircuitOpenUntil = Date.now() + SUPABASE_BROWSER_COOLDOWN_MS
    return fastBrowserOfflineResponse()
  }
}

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321',
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      'offline-anon-key',
    {
      global: {
        fetch: fastBrowserFetch,
      },
    }
  )
}
