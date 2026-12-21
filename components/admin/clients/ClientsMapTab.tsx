'use client'

import React from 'react'
import {
  MapPin,
  Check,
  ClipboardPaste,
  Navigation,
  Copy,
  ExternalLink,
  Compass,
  Eye,
  Layers,
  Globe,
} from 'lucide-react'
import { toast } from 'sonner'
import type { AdminClientsController } from '@/hooks/useAdminClientsController'
import {
  CITY_GPS_PRESETS,
  MAP_PROVIDERS_CONFIG,
  type MapZoomLevel,
} from '@/lib/clients/admin-clients-utils'

export function ClientsMapTab({ c }: { c: AdminClientsController }) {
  const clientHasGps = Boolean(c.selectedClient?.latitude && c.selectedClient?.longitude)
  const currentMapLat = parseFloat(c.formLatitude) || c.selectedClient?.latitude || 34.97213
  const currentMapLng = parseFloat(c.formLongitude) || c.selectedClient?.longitude || -3.15237
  const zoomNumeric =
    c.mapZoomLevel === 'magasin'
      ? 18
      : c.mapZoomLevel === 'proche'
        ? 16
        : c.mapZoomLevel === 'quartier'
          ? 14
          : 12

  const nearbyClients = c.filteredClients
    .filter((item) => item.id !== c.selectedClient?.id && item.latitude && item.longitude)
    .slice(0, 150)
    .map((item) => ({
      id: item.id,
      code: item.code,
      nom: item.nom,
      lat: item.latitude as number,
      lng: item.longitude as number,
      adresse: item.adresse || '',
      secteur: item.secteur || '',
    }))

  const nearbyClientsJson = JSON.stringify(nearbyClients)
  const initialClientJson = JSON.stringify({
    id: c.selectedClient?.id || '',
    code: c.selectedClient?.code || '999',
    nom: c.selectedClient?.nom || c.formNom || 'Client',
    lat: currentMapLat,
    lng: currentMapLng,
    hasGps: clientHasGps,
    adresse: c.selectedClient?.adresse || c.formAdresse || 'Adresse non renseignée',
    secteur: c.selectedClient?.secteur || c.formSecteur || 'Clients Camion',
  })

  const leafletMapHtml = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>SALGES Interactive Map</title>
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" crossorigin="" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" crossorigin=""></script>
  <style>
    html, body, #map {
      height: 100%;
      width: 100%;
      margin: 0;
      padding: 0;
      background: #e2e8f0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    .leaflet-popup-content-wrapper {
      border-radius: 6px;
      padding: 2px;
      box-shadow: 0 4px 15px rgba(0,0,0,0.3);
      border: 1px solid #0284c7;
    }
    .leaflet-popup-content {
      font-size: 11px;
      line-height: 1.4;
      margin: 8px 12px;
    }
    .custom-pin { display: flex; align-items: center; justify-content: center; }
    .pin-pulse {
      position: absolute;
      width: 28px;
      height: 28px;
      border-radius: 50%;
      background: rgba(220, 38, 38, 0.45);
      animation: pulse-ring 2s infinite;
      top: 16px;
      left: 3px;
    }
    @keyframes pulse-ring {
      0% { transform: scale(0.4); opacity: 1; }
      100% { transform: scale(2.2); opacity: 0; }
    }
    .badge-pos {
      display: inline-block;
      background: #0369a1;
      color: white;
      padding: 2px 6px;
      border-radius: 3px;
      font-size: 10px;
      font-family: monospace;
      font-weight: bold;
      margin-top: 4px;
    }
    .other-pin {
      background: #0284c7;
      color: #ffffff;
      padding: 1px 5px;
      border-radius: 3px;
      font-weight: bold;
      font-size: 9px;
      font-family: monospace;
      border: 1.5px solid #ffffff;
      box-shadow: 0 2px 4px rgba(0,0,0,0.35);
      white-space: nowrap;
      cursor: pointer;
      transition: transform 0.15s ease, background 0.15s ease;
    }
    .other-pin:hover { background: #0369a1; transform: scale(1.18); z-index: 9999 !important; }
    .bottom-hint {
      position: absolute;
      bottom: 8px;
      left: 10px;
      z-index: 1000;
      background: rgba(255,255,255,0.95);
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 4px 10px;
      font-size: 11px;
      color: #1e293b;
      box-shadow: 0 2px 6px rgba(0,0,0,0.15);
      pointer-events: none;
    }
    #no-gps-banner {
      display: none;
      position: absolute;
      top: 10px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 1000;
      background: #fef3c7;
      border: 1.5px solid #f59e0b;
      color: #92400e;
      border-radius: 6px;
      padding: 6px 14px;
      font-size: 11px;
      font-weight: bold;
      box-shadow: 0 4px 12px rgba(0,0,0,0.18);
      align-items: center;
      gap: 6px;
      animation: bounce 1s infinite alternate;
    }
    @keyframes bounce {
      0% { transform: translate(-50%, 0); }
      100% { transform: translate(-50%, -4px); }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <div id="no-gps-banner">
    <span>⚠️</span>
    <span id="no-gps-text">Position GPS non définie. Cliquez sur la carte pour positionner ce client.</span>
  </div>
  <div class="bottom-hint">
    📍 <b>Glissez le repère rouge</b> ou cliquez n'importe où pour ajuster la position. Les repères bleus sont les autres clients.
  </div>
  <script>
    var currentData = ${initialClientJson};
    var otherClients = ${nearbyClientsJson};
    var zoom = ${zoomNumeric};

    var map = L.map('map', {
      center: [currentData.lat, currentData.lng],
      zoom: zoom,
      zoomControl: true,
      attributionControl: true
    });

    var googleHybrid = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', { maxZoom: 22, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' });
    var googleRoadmap = L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', { maxZoom: 22, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' });
    var googleSat = L.tileLayer('https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}', { maxZoom: 22, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' });
    var googleTerrain = L.tileLayer('https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', { maxZoom: 22, subdomains: ['mt0', 'mt1', 'mt2', 'mt3'], attribution: '&copy; Google Maps' });
    var osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' });
    var esriSat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: '&copy; Esri World Imagery' });

    var baseLayers = {
      "🏙️ Google Hybride (Satellite + Rues)": googleHybrid,
      "🗺️ Google Maps (Plan Routier)": googleRoadmap,
      "🛰️ Google Satellite (Aérien)": googleSat,
      "⛰️ Google Relief (Terrain)": googleTerrain,
      "🌍 OpenStreetMap": osm,
      "🔭 Esri Satellite HD": esriSat
    };

    var currentProvider = '${c.mapProvider}';
    if (currentProvider === 'google_roadmap') googleRoadmap.addTo(map);
    else if (currentProvider === 'google_satellite') googleSat.addTo(map);
    else if (currentProvider === 'google_terrain') googleTerrain.addTo(map);
    else if (currentProvider === 'osm') osm.addTo(map);
    else if (currentProvider === 'esri_satellite') esriSat.addTo(map);
    else googleHybrid.addTo(map);

    L.control.layers(baseLayers, null, { position: 'topright' }).addTo(map);

    var svgPinHtml = '<div style="position:relative; width:34px; height:42px; transform:translate(-17px, -40px);">' +
      '<div class="pin-pulse"></div>' +
      '<svg viewBox="0 0 24 24" width="34" height="42" fill="none" style="filter: drop-shadow(0 3px 6px rgba(0,0,0,0.45));">' +
        '<path d="M12 0C7.58 0 4 3.58 4 8C4 13.54 11.05 21.36 11.35 21.69C11.7 22.08 12.3 22.08 12.65 21.69C12.95 21.36 20 13.54 20 8C20 3.58 16.42 0 12 0Z" fill="#dc2626" stroke="#ffffff" stroke-width="1.5"/>' +
        '<circle cx="12" cy="8" r="3.5" fill="#ffffff"/>' +
      '</svg>' +
    '</div>';

    var activePinIcon = L.divIcon({
      className: 'custom-pin',
      html: svgPinHtml,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
      popupAnchor: [0, -36]
    });

    function createPopupContent(cLat, cLng, nom, code, adresse, secteur) {
      return '<div style="font-size:12px; font-weight:bold; color:#0f172a;">' + nom + ' <span style="font-weight:normal; color:#64748b;">(#' + code + ')</span></div>' +
        '<div style="font-size:11px; color:#475569; margin-top:2px;">' + (adresse || 'Adresse non renseignée') + '</div>' +
        '<div style="font-size:10px; color:#64748b;">Secteur: ' + (secteur || 'Camion') + '</div>' +
        '<div class="badge-pos">GPS: [' + cLat.toFixed(5) + ', ' + cLng.toFixed(5) + ']</div>';
    }

    var activeMarker = null;
    if (currentData.hasGps || currentData.lat) {
      activeMarker = L.marker([currentData.lat, currentData.lng], { draggable: true, icon: activePinIcon }).addTo(map);
      activeMarker.bindPopup(createPopupContent(currentData.lat, currentData.lng, currentData.nom, currentData.code, currentData.adresse, currentData.secteur));
      if (currentData.hasGps) activeMarker.openPopup();
      activeMarker.on('dragend', function(e) {
        var p = e.target.getLatLng();
        notifyPositionChanged(p.lat, p.lng);
      });
    }

    if (!currentData.hasGps) {
      document.getElementById('no-gps-banner').style.display = 'flex';
      document.getElementById('no-gps-text').innerText = 'Client #' + currentData.code + ' ' + currentData.nom + ' : Aucune coordonnée GPS. Cliquez sur la carte pour positionner.';
    }

    var otherMarkersLayer = L.layerGroup().addTo(map);
    function renderOtherMarkers(list, skipId) {
      otherMarkersLayer.clearLayers();
      list.forEach(function(item) {
        if (item.id === skipId || !item.lat || !item.lng) return;
        var iconHtml = '<div class="other-pin">#' + item.code + '</div>';
        var oIcon = L.divIcon({ className: 'other-pin-container', html: iconHtml, iconSize: [0, 0], iconAnchor: [16, 10] });
        var m = L.marker([item.lat, item.lng], { icon: oIcon }).addTo(otherMarkersLayer);
        m.bindTooltip('<b>#' + item.code + ' ' + item.nom + '</b><br/>' + (item.adresse || item.secteur || ''), { direction: 'top' });
        m.on('click', function() {
          try { window.parent.postMessage({ type: 'SALGES_MAP_SELECT_CLIENT', clientId: item.id, clientCode: item.code }, '*'); } catch(e) {}
        });
      });
    }
    renderOtherMarkers(otherClients, currentData.id);

    function notifyPositionChanged(newLat, newLng) {
      if (activeMarker) {
        activeMarker.setLatLng([newLat, newLng]);
        activeMarker.setPopupContent(createPopupContent(newLat, newLng, currentData.nom, currentData.code, currentData.adresse, currentData.secteur)).openPopup();
      }
      document.getElementById('no-gps-banner').style.display = 'none';
      try { window.parent.postMessage({ type: 'SALGES_MAP_COORD_CHANGE', lat: newLat, lng: newLng }, '*'); } catch (err) {}
    }

    map.on('click', function(e) {
      if (!activeMarker) {
        activeMarker = L.marker([e.latlng.lat, e.latlng.lng], { draggable: true, icon: activePinIcon }).addTo(map);
        activeMarker.on('dragend', function(ev) { var p = ev.target.getLatLng(); notifyPositionChanged(p.lat, p.lng); });
      }
      notifyPositionChanged(e.latlng.lat, e.latlng.lng);
    });

    window.addEventListener('message', function(ev) {
      var d = ev.data;
      if (!d) return;
      if (d.type === 'SALGES_FOCUS_CLIENT') {
        currentData = d;
        renderOtherMarkers(otherClients, d.id);
        if (d.hasGps && typeof d.lat === 'number' && typeof d.lng === 'number' && !isNaN(d.lat) && !isNaN(d.lng)) {
          document.getElementById('no-gps-banner').style.display = 'none';
          if (!activeMarker) {
            activeMarker = L.marker([d.lat, d.lng], { draggable: true, icon: activePinIcon }).addTo(map);
            activeMarker.on('dragend', function(e) { var p = e.target.getLatLng(); notifyPositionChanged(p.lat, p.lng); });
          } else {
            activeMarker.setLatLng([d.lat, d.lng]);
          }
          activeMarker.setPopupContent(createPopupContent(d.lat, d.lng, d.nom, d.code, d.adresse, d.secteur)).openPopup();
          map.flyTo([d.lat, d.lng], 17, { animate: true, duration: 1.0 });
        } else {
          document.getElementById('no-gps-banner').style.display = 'flex';
          document.getElementById('no-gps-text').innerText = 'Client #' + d.code + ' ' + d.nom + ' : Aucune coordonnée GPS. Cliquez sur la carte pour positionner.';
        }
      }
    });
  </script>
</body>
</html>`

  return (
    <fieldset className="border border-[#a0bcd4] bg-[#f8fafc] p-2.5 rounded-xs space-y-2">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
          <legend className="px-1 text-xs font-bold text-slate-900">
            Localisation GPS : {c.selectedClient?.nom} (#{c.selectedClient?.code})
          </legend>
          {clientHasGps ? (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
              ✅ GPS Enregistré
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
              ⚠️ Sans GPS
            </span>
          )}
          <span className="text-[11px] text-slate-500 font-sans hidden sm:inline">
            {c.selectedClient?.adresse} — {c.selectedClient?.secteur}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-1 bg-white px-2 py-0.5 border border-slate-300 rounded font-mono text-[11px] shadow-2xs">
            <span className="text-slate-500 font-semibold">Lat:</span>
            <input
              type="text"
              value={c.formLatitude}
              onChange={(e) => c.setFormLatitude(e.target.value)}
              placeholder="35.xxxx"
              className="w-20 text-center font-bold text-sky-950 focus:outline-none"
              title="Latitude GPS"
            />
            <span className="text-slate-300">|</span>
            <span className="text-slate-500 font-semibold">Lng:</span>
            <input
              type="text"
              value={c.formLongitude}
              onChange={(e) => c.setFormLongitude(e.target.value)}
              placeholder="-2.xxxx"
              className="w-20 text-center font-bold text-sky-950 focus:outline-none"
              title="Longitude GPS"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              if (c.selectedClient && c.selectedId !== 'NEW') {
                const updated = c.clients.map((item) =>
                  item.id === c.selectedId
                    ? {
                        ...item,
                        latitude: parseFloat(c.formLatitude) || item.latitude,
                        longitude: parseFloat(c.formLongitude) || item.longitude,
                      }
                    : item
                )
                c.saveClientsToStorage(updated)
                toast.success(`Coordonnées GPS enregistrées pour ${c.selectedClient.nom} !`)
              }
            }}
            className="px-2.5 py-1 bg-[#0284c7] hover:bg-[#0369a1] text-white rounded text-[11px] font-bold shadow-xs active:scale-95 cursor-pointer flex items-center gap-1"
            title="Enregistrer ces coordonnées dans la fiche client"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Enregistrer GPS</span>
          </button>

          <button
            type="button"
            onClick={c.handleQuickPasteFromClipboard}
            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold shadow-xs active:scale-95 cursor-pointer flex items-center gap-1.5"
            title="Coller un lien Google Maps ou message WhatsApp depuis le presse-papier pour positionner ce client"
          >
            <ClipboardPaste className="w-3.5 h-3.5 text-emerald-100" />
            <span>Coller Lien GPS</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (c.selectedClient?.latitude && c.selectedClient?.longitude) {
                c.mapIframeRef.current?.contentWindow?.postMessage(
                  {
                    type: 'SALGES_FOCUS_CLIENT',
                    id: c.selectedClient.id,
                    code: c.selectedClient.code,
                    nom: c.selectedClient.nom,
                    lat: c.selectedClient.latitude,
                    lng: c.selectedClient.longitude,
                    hasGps: true,
                    adresse: c.selectedClient.adresse || '',
                    secteur: c.selectedClient.secteur || '',
                  },
                  '*'
                )
              } else {
                toast.info("Ce client n'a pas de coordonnées GPS enregistrées.")
              }
            }}
            className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-sky-800 rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer active:scale-95"
            title="Recentrer la carte sur ce client"
          >
            <Navigation className="w-3 h-3 text-sky-700" />
            <span>Recentrer</span>
          </button>

          <button
            type="button"
            onClick={c.handleCopyGpsCoords}
            className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 rounded text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
            title="Copier les coordonnées GPS dans le presse-papier"
          >
            <Copy className="w-3 h-3" />
            <span>Copier</span>
          </button>

          <button
            type="button"
            onClick={c.handleOpenGoogleMapsExternal}
            className="px-2 py-1 bg-[#e0f2fe] hover:bg-[#bae6fd] text-[#0369a1] border border-sky-300 rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
            title="Ouvrir la fiche de ce client directement sur Google Maps"
          >
            <ExternalLink className="w-3 h-3" />
            <span>Google Maps</span>
          </button>

          <button
            type="button"
            onClick={c.handleOpenGoogleSatellite}
            className="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
            title="Ouvrir la vue satellite haute résolution dans Google Maps"
          >
            <Compass className="w-3 h-3" />
            <span>Satellite</span>
          </button>

          <button
            type="button"
            onClick={c.handleOpenGoogleStreetView}
            className="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
            title="Ouvrir Google Street View à 360°"
          >
            <Eye className="w-3 h-3" />
            <span>Street View</span>
          </button>

          <button
            type="button"
            onClick={c.handleOpenGoogleNavigation}
            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[11px] font-bold flex items-center gap-1 shadow-xs cursor-pointer active:scale-95"
            title="Calculer l'itinéraire du camion de livraison vers ce client"
          >
            <Navigation className="w-3 h-3" />
            <span>Itinéraire Camion</span>
          </button>
        </div>
      </div>

      {/* Sub-toolbar 1: Map Provider & Zoom Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-2 py-1.5 bg-[#f1f5f9] rounded border border-slate-300 text-xs">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-bold text-slate-800 flex items-center gap-1">
            <Layers className="w-3.5 h-3.5 text-sky-700" />
            <span>Type de Carte :</span>
          </span>

          {MAP_PROVIDERS_CONFIG.map((prov) => {
            const isActive = c.mapProvider === prov.id
            return (
              <button
                key={prov.id}
                type="button"
                onClick={() => c.setMapProvider(prov.id)}
                title={prov.desc}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition flex items-center gap-1.5 cursor-pointer shadow-2xs ${
                  isActive
                    ? 'bg-[#0284c7] text-white border border-[#0369a1] shadow-xs scale-102'
                    : 'bg-white hover:bg-sky-50 text-slate-700 border border-slate-300'
                }`}
              >
                <span>{prov.icon}</span>
                <span>{prov.label}</span>
                <span
                  className={`text-[9px] px-1 py-0.2 rounded font-normal ${
                    isActive ? 'bg-sky-900/40 text-sky-100' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {prov.badge}
                </span>
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1 text-[11px]">
          <span className="text-slate-600 font-semibold">Échelle :</span>
          {(
            [
              { id: 'magasin', label: 'Magasin (x18)' },
              { id: 'proche', label: 'Proche (x16)' },
              { id: 'quartier', label: 'Quartier (x14)' },
              { id: 'ville', label: 'Secteur (x12)' },
            ] as Array<{ id: MapZoomLevel; label: string }>
          ).map((z) => (
            <button
              key={z.id}
              type="button"
              onClick={() => c.setMapZoomLevel(z.id)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold transition cursor-pointer border ${
                c.mapZoomLevel === z.id
                  ? 'bg-[#0284c7] text-white border-[#0284c7] shadow-2xs font-bold'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sub-toolbar 2: Quick City Presets */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 px-2 py-1 bg-white rounded border border-slate-200 text-[11px]">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-slate-600 font-semibold flex items-center gap-1">
            <Globe className="w-3 h-3 text-slate-500" />
            <span>Repères Rapides (Région Nador & Oriental) :</span>
          </span>
          {CITY_GPS_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => c.handleApplyCityPreset(p)}
              className="px-1.5 py-0.5 bg-slate-50 hover:bg-sky-50 hover:border-sky-300 border border-slate-300 rounded text-[10px] text-slate-700 font-medium cursor-pointer transition"
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="text-[10px] text-slate-500">
          <span className="mr-2">
            📍 <b>{nearbyClients.length + (clientHasGps ? 1 : 0)}</b> clients géolocalisés affichés
          </span>
          Fournisseur :{' '}
          <b className="text-sky-800">
            {MAP_PROVIDERS_CONFIG.find((p) => p.id === c.mapProvider)?.label}
          </b>
        </div>
      </div>

      {/* Live Interactive Map */}
      <div className="relative w-full h-[450px] bg-[#f2efe9] border border-slate-300 overflow-hidden rounded-xs shadow-inner">
        <iframe
          ref={c.mapIframeRef}
          key={`${c.mapProvider}-${c.mapZoomLevel}`}
          title="Carte Interactive Client SALGES"
          srcDoc={leafletMapHtml}
          className="w-full h-full border-0 select-auto"
        />

        <div className="absolute top-2 left-2 bg-white/95 backdrop-blur-xs border border-slate-400 rounded-sm px-2.5 py-1.5 shadow-md max-w-sm pointer-events-none z-10">
          <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 animate-pulse inline-block" />
            <span>{c.selectedClient?.nom}</span>
            <span className="text-slate-500 font-normal">({c.selectedClient?.code})</span>
          </div>
          <div className="text-[10px] text-slate-600 mt-0.5 leading-tight">
            {c.selectedClient?.adresse} — {c.selectedClient?.secteur}
          </div>
          <div className="text-[10px] font-mono text-sky-800 font-bold mt-0.5 flex items-center justify-between gap-3">
            <span>
              GPS:{' '}
              {clientHasGps
                ? `[${currentMapLat.toFixed(5)}, ${currentMapLng.toFixed(5)}]`
                : 'Non défini'}
            </span>
            <span className="text-[9px] font-sans text-emerald-700 font-semibold bg-emerald-50 px-1 rounded border border-emerald-200">
              {MAP_PROVIDERS_CONFIG.find((p) => p.id === c.mapProvider)?.label}
            </span>
          </div>
        </div>

        <div className="absolute bottom-1 right-2 bg-white/95 border border-slate-300 rounded px-2.5 py-0.5 text-[10px] text-slate-600 flex items-center gap-2.5 shadow-xs z-10">
          <span className="font-semibold text-slate-700">SALGES Cartographie Live</span>
          <span className="text-slate-300">|</span>
          <button
            type="button"
            onClick={c.handleOpenGoogleMapsExternal}
            className="text-sky-700 hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
          >
            <ExternalLink className="w-2.5 h-2.5" />
            <span>Google Maps Plein Écran</span>
          </button>
        </div>
      </div>
    </fieldset>
  )
}

export default ClientsMapTab
