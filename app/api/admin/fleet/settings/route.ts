import { NextResponse } from "next/server"
import { requireSellerSessionApi } from "@/lib/api/fleet-auth"

export const runtime = "nodejs"

function maskHost(url: string): string | null {
  if (!url) return null
  try {
    return new URL(url).host
  } catch {
    return null
  }
}

export async function GET(request: Request) {
  try {
    const guard = await requireSellerSessionApi()
    if ("error" in guard) return guard.error
    const { supabase } = guard

    const serverUrl = (process.env.TRACCAR_SERVER_URL || "").trim()
    const token = (process.env.TRACCAR_API_TOKEN || "").trim()
    const configured = Boolean(serverUrl && token)

    const { data: traccarPings, error: traccarError } = await supabase
      .from("vehicle_gps_pings")
      .select("recorded_at,source")
      .eq("source", "TRACCAR")
      .order("recorded_at", { ascending: false })
      .limit(1)

    const lastTraccarPing = traccarError ? null : (traccarPings?.[0]?.recorded_at ?? null)

    const status =
      !configured
        ? "disabled"
        : lastTraccarPing
          ? "connected"
          : "enabled-no-sync"

    return NextResponse.json({
      success: true,
      source: "supabase",
      fetchedAt: new Date().toISOString(),
      traccar: {
        configured,
        status,
        serverUrlHost: maskHost(serverUrl),
        apiTokenConfigured: Boolean(token),
        lastTraccarPingAt: lastTraccarPing,
        note: configured
          ? lastTraccarPing
            ? "Traccar positions are being ingested and merged with PDA pings."
            : "Traccar credentials are set but no TRACCAR pings were received yet."
          : "Only PDA GPS pings are tracked. Set TRACCAR_SERVER_URL and TRACCAR_API_TOKEN to enable live vehicle positions.",
      },
    })
  } catch {
    return NextResponse.json(
      { success: false, error: "Unable to load fleet settings" },
      { status: 500 }
    )
  }
}