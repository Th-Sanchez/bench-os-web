'use client';

import React, { useEffect, useRef } from 'react';
import 'leaflet/dist/leaflet.css';
import type {
  CustomerGeoPoint,
  CustomerNeighborhoodSummary,
  WorkshopLocation,
} from '@/lib/types/api';
import { maskPhoneBR } from '@/lib/utils/masks';

interface CustomerOriginsMapProps {
  points: CustomerGeoPoint[];
  neighborhoods: CustomerNeighborhoodSummary[];
  workshop: WorkshopLocation | null;
  focusedRegion: { lat: number; lng: number; label: string } | null;
  locale: 'pt-BR' | 'en';
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function CustomerOriginsMap({
  points,
  neighborhoods,
  workshop,
  focusedRegion,
  locale,
}: CustomerOriginsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('leaflet').Map | null>(null);
  const layerGroupRef = useRef<import('leaflet').LayerGroup | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function initOrUpdateMap() {
      if (!containerRef.current) return;
      const L = await import('leaflet');
      if (cancelled || !containerRef.current) return;

      if (!mapRef.current) {
        const map = L.map(containerRef.current, {
          center: [-14.235, -51.9253], // Brazil fallback center
          zoom: 4,
          scrollWheelZoom: true,
        });

        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
          maxZoom: 19,
        }).addTo(map);

        mapRef.current = map;
        layerGroupRef.current = L.layerGroup().addTo(map);
      }

      const map = mapRef.current;
      const group = layerGroupRef.current!;
      group.clearLayers();

      const boundsLatLngs: [number, number][] = [];

      // Plot proportional neighborhood heat circles underneath
      for (const n of neighborhoods) {
        if (n.centerLat == null || n.centerLng == null) continue;
        const radius = Math.min(34, Math.max(12, 10 + Math.sqrt(n.customerCount) * 6));
        const circle = L.circleMarker([n.centerLat, n.centerLng], {
          radius,
          color: '#1D4ED8',
          weight: 2,
          fillColor: '#3B82F6',
          fillOpacity: 0.24,
        });
        const cityStr = [n.city, n.state].filter(Boolean).join(' - ');
        circle.bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:150px">
            <div style="font-weight:700;font-size:13px;color:#0F172A">${escapeHtml(n.neighborhood)}</div>
            ${cityStr ? `<div style="font-size:11px;color:#64748B">${escapeHtml(cityStr)}</div>` : ''}
            <div style="margin-top:6px;font-size:12px;font-weight:600;color:#1D4ED8">
              ${n.customerCount} ${
                locale === 'en'
                  ? n.customerCount === 1
                    ? 'customer'
                    : 'customers'
                  : n.customerCount === 1
                    ? 'cliente'
                    : 'clientes'
              } (${n.sharePercent.toFixed(1)}%)
            </div>
          </div>`
        );
        circle.addTo(group);
        boundsLatLngs.push([n.centerLat, n.centerLng]);
      }

      // Plot individual customer pins (tiny jitter if multiple share exact neighborhood centroid)
      const coordBuckets = new Map<string, number>();
      for (const pt of points) {
        const key = `${pt.latitude.toFixed(4)},${pt.longitude.toFixed(4)}`;
        const dupIdx = coordBuckets.get(key) ?? 0;
        coordBuckets.set(key, dupIdx + 1);

        let lat = pt.latitude;
        let lng = pt.longitude;
        if (dupIdx > 0) {
          const angle = dupIdx * 2.39996; // golden angle spiral
          const spread = 0.00055 * Math.sqrt(dupIdx);
          lat += Math.cos(angle) * spread;
          lng += Math.sin(angle) * spread;
        }

        const pin = L.circleMarker([lat, lng], {
          radius: 6,
          color: '#FFFFFF',
          weight: 2,
          fillColor: '#2563EB',
          fillOpacity: 0.95,
        });
        pin.bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:165px">
            <div style="font-weight:700;font-size:13px;color:#0F172A">${escapeHtml(pt.customerName)}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px">${escapeHtml(maskPhoneBR(pt.phone))}</div>
            ${
              pt.formattedAddress
                ? `<div style="font-size:11px;color:#64748B;margin-top:4px">${escapeHtml(pt.formattedAddress)}</div>`
                : ''
            }
            <a href="/customers/${encodeURIComponent(pt.customerId)}" style="display:inline-block;margin-top:6px;font-size:11px;font-weight:600;color:#2563EB;text-decoration:none">
              ${locale === 'en' ? 'Open profile →' : 'Abrir ficha →'}
            </a>
          </div>`
        );
        pin.addTo(group);
        boundsLatLngs.push([lat, lng]);
      }

      // Plot highlighted Workshop reference marker on top of everything
      if (workshop?.latitude != null && workshop?.longitude != null) {
        const workshopIcon = L.divIcon({
          className: '',
          iconSize: [36, 44],
          iconAnchor: [18, 42],
          popupAnchor: [0, -38],
          html: `<div style="position:relative;width:36px;height:44px;display:flex;align-items:flex-start;justify-content:center;">
            <div style="width:34px;height:34px;border-radius:9999px;background:linear-gradient(135deg,#F97316,#EA580C);border:3px solid #FFFFFF;box-shadow:0 4px 12px rgba(234,88,12,0.45);display:flex;align-items:center;justify-content:center;color:#FFFFFF;">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/>
                <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>
                <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/>
                <path d="M2 7h20"/>
                <path d="M22 7v3a2 2 0 0 1-2 2a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7"/>
              </svg>
            </div>
            <div style="position:absolute;bottom:2px;left:50%;transform:translateX(-50%);width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid #EA580C;"></div>
          </div>`,
        });

        const workshopMarker = L.marker([workshop.latitude, workshop.longitude], {
          icon: workshopIcon,
          zIndexOffset: 1000,
        });

        workshopMarker.bindTooltip(
          locale === 'en' ? `Workshop: ${workshop.name}` : `Oficina: ${workshop.name}`,
          { direction: 'top', offset: [0, -36] }
        );
        workshopMarker.bindPopup(
          `<div style="font-family:system-ui,sans-serif;min-width:175px">
            <span style="display:inline-block;padding:2px 7px;border-radius:9999px;background:#FFEDD5;color:#C2410C;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em">
              ${locale === 'en' ? 'Your Workshop' : 'Sua Oficina'}
            </span>
            <div style="font-weight:700;font-size:13px;color:#0F172A;margin-top:5px">${escapeHtml(workshop.name)}</div>
            ${
              workshop.address
                ? `<div style="font-size:11px;color:#64748B;margin-top:3px">${escapeHtml(workshop.address)}</div>`
                : ''
            }
          </div>`
        );
        workshopMarker.addTo(group);
        boundsLatLngs.push([workshop.latitude, workshop.longitude]);
      }

      if (boundsLatLngs.length === 1) {
        map.setView(boundsLatLngs[0], 14, { animate: false });
      } else if (boundsLatLngs.length > 1) {
        map.fitBounds(L.latLngBounds(boundsLatLngs), { padding: [36, 36], maxZoom: 15 });
      }
    }

    void initOrUpdateMap();
    return () => {
      cancelled = true;
    };
  }, [points, neighborhoods, workshop, locale]);

  useEffect(() => {
    if (!focusedRegion || !mapRef.current) return;
    mapRef.current.flyTo([focusedRegion.lat, focusedRegion.lng], 14, { duration: 0.7 });
  }, [focusedRegion]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="h-[420px] w-full rounded-xl border border-slate-200 bg-slate-100 overflow-hidden z-0"
    />
  );
}
