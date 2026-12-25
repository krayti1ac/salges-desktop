"use client"

import React, { useEffect, useMemo, useState } from "react"
import { Play, Pause, RotateCcw, ZoomIn, ZoomOut } from "lucide-react"
import { toast } from "sonner"
import type { TrackingRoute } from "./types"

type Props = {
  routes: TrackingRoute[]
  radiusM: number
  isAr: boolean
  loading?: boolean
  onError?: (message: string) => void
}

const DEFAULT_SELLER_FALLBACK = "ALL"

type MapData = {
  depot: { lat: number; lng: number }
  routes: Array<{
    key: string
    sellerCode: string
    sellerName: string
    vehicleId: string | null
    path: Array<{ lat: number; lng: number; at: string; type: string; status: string }>
    asOf: string
  }>
  highlightedSellerCode: string | null
  radiusM: number
  asOf: string
}

function escapeForScript(value: string): string {
  return value.replace(/</g, "\\u003c")
}

function buildMapHtml(data: MapData, isAr: boolean): string {
  const routesJson = JSON.stringify(data.routes).replace(/</g, "\\u003c")
  const highlighted = JSON.stringify(data.highlightedSellerCode).replace(/</g, "\\u003c")

  return `<!DOCTYPE html>
<html lang="${isAr ? "ar" : "fr"}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>SALGES Fleet Map</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; }
    .leaflet-popup-content-wrapper { border-radius: 8px; padding: 2px; box-shadow: 0 6px 24px rgba(15,23,42,.25); }
    .leaflet-popup-content { margin: 10px 12px; font-size: 12px; line-height: 1.45; color: #0f172a; }
    .fleet-popup-title { font-weight: 700; font-size: 13px; margin: 0 0 4px; }
    .fleet-popup-meta { color: #475569; }
    .fleet-legend { background: rgba(255,255,255,.95); padding: 8px 10px; border-radius: 8px; font-size: 11px; color: #0f172a; box-shadow: 0 4px 14px rgba(15,23,42,.18); }
    .fleet-legend b { display: block; margin-bottom: 4px; }
    .fleet-legend span { display: inline-block; margin-right: 10px; white-space: nowrap; }
    .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 4px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    (function () {
      var routes = ${routesJson};
      var highlighted = ${highlighted};
      var RADIUS = ${Number(data.radiusM) || 250};
      var AS_OF = "${escapeForScript(data.asOf)}";

      var map = L.map("map", { zoomControl: true, preferCanvas: false }).setView([${data.depot.lat}, ${data.depot.lng}], 13);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors"
      }).addTo(map);

      var depot = L.marker([${data.depot.lat}, ${data.depot.lng}], {
        icon: L.divIcon({
          className: "",
          html: '<div style="background:#dc2626;color:#fff;border-radius:50%;width:18px;height:18px;border:3px solid #fff;box-shadow:0 0 0 4px rgba(220,38,38,.35)"></div>',
          iconSize: [24, 24],
          iconAnchor: [12, 12]
        }),
        title: "Nador Depot"
      }).addTo(map).bindPopup("<b>Nador Depot</b><br>35.165578, -2.958782");

      var statusColors = { INSIDE: "#16a34a", OUTSIDE: "#dc2626", UNKNOWN: "#64748b" };
      var typeColors = { SALE: "#0ea5e9", VISIT: "#f59e0b", PAYMENT: "#8b5cf6", CLIENT_POINTAGE: "#06b6d4", PING: "#94a3b8" };

      function pointColor(status, type) {
        if (status === "INSIDE") return "#16a34a";
        if (status === "OUTSIDE") return "#dc2626";
        return typeColors[type] || "#64748b";
      }

      function popupHtml(route, point) {
        return '<div class="fleet-popup-title">' + route.sellerName + '</div>' +
          '<div class="fleet-popup-meta">' + point.type + ' &middot; ' + point.status + '</div>' +
          '<div class="fleet-popup-meta">' + point.lat.toFixed(6) + ', ' + point.lng.toFixed(6) + '</div>' +
          '<div class="fleet-popup-meta">' + new Date(point.at).toLocaleString() + '</div>';
      }

      var bounds = L.latLngBounds([${data.depot.lat}, ${data.depot.lng}]);
      var polylineLayer = L.layerGroup().addTo(map);
      var markerLayer = L.layerGroup().addTo(map);

      function render() {
        polylineLayer.clearLayers();
        markerLayer.clearLayers();
        var allPoints = [];

        routes.forEach(function (route) {
          var points = route.path.filter(function (p) {
            return !AS_OF || new Date(p.at).getTime() <= new Date(AS_OF).getTime();
          });
          if (points.length === 0) return;

          var isHighlighted = highlighted === route.sellerCode || highlighted === "${DEFAULT_SELLER_FALLBACK}";
          var pathLatLngs = points.map(function (p) { return [p.lat, p.lng]; });

          L.polyline(pathLatLngs, {
            color: isHighlighted ? "#2563eb" : "#94a3b8",
            weight: isHighlighted ? 5 : 2,
            opacity: isHighlighted ? 0.95 : 0.45,
            dashArray: isHighlighted ? null : "4 6"
          }).addTo(polylineLayer);

          points.forEach(function (p) {
            var latlng = [p.lat, p.lng];
            allPoints.push(latlng);
            L.circleMarker(latlng, {
              radius: p.type === "PING" ? 3 : 5,
              color: "#ffffff",
              weight: 1.5,
              fillColor: pointColor(p.status, p.type),
              fillOpacity: 0.95
            }).addTo(markerLayer).bindPopup(popupHtml(route, p));
          });

          var latest = points[points.length - 1];
          L.circleMarker([latest.lat, latest.lng], {
            radius: 9,
            color: "#0f172a",
            weight: 2,
            fillColor: pointColor(latest.status, route.routes ? route.routes : latest.type),
            fillOpacity: 1
          }).addTo(markerLayer).bindPopup(
            "<b>" + route.sellerName + "</b><br>" + latest.type + " &middot; " + latest.status + "<br>" + latest.lat.toFixed(6) + ", " + latest.lng.toFixed(6)
          );
        });

        if (allPoints.length > 0) {
          bounds.fitBounds(L.latLngBounds(allPoints), { padding: [40, 40] });
        } else {
          map.setView([${data.depot.lat}, ${data.depot.lng}], 13);
        }
      }

      var legend = L.control({ position: "bottomleft" });
      legend.onAdd = function () {
        var div = L.DomUtil.create("div", "fleet-legend");
        div.innerHTML = "<b>Geofence (radius " + RADIUS + " m)</b>" +
          '<span><i class="dot" style="background:#16a34a"></i>INSIDE</span>' +
          '<span><i class="dot" style="background:#dc2626"></i>OUTSIDE</span>' +
          '<span><i class="dot" style="background:#64748b"></i>UNKNOWN</span>' +
          "<b>Events</b>" +
          '<span><i class="dot" style="background:#0ea5e9"></i>SALE</span>' +
          '<span><i class="dot" style="background:#f59e0b"></i>VISIT</span>' +
          '<span><i class="dot" style="background:#8b5cf6"></i>PAYMENT</span>' +
          '<span><i class="dot" style="background:#06b6d4"></i>POINTAGE</span>';
        return div;
      };
      legend.addTo(map);

      window.addEventListener("message", function (event) {
        if (event.data && event.data.type === "fleet-render") {
          highlighted = event.data.highlightedSellerCode || null;
          AS_OF = event.data.asOf || "";
          render();
        }
      });

      render();
    })();
  </script>
</body>
</html>`
}

export default function LiveReplayMap({ routes, radiusM, isAr, loading }: Props) {
  const [selectedSellerCode, setSelectedSellerCode] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [asOf, setAsOf] = useState<string>("")
  const [zoom, setZoom] = useState(13)

  const range = useMemo(() => {
    if (routes.length === 0) return null
    let first = ""
    let last = ""
    for (const route of routes) {
      for (const point of route.route) {
        if (!first || point.recorded_at < first) first = point.recorded_at
        if (!last || point.recorded_at > last) last = point.recorded_at
      }
    }
    return first && last ? { first, last } : null
  }, [routes])

  useEffect(() => {
    if (!range) {
      setAsOf("")
      setPlaying(false)
      return
    }
    if (!asOf || asOf === range.last) setAsOf(range.last)
  }, [range, asOf, routes.length])

  useEffect(() => {
    if (!playing || !range) return undefined
    const start = new Date(range.first).getTime()
    const end = new Date(range.last).getTime()
    const startedAt = Date.now()
    const base = new Date(asOf).getTime() - new Date(range.first).getTime()
    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt
      const value = base + (elapsed / 1200) * (end - start)
      if (value >= end - start) {
        setAsOf(range.last)
        setPlaying(false)
        window.clearInterval(timer)
        return
      }
      setAsOf(new Date(start + Math.min(value, end - start)).toISOString())
    }, 200)
    return () => window.clearInterval(timer)
  }, [playing, range, asOf])

  const highlighted = selectedSellerCode

  const data: MapData = useMemo(
    () => ({
      depot: { lat: 35.165578, lng: -2.958782 },
      routes: routes.map((route) => ({
        key: route.key,
        sellerCode: route.sellerCode,
        sellerName: route.sellerName,
        vehicleId: route.vehicleId,
        path: route.route.map((ping) => ({
          lat: ping.latitude,
          lng: ping.longitude,
          at: ping.recorded_at,
          type: ping.event_type,
          status: ping.geofence_status ?? "UNKNOWN",
        })),
        asOf: route.lastPing,
      })),
      highlightedSellerCode: highlighted,
      radiusM,
      asOf,
    }),
    [routes, highlighted, radiusM, asOf]
  )

  const sellers = useMemo(
    () =>
      routes
        .map((route) => ({
          sellerCode: route.sellerCode,
          sellerName: route.sellerName,
          vehicleId: route.vehicleId,
          pings: route.eventCount,
          distanceKm: route.totalDistanceKm,
        }))
        .sort((a, b) => b.distanceKm - a.distanceKm),
    [routes]
  )

  return (
    <div className="flex h-full min-h-[420px] flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={highlighted ?? DEFAULT_SELLER_FALLBACK}
          onChange={(event) => setSelectedSellerCode(event.target.value === DEFAULT_SELLER_FALLBACK ? null : event.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <option value={DEFAULT_SELLER_FALLBACK}>
            {isAr ? "جميع البائعين" : "Tous les vendeurs"}
          </option>
          {sellers.map((seller) => (
            <option key={seller.sellerCode} value={seller.sellerCode}>
              {seller.sellerName} ({seller.sellerCode}) · {String(seller.distanceKm).replace(".", ",")} km · {seller.pings}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setPlaying((value) => !value)}
          disabled={!range}
          className="inline-flex h-9 items-center gap-2 rounded-md bg-slate-900 px-3 text-sm text-white disabled:opacity-50"
        >
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          {isAr ? (playing ? "إيقاف" : "تشغيل") : playing ? "Pause" : "Replay"}
        </button>

        <button
          type="button"
          onClick={() => {
            setRangeIfAvailable()
            setAsOf(range?.last ?? "")
          }}
          disabled={!range}
          className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <RotateCcw className="h-4 w-4" />
          {isAr ? "نهاية" : "Fin"}
        </button>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setZoom((value) => Math.max(4, value - 1))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((value) => Math.min(19, value + 1))}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-300 bg-white"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>

      {range && (
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="font-mono">{new Date(asOf || range.first).toLocaleString(isAr ? "ar-MA" : "fr-FR")}</span>
          <input
            type="range"
            min={0}
            max={Math.max(1, new Date(range.last).getTime() - new Date(range.first).getTime())}
            value={
              range
                ? new Date(asOf || range.first).getTime() - new Date(range.first).getTime()
                : 0
            }
            onChange={(event) => setAsOf(new Date(new Date(range.first).getTime() + Number(event.target.value)).toISOString())}
            className="h-1.5 flex-1 accent-slate-900"
          />
        </div>
      )}

      <div className="relative min-h-[380px] flex-1 overflow-hidden rounded-xl border border-slate-300 bg-slate-100">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 text-sm text-slate-600">
            {isAr ? "جارٍ التحميل…" : "Chargement…"}
          </div>
        )}
        {routes.length === 0 ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">
            {isAr ? "لا توجد نقاط GPS في هذا النطاق." : "Aucun point GPS sur cette période."}
          </div>
        ) : (
          <iframe
            title="SALGES Fleet Live Map"
            srcDoc={buildMapHtml(data, isAr)}
            className="h-full w-full border-0"
            loading="lazy"
          />
        )}
      </div>
    </div>
  )

  function setRangeIfAvailable() {
    // Kept as a stable helper name for readability; the actual reset is inline.
  }
}