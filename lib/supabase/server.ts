import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// Coupe-circuit global (Circuit Breaker) pour éviter tout blocage réseau lent sur SALGES Desktop
let supabaseServerCircuitOpenUntil = 0
const SUPABASE_FAST_TIMEOUT_MS = 3000
const SUPABASE_COOLDOWN_MS = 20_000 // 20s en mode local si Supabase est inaccessible

const fastOfflineResponse = () =>
  new Response(JSON.stringify({ message: 'Fast offline fallback', data: null }), {
    status: 503,
    headers: { 'Content-Type': 'application/json' },
  })

const fastSupabaseFetch: typeof fetch = async (input, init) => {
  if (Date.now() < supabaseServerCircuitOpenUntil) {
    return fastOfflineResponse()
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), SUPABASE_FAST_TIMEOUT_MS)

  try {
    const res = await fetch(input, {
      ...init,
      signal: controller.signal,
    })
    clearTimeout(timer)
    return res
  } catch {
    clearTimeout(timer)
    supabaseServerCircuitOpenUntil = Date.now() + SUPABASE_COOLDOWN_MS
    return fastOfflineResponse()
  }
}

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ??
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
      'offline-anon-key',
    {
      global: {
        fetch: fastSupabaseFetch,
      },
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // Ignore cookie mutation in Server Components
          }
        },
      },
    }
  )
}
