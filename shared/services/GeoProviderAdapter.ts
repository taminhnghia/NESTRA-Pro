import { validateExternalHttpsUrl } from "../cloudCore.ts";

/**
 * NESTRA SMART MAP V3.2 — Configurable Geocoding & Routing Provider Adapter (SMP 13 — Phase 14).
 * STRICT HONESTY RULE: Never fabricates road routes, ETA durations, or fake geocoded coordinates
 * when external provider URLs/keys are unconfigured.
 */

export interface GeoResult<T> {
  ok: boolean;
  mode: "LIVE_PROVIDER" | "NOT_CONFIGURED" | "ERROR";
  data?: T;
  fallbackNote?: string;
}

export async function geocodeAddressServer(address: string): Promise<GeoResult<{ lat: number; lng: number; provider: string }>> {
  const endpoint = process.env.MAP_GEOCODING_URL?.trim() || "";
  const apiKey = process.env.MAP_PROVIDER_API_KEY?.trim() || "";
  if (!endpoint || !apiKey) {
    return {
      ok: false,
      mode: "NOT_CONFIGURED",
      fallbackNote: "Geocoding chưa cấu hình — người vận hành nhập hoặc kéo ghim tọa độ thủ công.",
    };
  }
  const urlCheck = validateExternalHttpsUrl(endpoint);
  if (!urlCheck.ok) {
    return { ok: false, mode: "ERROR", fallbackNote: `Blocked geocoding URL: ${urlCheck.reason}` };
  }

  try {
    const url = new URL(endpoint);
    url.searchParams.set("address", address);
    url.searchParams.set("key", apiKey);
    const res = await fetch(url.toString());
    if (!res.ok) return { ok: false, mode: "ERROR", fallbackNote: `HTTP ${res.status}` };
    const json = (await res.json()) as { lat?: number; lng?: number };
    if (typeof json.lat !== "number" || typeof json.lng !== "number") {
      return { ok: false, mode: "ERROR", fallbackNote: "Provider response missing valid lat/lng." };
    }
    return { ok: true, mode: "LIVE_PROVIDER", data: { lat: json.lat, lng: json.lng, provider: urlCheck.parsedHost || "configured" } };
  } catch (err) {
    return { ok: false, mode: "ERROR", fallbackNote: err instanceof Error ? err.message : "GEOCODE_FAILED" };
  }
}

export async function calculateRoadRouteServer(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<GeoResult<{ distanceMeters: number; durationSeconds: number; attribution: string }>> {
  const endpoint = process.env.MAP_ROUTING_URL?.trim() || "";
  const apiKey = process.env.MAP_PROVIDER_API_KEY?.trim() || "";
  if (!endpoint || !apiKey) {
    return {
      ok: false,
      mode: "NOT_CONFIGURED",
      fallbackNote: "Routing đường bộ chưa cấu hình — KHÔNG tự bịa thời gian di chuyển. Chỉ dùng khoảng cách chim bay Haversine nếu hiển thị.",
    };
  }
  const urlCheck = validateExternalHttpsUrl(endpoint);
  if (!urlCheck.ok) {
    return { ok: false, mode: "ERROR", fallbackNote: `Blocked routing URL: ${urlCheck.reason}` };
  }

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to }),
    });
    if (!res.ok) return { ok: false, mode: "ERROR", fallbackNote: `HTTP ${res.status}` };
    const json = (await res.json()) as { distanceMeters?: number; durationSeconds?: number; attribution?: string };
    if (typeof json.distanceMeters !== "number" || typeof json.durationSeconds !== "number") {
      return { ok: false, mode: "ERROR", fallbackNote: "Routing response incomplete." };
    }
    return {
      ok: true,
      mode: "LIVE_PROVIDER",
      data: {
        distanceMeters: json.distanceMeters,
        durationSeconds: json.durationSeconds,
        attribution: json.attribution || urlCheck.parsedHost || "configured",
      },
    };
  } catch (err) {
    return { ok: false, mode: "ERROR", fallbackNote: err instanceof Error ? err.message : "ROUTING_FAILED" };
  }
}
