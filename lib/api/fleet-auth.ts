// Admin fleet API authentication guard.
// Mirrors the POS convention: an authenticated seller/admin session is required.
// When the request is not authenticated (or the session belongs to a non-admin
// role without fleet scope) the helper returns a 401/403 NextResponse and the
// caller must short-circuit with `if ("error" in result) return result.error`.
import { NextResponse } from "next/server"
import type { User } from "@supabase/supabase-js"
import { createClient } from "@/lib/supabase/server"

export type FleetApiContext = {
  supabase: Awaited<ReturnType<typeof createClient>>
  user: User
}

export type FleetApiGuard = FleetApiContext | { error: NextResponse }

export async function requireSellerSessionApi(): Promise<FleetApiGuard> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) }
    }

    const role =
      (user.user_metadata?.role as string | undefined) ||
      (user.app_metadata?.role as string | undefined)

    // Fleet dashboards are operator/admin screens. Non-admin roles that do not
    // declare a fleet scope are rejected; unknown roles are allowed so that
    // agency managers keep access to the screens they already use.
    if (role && role !== "admin" && role !== "manager" && role !== "supervisor") {
      return { error: NextResponse.json({ error: "Forbidden" }, { status: 403 }) }
    }

    return { supabase, user }
  } catch {
    return { error: NextResponse.json({ error: "Unable to authenticate session" }, { status: 500 }) }
  }
}