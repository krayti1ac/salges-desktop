"use client"

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  Play,
  Pause,
  RotateCcw,
  ZoomIn,
  ZoomOut,
  Maximize2,
  MapPin,
  Users,
  Truck,
  Layers,
  Radar,
  Phone,
  Navigation,
  Clock,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Search,
  Radio,
} from "lucide-react"
import {
  classifySellerActivity,
  getSellerColor,
  type ClientPresencePoint,
} from "@/lib/fleet/fleet-map-presenter"
import type { TrackingRoute } from "./types"

type Props = {
  routes: TrackingRoute[]
  clients: ClientPresencePoint[]
  radiusM: number
  isAr: boolean
  loading?: boolean
  focusClientCoords?: { lat: number; lng: number; label?: string } | null
  onError?: (message: string) => void
}

type MapLayerId = "google_hybrid" | "google_roadmap" | "google_satellite" | "osm"

const DEPOT_LAT = 35.165578
const DEPOT_LNG = -2.958782
const DEFAULT_SELLER_FALLBACK = "ALL"

function formatDistanceLabel(meters: number | null, isAr: boolean): string {
  if (meters === null || !Number.isFinite(meters)) return ""
  if (meters < 1000) return isAr ? `${Math.round(meters)} م` : `${Math.round(meters)} m`
  const km = (meters / 1000).toFixed(1)
  return isAr ? `${km} كم` : `${km} km`
}

function buildStaticMapShellHtml(isAr: boolean): string {
  const dir = isAr ? "rtl" : "ltr"
  const lblDepot = isAr ? "المستودع الرئيسي (الناظور)" : "Dépôt Principal (Nador)"
  const lblVisitedIn = isAr ? "زبون تمت زيارته (داخل النطاق)" : "Client visité (Dans la zone)"
  const lblVisitedOut = isAr ? "زيارة خارج النطاق (تنبيه)" : "Visite hors zone (Alerte)"
  const lblUnvisited = isAr ? "زبون غير مزار بعد" : "Client non visité"
  const lblSeller = isAr ? "موقع البائع" : "Position Vendeur"
  const lblOpenMaps = isAr ? "فتح في خرائط جوجل" : "Ouvrir Google Maps"
  const lblCall = isAr ? "اتصال" : "Appeler"
  const lblNearest = isAr ? "أقرب بائع:" : "Vendeur le plus proche :"
  const lblVisitedBy = isAr ? "تمت الزيارة بواسطة:" : "Visité par :"
  const lblSector = isAr ? "القطاع:" : "Secteur :"
  const lblDistance = isAr ? "المسافة:" : "Distance :"

  return `<!DOCTYPE html>
<html lang="${isAr ? "ar" : "fr"}" dir="${dir}">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>SALGES Live Fleet & Client Map</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  <style>
    html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; background: #e2e8f0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; }
    .leaflet-popup-content-wrapper { border-radius: 10px; padding: 2px; box-shadow: 0 10px 28px rgba(15,23,42,.28); border: 1px solid #cbd5e1; }
    .leaflet-popup-content { margin: 10px 12px; font-size: 12px; line-height: 1.45; color: #0f172a; min-width: 195px; }
    .popup-title { font-weight: 800; font-size: 13px; margin: 0 0 4px; color: #0f172a; }
    .popup-meta { color: #475569; font-size: 11px; margin-bottom: 2px; }
    .popup-badge { display: inline-block; padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 700; margin-bottom: 5px; }
    .popup-actions { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
    .popup-btn { display: inline-flex; align-items: center; gap: 4px; padding: 4px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; text-decoration: none; }
    .popup-btn-maps { background: #0284c7; color: #fff; }
    .popup-btn-call { background: #10b981; color: #fff; }
    .seller-badge-wrap { position: relative; display: flex; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 999px; color: #fff; font-weight: 800; font-size: 11px; white-space: nowrap; border: 2px solid #fff; box-shadow: 0 4px 12px rgba(15,23,42,.38); transform: translate(-50%, -50%); }
    .seller-pulse { position: absolute; inset: -5px; border-radius: 999px; opacity: 0.35; animation: salgesPulse 1.8s infinite; pointer-events: none; }
    @keyframes salgesPulse { 0% { transform: scale(0.95); opacity: 0.45; } 70% { transform: scale(1.22); opacity: 0; } 100% { transform: scale(1.22); opacity: 0; } }
    .fleet-legend { background: rgba(255,255,255,.94); backdrop-filter: blur(4px); padding: 7px 10px; border-radius: 10px; font-size: 10.5px; color: #0f172a; box-shadow: 0 4px 14px rgba(15,23,42,.18); border: 1px solid #cbd5e1; max-width: 240px; }
    .fleet-legend-row { display: flex; align-items: center; gap: 6px; margin: 2px 0; }
    .dot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; flex-shrink: 0; border: 1.5px solid #fff; box-shadow: 0 0 0 1px rgba(15,23,42,.25); }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    (function () {
      var LBL = {
        depot: ${JSON.stringify(lblDepot)},
        visitedIn: ${JSON.stringify(lblVisitedIn)},
        visitedOut: ${JSON.stringify(lblVisitedOut)},
        unvisited: ${JSON.stringify(lblUnvisited)},
        seller: ${JSON.stringify(lblSeller)},
        openMaps: ${JSON.stringify(lblOpenMaps)},
        call: ${JSON.stringify(lblCall)},
        nearest: ${JSON.stringify(lblNearest)},
        visitedBy: ${JSON.stringify(lblVisitedBy)},
        sector: ${JSON.stringify(lblSector)},
        distance: ${JSON.stringify(lblDistance)}
      };

      var canvasRenderer = L.canvas({ padding: 0.5 });
      var map = L.map("map", { zoomControl: true, preferCanvas: true }).setView([${DEPOT_LAT}, ${DEPOT_LNG}], 12);

      var tileLayers = {
        google_hybrid: L.tileLayer("https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", { maxZoom: 21, attribution: "&copy; Google" }),
        google_roadmap: L.tileLayer("https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", { maxZoom: 21, attribution: "&copy; Google" }),
        google_satellite: L.tileLayer("https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}", { maxZoom: 21, attribution: "&copy; Google" }),
        osm: L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "&copy; OpenStreetMap" })
      };
      var activeLayerKey = "google_hybrid";
      tileLayers[activeLayerKey].addTo(map);

      L.marker([${DEPOT_LAT}, ${DEPOT_LNG}], {
        icon: L.divIcon({
          className: "",
          html: '<div style="background:#dc2626;color:#fff;border-radius:50%;width:22px;height:22px;display:flex;align-items:center;justify-content:center;font-weight:900;font-size:11px;border:3px solid #fff;box-shadow:0 0 0 4px rgba(220,38,38,.3)">D</div>',
          iconSize: [22, 22],
          iconAnchor: [11, 11]
        }),
        title: LBL.depot
      }).addTo(map).bindPopup('<div class="popup-title">' + LBL.depot + '</div><div class="popup-meta">${DEPOT_LAT}, ${DEPOT_LNG}</div>');

      var geofenceLayer = L.layerGroup().addTo(map);
      var clientLayer = L.layerGroup().addTo(map);
      var routeLayer = L.layerGroup().addTo(map);
      var sellerLayer = L.layerGroup().addTo(map);

      var lastState = null;
      var hasAutoFitted = false;

      function esc(v) {
        return String(v == null ? "" : v)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      }

      function fmtDist(m) {
        if (m == null || isNaN(m)) return "";
        return m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(1) + " km";
      }

      function eventColor(status, type) {
        if (status === "INSIDE") return "#16a34a";
        if (status === "OUTSIDE") return "#dc2626";
        var mapTypes = { SALE: "#0ea5e9", VISIT: "#f59e0b", PAYMENT: "#8b5cf6", CLIENT_POINTAGE: "#06b6d4", PING: "#64748b" };
        return mapTypes[type] || "#64748b";
      }

      function clientStyle(status) {
        if (status === "VISITED_INSIDE") return { fill: "#16a34a", stroke: "#ffffff", radius: 6, badgeBg: "#dcfce7", badgeColor: "#166534", label: LBL.visitedIn };
        if (status === "VISITED_OUTSIDE") return { fill: "#f97316", stroke: "#7c2d12", radius: 7, badgeBg: "#ffedd5", badgeColor: "#9a3412", label: LBL.visitedOut };
        return { fill: "#e11d48", stroke: "#ffffff", radius: 5, badgeBg: "#ffe4e6", badgeColor: "#9f1239", label: LBL.unvisited };
      }

      function renderState(state, shouldFit) {
        lastState = state;
        geofenceLayer.clearLayers();
        clientLayer.clearLayers();
        routeLayer.clearLayers();
        sellerLayer.clearLayers();

        if (state.mapLayer && tileLayers[state.mapLayer] && state.mapLayer !== activeLayerKey) {
          map.removeLayer(tileLayers[activeLayerKey]);
          activeLayerKey = state.mapLayer;
          tileLayers[activeLayerKey].addTo(map);
        }

        var allLatLngs = [];
        var radiusM = Number(state.radiusM) || 250;
        var asOfMs = state.asOf ? new Date(state.asOf).getTime() : null;
        var highlighted = state.highlightedSellerCode || null;

        // 1. Render Clients (Presence Layer)
        var clients = Array.isArray(state.clients) ? state.clients : [];
        for (var i = 0; i < clients.length; i++) {
          var c = clients[i];
          var st = clientStyle(c.status);
          var latlng = [c.latitude, c.longitude];
          allLatLngs.push(latlng);

          if (state.showGeofences && c.status !== "UNVISITED") {
            L.circle(latlng, {
              radius: radiusM,
              color: st.fill,
              weight: 1,
              opacity: 0.55,
              fillColor: st.fill,
              fillOpacity: 0.08,
              renderer: canvasRenderer
            }).addTo(geofenceLayer);
          }

          var gmapsUrl = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(c.latitude + "," + c.longitude);
          var popup = '<div class="popup-title">' + esc(c.name) + ' <span style="font-weight:500;color:#64748b">(#' + esc(c.code) + ')</span></div>' +
            '<div class="popup-badge" style="background:' + st.badgeBg + ';color:' + st.badgeColor + '">' + esc(st.label) + '</div>' +
            '<div class="popup-meta">' + esc(LBL.sector) + ' <b>' + esc(c.sector) + '</b></div>';
          if (c.address) popup += '<div class="popup-meta">' + esc(c.address) + '</div>';
          if (c.visitedByName) {
            popup += '<div class="popup-meta">' + esc(LBL.visitedBy) + ' <b>' + esc(c.visitedByName) + '</b>' +
              (c.visitedAt ? ' · ' + esc(new Date(c.visitedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })) : '') + '</div>';
            if (c.distanceMeters != null) {
              popup += '<div class="popup-meta">' + esc(LBL.distance) + ' <b>' + esc(fmtDist(c.distanceMeters)) + '</b></div>';
            }
          } else if (c.nearestSellerName) {
            popup += '<div class="popup-meta">' + esc(LBL.nearest) + ' <b>' + esc(c.nearestSellerName) + '</b> (' + esc(fmtDist(c.nearestSellerDistanceM)) + ')</div>';
          }
          popup += '<div class="popup-actions">' +
            '<a class="popup-btn popup-btn-maps" href="' + gmapsUrl + '" target="_blank" rel="noopener noreferrer">' + esc(LBL.openMaps) + '</a>' +
            (c.phone ? '<a class="popup-btn popup-btn-call" href="tel:' + esc(c.phone) + '">' + esc(LBL.call) + '</a>' : '') +
            '</div>';

          L.circleMarker(latlng, {
            renderer: canvasRenderer,
            radius: st.radius,
            color: st.stroke,
            weight: 1.5,
            fillColor: st.fill,
            fillOpacity: 0.92
          }).addTo(clientLayer).bindPopup(popup);
        }

        // 2. Render Sellers & Routes
        var routes = Array.isArray(state.routes) ? state.routes : [];
        for (var r = 0; r < routes.length; r++) {
          var route = routes[r];
          var pts = route.path;
          if (asOfMs) {
            pts = pts.filter(function (p) { return new Date(p.at).getTime() <= asOfMs; });
          }
          if (!pts || pts.length === 0) continue;

          var isFocused = !highlighted || highlighted === route.sellerCode;
          var color = route.color || "#2563eb";
          var latlngs = pts.map(function (p) { return [p.lat, p.lng]; });

          L.polyline(latlngs, {
            color: isFocused ? color : "#94a3b8",
            weight: isFocused ? 4.5 : 2,
            opacity: isFocused ? 0.92 : 0.35,
            dashArray: isFocused ? null : "4 6"
          }).addTo(routeLayer);

          for (var j = 0; j < pts.length; j++) {
            var p = pts[j];
            if (isFocused) allLatLngs.push([p.lat, p.lng]);
            if (p.type === "PING" && !isFocused) continue;
            L.circleMarker([p.lat, p.lng], {
              renderer: canvasRenderer,
              radius: p.type === "PING" ? 3 : 5.5,
              color: "#ffffff",
              weight: 1.5,
              fillColor: eventColor(p.status, p.type),
              fillOpacity: isFocused ? 0.95 : 0.4
            }).addTo(routeLayer).bindPopup(
              '<div class="popup-title">' + esc(route.sellerName || route.sellerCode) + '</div>' +
              '<div class="popup-meta"><b>' + esc(p.type) + '</b> · ' + esc(p.status) + (p.clientName ? ' · ' + esc(p.clientName) : '') + '</div>' +
              '<div class="popup-meta">' + esc(new Date(p.at).toLocaleString()) + '</div>' +
              '<div class="popup-meta">' + p.lat.toFixed(5) + ', ' + p.lng.toFixed(5) + '</div>'
            );
          }

          var latest = pts[pts.length - 1];
          if (state.showGeofences && isFocused) {
            L.circle([latest.lat, latest.lng], {
              radius: radiusM,
              color: color,
              weight: 1.5,
              dashArray: "4 4",
              fillColor: color,
              fillOpacity: 0.08,
              renderer: canvasRenderer
            }).addTo(geofenceLayer);
          }

          var shortLabel = esc(route.sellerCode) + (route.sellerName ? " · " + esc(route.sellerName).slice(0, 14) : "");
          var pulseHtml = route.isOnline ? '<span class="seller-pulse" style="background:' + color + '"></span>' : '';
          var badgeIcon = L.divIcon({
            className: "",
            html: '<div class="seller-badge-wrap" style="background:' + (isFocused ? color : "#64748b") + ';opacity:' + (isFocused ? "1" : "0.7") + '">' + pulseHtml + '<span>&#128666; ' + shortLabel + '</span></div>',
            iconSize: [0, 0],
            iconAnchor: [0, 0]
          });
          L.marker([latest.lat, latest.lng], { icon: badgeIcon, zIndexOffset: isFocused ? 900 : 200 })
            .addTo(sellerLayer)
            .bindPopup(
              '<div class="popup-title">' + esc(route.sellerName || route.sellerCode) + ' (' + esc(route.sellerCode) + ')</div>' +
              '<div class="popup-meta">' + esc(LBL.seller) + ' · ' + esc(latest.type) + ' · ' + esc(latest.status) + '</div>' +
              '<div class="popup-meta">' + esc(new Date(latest.at).toLocaleString()) + '</div>' +
              '<div class="popup-actions"><a class="popup-btn popup-btn-maps" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(latest.lat + "," + latest.lng) + '" target="_blank" rel="noopener noreferrer">' + esc(LBL.openMaps) + '</a></div>'
            );
        }

        if ((shouldFit || !hasAutoFitted) && allLatLngs.length > 0) {
          hasAutoFitted = true;
          map.fitBounds(L.latLngBounds(allLatLngs), { padding: [36, 36], maxZoom: 16 });
        }
      }

      var legend = L.control({ position: "bottomleft" });
      legend.onAdd = function () {
        var div = L.DomUtil.create("div", "fleet-legend");
        div.innerHTML =
          '<div class="fleet-legend-row"><i class="dot" style="background:#16a34a"></i><span>' + esc(LBL.visitedIn) + '</span></div>' +
          '<div class="fleet-legend-row"><i class="dot" style="background:#f97316"></i><span>' + esc(LBL.visitedOut) + '</span></div>' +
          '<div class="fleet-legend-row"><i class="dot" style="background:#e11d48"></i><span>' + esc(LBL.unvisited) + '</span></div>' +
          '<div class="fleet-legend-row"><i class="dot" style="background:#2563eb"></i><span>' + esc(LBL.seller) + '</span></div>';
        return div;
      };
      legend.addTo(map);

      window.addEventListener("message", function (event) {
        var d = event.data;
        if (!d || typeof d !== "object") return;
        if (d.type === "fleet-update" && d.payload) {
          renderState(d.payload, Boolean(d.shouldFit));
        } else if (d.type === "fleet-zoom") {
          if (d.delta > 0) map.zoomIn();
          else map.zoomOut();
        } else if (d.type === "fleet-fit") {
          if (lastState) renderState(lastState, true);
        } else if (d.type === "fleet-fly" && typeof d.lat === "number" && typeof d.lng === "number") {
          map.flyTo([d.lat, d.lng], d.zoom || 16, { animate: true, duration: 0.8 });
        }
      });

      try { window.parent.postMessage({ type: "fleet-map-ready" }, "*"); } catch (e) {}
    })();
  </script>
</body>
</html>`
}

export default function LiveReplayMap({
  routes,
  clients,
  radiusM,
  isAr,
  loading,
  focusClientCoords,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const [mapReady, setMapReady] = useState(false)
  const [selectedSellerCode, setSelectedSellerCode] = useState<string | null>(null)
  const [playing, setPlaying] = useState(false)
  const [playSpeed, setPlaySpeed] = useState<1 | 2 | 5 | 10>(2)
  const [asOf, setAsOf] = useState<string>("")
  const [mapLayer, setMapLayer] = useState<MapLayerId>("google_hybrid")
  const [showGeofences, setShowGeofences] = useState(true)
  const [showVisitedIn, setShowVisitedIn] = useState(true)
  const [showVisitedOut, setShowVisitedOut] = useState(true)
  const [showUnvisited, setShowUnvisited] = useState(true)
  const [sideTab, setSideTab] = useState<"sellers" | "clients">("sellers")
  const [clientFilterMode, setClientFilterMode] = useState<"ALL" | "UNVISITED" | "VISITED" | "OUTSIDE">("ALL")
  const [sideSearch, setSideSearch] = useState("")

  const staticHtml = useMemo(() => buildStaticMapShellHtml(isAr), [isAr])

  useEffect(() => {
    const onMessage = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === "fleet-map-ready") {
        setMapReady(true)
      }
    }
    window.addEventListener("message", onMessage)
    return () => window.removeEventListener("message", onMessage)
  }, [])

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
    setAsOf((prev) => (!prev || prev > range.last ? range.last : prev))
  }, [range])

  const asOfRef = useRef(asOf)
  asOfRef.current = asOf

  useEffect(() => {
    if (!playing || !range) return undefined
    const startMs = new Date(range.first).getTime()
    const endMs = new Date(range.last).getTime()
    const spanMs = Math.max(1000, endMs - startMs)
    let cursorMs = asOfRef.current ? new Date(asOfRef.current).getTime() : startMs
    if (cursorMs >= endMs) cursorMs = startMs
    const durationRealMs = Math.max(4000, 18000 / playSpeed)
    const stepRealMs = 150
    const stepSimMs = (spanMs / durationRealMs) * stepRealMs

    const timer = window.setInterval(() => {
      cursorMs += stepSimMs
      if (cursorMs >= endMs) {
        setAsOf(range.last)
        setPlaying(false)
        window.clearInterval(timer)
        return
      }
      setAsOf(new Date(cursorMs).toISOString())
    }, stepRealMs)
    return () => window.clearInterval(timer)
  }, [playing, range, playSpeed])

  const visibleClients = useMemo(() => {
    return clients.filter((c) => {
      if (c.status === "VISITED_INSIDE" && !showVisitedIn) return false
      if (c.status === "VISITED_OUTSIDE" && !showVisitedOut) return false
      if (c.status === "UNVISITED" && !showUnvisited) return false
      return true
    })
  }, [clients, showVisitedIn, showVisitedOut, showUnvisited])

  const nowMs = Date.now()
  const sellerCards = useMemo(() => {
    return routes
      .map((route, idx) => {
        const activity = classifySellerActivity(route.lastPing, nowMs)
        const outsideCount = route.route.filter((p) => p.geofence_status === "OUTSIDE").length
        const latest = route.route[route.route.length - 1]
        return {
          route,
          color: getSellerColor(route.sellerCode, idx),
          activity,
          outsideCount,
          latest,
        }
      })
      .sort((a, b) => {
        const rank = { ONLINE: 0, IDLE: 1, OFFLINE: 2 }
        if (rank[a.activity.status] !== rank[b.activity.status]) {
          return rank[a.activity.status] - rank[b.activity.status]
        }
        return b.route.totalDistanceKm - a.route.totalDistanceKm
      })
  }, [routes, nowMs])

  const mapPayload = useMemo(() => {
    return {
      mapLayer,
      radiusM,
      asOf,
      highlightedSellerCode: selectedSellerCode,
      showGeofences,
      clients: visibleClients,
      routes: sellerCards.map(({ route, color, activity }) => ({
        key: route.key,
        sellerCode: route.sellerCode,
        sellerName: route.sellerName,
        vehicleId: route.vehicleId,
        color,
        isOnline: activity.status === "ONLINE",
        path: route.route.map((ping) => ({
          lat: ping.latitude,
          lng: ping.longitude,
          at: ping.recorded_at,
          type: ping.event_type,
          status: ping.geofence_status ?? "UNKNOWN",
          clientName: ping.client_name ?? ping.client_code ?? null,
        })),
      })),
    }
  }, [mapLayer, radiusM, asOf, selectedSellerCode, showGeofences, visibleClients, sellerCards])

  const postToMap = useCallback((msg: Record<string, unknown>) => {
    try {
      iframeRef.current?.contentWindow?.postMessage(msg, "*")
    } catch {
      // ignore cross-frame init race
    }
  }, [])

  useEffect(() => {
    if (!mapReady) return
    postToMap({ type: "fleet-update", payload: mapPayload, shouldFit: false })
  }, [mapReady, mapPayload, postToMap])

  useEffect(() => {
    if (!mapReady || !focusClientCoords) return
    postToMap({
      type: "fleet-fly",
      lat: focusClientCoords.lat,
      lng: focusClientCoords.lng,
      zoom: 16,
    })
  }, [mapReady, focusClientCoords, postToMap])

  const flyTo = useCallback(
    (lat: number, lng: number, zoom = 16) => {
      postToMap({ type: "fleet-fly", lat, lng, zoom })
    },
    [postToMap]
  )

  const filteredSideClients = useMemo(() => {
    const q = sideSearch.trim().toLowerCase()
    return clients
      .filter((c) => {
        if (clientFilterMode === "UNVISITED" && c.status !== "UNVISITED") return false
        if (clientFilterMode === "VISITED" && c.status === "UNVISITED") return false
        if (clientFilterMode === "OUTSIDE" && c.status !== "VISITED_OUTSIDE") return false
        if (q) {
          const hay = `${c.code} ${c.name} ${c.sector} ${c.seller}`.toLowerCase()
          if (!hay.includes(q)) return false
        }
        return true
      })
      .slice(0, 120)
  }, [clients, clientFilterMode, sideSearch])

  const filteredSideSellers = useMemo(() => {
    const q = sideSearch.trim().toLowerCase()
    if (!q) return sellerCards
    return sellerCards.filter(({ route }) =>
      `${route.sellerCode} ${route.sellerName} ${route.agencyCode ?? ""}`.toLowerCase().includes(q)
    )
  }, [sellerCards, sideSearch])

  const selectedSellerCard = useMemo(
    () => sellerCards.find((s) => s.route.sellerCode === selectedSellerCode) ?? null,
    [sellerCards, selectedSellerCode]
  )

  const visitedInCount = useMemo(
    () => clients.filter((c) => c.status === "VISITED_INSIDE").length,
    [clients]
  )
  const visitedOutCount = useMemo(
    () => clients.filter((c) => c.status === "VISITED_OUTSIDE").length,
    [clients]
  )
  const unvisitedCount = useMemo(
    () => clients.filter((c) => c.status === "UNVISITED").length,
    [clients]
  )

  return (
    <div className="flex flex-col gap-3">
      {/* Top Map Toolbar: Seller Selector, Client Layer Toggles, Map Type, Zoom */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          value={selectedSellerCode ?? DEFAULT_SELLER_FALLBACK}
          onChange={(event) => {
            const val = event.target.value === DEFAULT_SELLER_FALLBACK ? null : event.target.value
            setSelectedSellerCode(val)
            if (val) {
              const found = sellerCards.find((s) => s.route.sellerCode === val)
              if (found?.latest) flyTo(found.latest.latitude, found.latest.longitude, 15)
            } else {
              postToMap({ type: "fleet-fit" })
            }
          }}
          className="h-9 min-w-0 flex-1 sm:flex-initial sm:min-w-[220px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800"
        >
          <option value={DEFAULT_SELLER_FALLBACK}>
            {isAr ? `جميع البائعين (${sellerCards.length})` : `Tous les vendeurs (${sellerCards.length})`}
          </option>
          {sellerCards.map(({ route }) => (
            <option key={route.key} value={route.sellerCode}>
              {route.sellerName || route.sellerCode} ({route.sellerCode}) ·{" "}
              {String(route.totalDistanceKm).replace(".", ",")} km · {route.eventCount}
            </option>
          ))}
        </select>

        {/* Client Presence Layer Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowVisitedIn((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition cursor-pointer ${
              showVisitedIn
                ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-slate-50 text-slate-400 line-through"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            <span>{isAr ? "مزارون" : "Visités"}</span>
            <span className="font-mono">({visitedInCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowVisitedOut((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition cursor-pointer ${
              showVisitedOut
                ? "border-orange-300 bg-orange-50 text-orange-800"
                : "border-slate-200 bg-slate-50 text-slate-400 line-through"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
            <span>{isAr ? "خارج النطاق" : "Hors zone"}</span>
            <span className="font-mono">({visitedOutCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowUnvisited((v) => !v)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11px] font-bold transition cursor-pointer ${
              showUnvisited
                ? "border-rose-300 bg-rose-50 text-rose-800"
                : "border-slate-200 bg-slate-50 text-slate-400 line-through"
            }`}
          >
            <span className="h-2.5 w-2.5 rounded-full bg-rose-600" />
            <span>{isAr ? "غير مزارين" : "Non visités"}</span>
            <span className="font-mono">({unvisitedCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowGeofences((v) => !v)}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-bold transition cursor-pointer ${
              showGeofences
                ? "border-sky-300 bg-sky-50 text-sky-800"
                : "border-slate-200 bg-white text-slate-500"
            }`}
            title={isAr ? `إظهار دائرة النطاق (${radiusM} متر)` : `Afficher les cercles geofence (${radiusM} m)`}
          >
            <Radar className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{radiusM}m</span>
          </button>
        </div>

        {/* Map Provider + Zoom Controls */}
        <div className="ms-auto flex flex-wrap items-center gap-1.5">
          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white p-0.5 text-[11px]">
            <Layers className="mx-1.5 h-3.5 w-3.5 text-slate-400 hidden sm:inline" />
            {(
              [
                { id: "google_hybrid", label: isAr ? "هجين" : "Hybride" },
                { id: "google_roadmap", label: isAr ? "طرق" : "Plan" },
                { id: "google_satellite", label: isAr ? "قمر صناعي" : "Satellite" },
                { id: "osm", label: "OSM" },
              ] as const
            ).map((layer) => (
              <button
                key={layer.id}
                type="button"
                onClick={() => setMapLayer(layer.id)}
                className={`rounded-md px-2 py-1 font-semibold transition cursor-pointer ${
                  mapLayer === layer.id
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {layer.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => postToMap({ type: "fleet-zoom", delta: -1 })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
            aria-label="Zoom out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => postToMap({ type: "fleet-zoom", delta: 1 })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
            aria-label="Zoom in"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => postToMap({ type: "fleet-fit" })}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
            title={isAr ? "احتواء جميع النقاط" : "Ajuster la vue"}
            aria-label="Fit bounds"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Replay Bar (when routes exist) */}
      {range && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isAr ? (playing ? "إيقاف" : "إعادة المسار") : playing ? "Pause" : "Replay"}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setPlaying(false)
              setAsOf(range.last)
            }}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isAr ? "مباشر" : "Direct"}</span>
          </button>

          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            {([1, 2, 5, 10] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setPlaySpeed(sp)}
                className={`rounded px-1.5 py-0.5 cursor-pointer ${
                  playSpeed === sp ? "bg-sky-600 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {sp}x
              </button>
            ))}
          </div>

          <input
            type="range"
            min={0}
            max={Math.max(1, new Date(range.last).getTime() - new Date(range.first).getTime())}
            value={Math.max(
              0,
              new Date(asOf || range.last).getTime() - new Date(range.first).getTime()
            )}
            onChange={(event) => {
              setPlaying(false)
              setAsOf(new Date(new Date(range.first).getTime() + Number(event.target.value)).toISOString())
            }}
            className="h-1.5 min-w-[140px] flex-1 accent-sky-600"
          />

          <span className="font-mono text-[11px] font-bold text-slate-700 shrink-0">
            {new Date(asOf || range.last).toLocaleString(isAr ? "ar-MA" : "fr-FR", {
              hour: "2-digit",
              minute: "2-digit",
              day: "2-digit",
              month: "2-digit",
            })}
          </span>
        </div>
      )}

      {/* Main Split Workspace: Interactive Map (left/top) + Live Sellers & Clients Panel (right/bottom) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-stretch">
        {/* Map Container */}
        <div className="xl:col-span-8 relative min-h-[400px] sm:min-h-[500px] xl:min-h-[560px] overflow-hidden rounded-xl border border-slate-300 bg-slate-100 shadow-inner">
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/65 backdrop-blur-[1px] text-sm font-semibold text-slate-700">
              {isAr ? "جارٍ تحديث الخريطة..." : "Actualisation de la carte…"}
            </div>
          )}
          <iframe
            ref={iframeRef}
            title="SALGES Fleet Live Map"
            srcDoc={staticHtml}
            className="h-full w-full min-h-[400px] sm:min-h-[500px] xl:min-h-[560px] border-0"
          />
          {!loading && routes.length === 0 && clients.length === 0 && (
            <div className="pointer-events-none absolute inset-x-4 bottom-12 z-10 mx-auto max-w-md rounded-lg border border-amber-200 bg-amber-50/95 px-3 py-2 text-center text-xs font-semibold text-amber-800 shadow-sm">
              {isAr
                ? "لا توجد نقاط GPS للبائعين أو الزبائن في هذا النطاق."
                : "Aucun point GPS vendeur ou client trouvé pour ces filtres."}
            </div>
          )}
        </div>

        {/* Side Command Panel: Live Sellers Roster & Client Presence Directory */}
        <div className="xl:col-span-4 flex flex-col rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden max-h-[560px]">
          {/* Panel Switcher */}
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 p-1 gap-1">
            <button
              type="button"
              onClick={() => setSideTab("sellers")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                sideTab === "sellers"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <Truck className="h-3.5 w-3.5" />
              <span>{isAr ? `البائعون (${sellerCards.length})` : `Vendeurs (${sellerCards.length})`}</span>
            </button>
            <button
              type="button"
              onClick={() => setSideTab("clients")}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-bold transition cursor-pointer ${
                sideTab === "clients"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:bg-white"
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>{isAr ? `الزبائن (${clients.length})` : `Clients (${clients.length})`}</span>
            </button>
          </div>

          {/* Search & Sub-filter */}
          <div className="p-2.5 border-b border-slate-100 space-y-2 bg-white">
            <div className="relative">
              <Search className={`absolute ${isAr ? "right-2.5" : "left-2.5"} top-2.5 h-3.5 w-3.5 text-slate-400`} />
              <input
                type="text"
                value={sideSearch}
                onChange={(e) => setSideSearch(e.target.value)}
                placeholder={
                  sideTab === "sellers"
                    ? isAr ? "بحث عن بائع..." : "Rechercher un vendeur…"
                    : isAr ? "بحث بالاسم، الرمز أو القطاع..." : "Nom, code ou secteur…"
                }
                className={`h-8 w-full rounded-lg border border-slate-200 bg-slate-50 ${
                  isAr ? "pr-8 pl-2.5" : "pl-8 pr-2.5"
                } text-xs focus:border-sky-500 focus:bg-white focus:outline-none`}
              />
            </div>

            {sideTab === "clients" && (
              <div className="grid grid-cols-4 gap-1 text-[10px] font-bold">
                {(
                  [
                    { id: "ALL", label: isAr ? "الكل" : "Tous" },
                    { id: "UNVISITED", label: isAr ? "غير مزار" : "Non visité" },
                    { id: "VISITED", label: isAr ? "مزار" : "Visité" },
                    { id: "OUTSIDE", label: isAr ? "خارج" : "Hors zone" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setClientFilterMode(f.id)}
                    className={`rounded-md py-1 transition cursor-pointer ${
                      clientFilterMode === f.id
                        ? "bg-sky-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Scrollable List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-2 space-y-1.5">
            {sideTab === "sellers" ? (
              filteredSideSellers.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400">
                  {isAr
                    ? "لا توجد تحركات مسجلة للبائعين في هذه الفترة."
                    : "Aucun déplacement vendeur enregistré sur cette période."}
                </div>
              ) : (
                filteredSideSellers.map(({ route, color, activity, outsideCount, latest }) => {
                  const isSelected = selectedSellerCode === route.sellerCode
                  return (
                    <div
                      key={route.key}
                      onClick={() => {
                        const next = isSelected ? null : route.sellerCode
                        setSelectedSellerCode(next)
                        if (next && latest) {
                          flyTo(latest.latitude, latest.longitude, 15)
                        } else {
                          postToMap({ type: "fleet-fit" })
                        }
                      }}
                      className={`rounded-xl border p-2.5 transition cursor-pointer ${
                        isSelected
                          ? "border-sky-400 bg-sky-50/70 shadow-xs"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-3 w-3 rounded-full shrink-0 ring-2 ring-white shadow-xs"
                            style={{ backgroundColor: color }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold text-slate-900 truncate">
                              {route.sellerName || route.sellerCode}
                            </div>
                            <div className="text-[10px] font-mono text-slate-500">
                              #{route.sellerCode} {route.agencyCode ? `· ${route.agencyCode}` : ""}
                            </div>
                          </div>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 ${
                            activity.status === "ONLINE"
                              ? "bg-emerald-100 text-emerald-800"
                              : activity.status === "IDLE"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          <Radio className={`h-2.5 w-2.5 ${activity.status === "ONLINE" ? "animate-pulse" : ""}`} />
                          {activity.status === "ONLINE"
                            ? isAr ? "مباشر" : "En ligne"
                            : activity.status === "IDLE"
                            ? isAr ? "متوقف" : "En pause"
                            : isAr ? "غير متصل" : "Hors ligne"}
                        </span>
                      </div>

                      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px]">
                        <div className="rounded-md bg-slate-100/80 px-1.5 py-1">
                          <div className="text-slate-500">{isAr ? "المسافة" : "Distance"}</div>
                          <div className="font-mono font-bold text-slate-900">{route.totalDistanceKm} km</div>
                        </div>
                        <div className="rounded-md bg-slate-100/80 px-1.5 py-1">
                          <div className="text-slate-500">{isAr ? "توقفات" : "Arrêts"}</div>
                          <div className="font-mono font-bold text-slate-900">{route.numStops}</div>
                        </div>
                        <div className="rounded-md bg-slate-100/80 px-1.5 py-1">
                          <div className="text-slate-500">{isAr ? "عمليات" : "Événem."}</div>
                          <div className="font-mono font-bold text-sky-700">{route.geofenceEvents}</div>
                        </div>
                      </div>

                      <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {activity.minutesAgo !== null
                            ? isAr
                              ? `آخر إشارة منذ ${activity.minutesAgo} د`
                              : `Dernier ping il y a ${activity.minutesAgo} min`
                            : "--"}
                        </span>
                        {outsideCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 font-bold text-rose-700">
                            <AlertTriangle className="h-2.5 w-2.5" />
                            {outsideCount} {isAr ? "خارج النطاق" : "hors zone"}
                          </span>
                        )}
                      </div>

                      {/* Chronological Movement Timeline when selected */}
                      {isSelected && selectedSellerCard && (
                        <div className="mt-2.5 border-t border-sky-200 pt-2 space-y-1 max-h-48 overflow-y-auto">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-sky-800 mb-1">
                            {isAr ? "سجل تحركات اليوم" : "Chronologie du parcours"}
                          </div>
                          {route.route
                            .filter((p) => p.event_type !== "PING" || route.route.length <= 25)
                            .slice(-20)
                            .reverse()
                            .map((ev) => (
                              <button
                                key={ev.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  flyTo(ev.latitude, ev.longitude, 17)
                                }}
                                className="w-full flex items-center justify-between gap-2 rounded-md bg-white px-2 py-1 text-[10px] hover:bg-sky-100/60 border border-slate-200/70 text-start cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-800">{ev.event_type}</span>
                                  {ev.client_name && (
                                    <span className="text-slate-600"> · {ev.client_name}</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span
                                    className={`h-2 w-2 rounded-full ${
                                      ev.geofence_status === "INSIDE"
                                        ? "bg-emerald-500"
                                        : ev.geofence_status === "OUTSIDE"
                                        ? "bg-rose-500"
                                        : "bg-slate-400"
                                    }`}
                                  />
                                  <span className="font-mono text-slate-500">
                                    {new Date(ev.recorded_at).toLocaleTimeString([], {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })}
                                  </span>
                                </div>
                              </button>
                            ))}
                        </div>
                      )}
                    </div>
                  )
                })
              )
            ) : filteredSideClients.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                {isAr ? "لا يوجد زبائن مطابقون للبحث." : "Aucun client correspondant."}
              </div>
            ) : (
              filteredSideClients.map((client) => (
                <div
                  key={client.id}
                  onClick={() => flyTo(client.latitude, client.longitude, 17)}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 hover:border-sky-300 hover:bg-sky-50/40 transition cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {client.status === "VISITED_INSIDE" ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        ) : client.status === "VISITED_OUTSIDE" ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-orange-500 shrink-0" />
                        ) : (
                          <Circle className="h-3 w-3 text-rose-500 fill-rose-500 shrink-0" />
                        )}
                        <span className="text-xs font-bold text-slate-900 truncate">{client.name}</span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-500 truncate">
                        #{client.code} · {client.sector}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {client.phone && (
                        <a
                          href={`tel:${client.phone}`}
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
                          title={client.phone}
                        >
                          <Phone className="h-3 w-3" />
                        </a>
                      )}
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                          `${client.latitude},${client.longitude}`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200"
                        title="Google Maps"
                      >
                        <Navigation className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px]">
                    {client.visitedByName ? (
                      <span
                        className={`font-semibold ${
                          client.status === "VISITED_OUTSIDE" ? "text-orange-700" : "text-emerald-700"
                        }`}
                      >
                        {isAr ? "زاره:" : "Par :"} {client.visitedByName}
                        {client.distanceMeters !== null
                          ? ` (${formatDistanceLabel(client.distanceMeters, isAr)})`
                          : ""}
                      </span>
                    ) : client.nearestSellerName ? (
                      <span className="text-slate-600">
                        {isAr ? "أقرب بائع:" : "Plus proche :"} <b>{client.nearestSellerName}</b> (
                        {formatDistanceLabel(client.nearestSellerDistanceM, isAr)})
                      </span>
                    ) : (
                      <span className="text-rose-600 font-semibold">
                        {isAr ? "لم تتم زيارته بعد" : "Non visité"}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 text-sky-700 font-semibold shrink-0">
                      <MapPin className="h-3 w-3" />
                      {isAr ? "عرض" : "Voir"}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
