import { apiClient } from '@/shared/utils/apiClient'
import { API_CONFIG } from '@/shared/config/api.config'
import type { ApiResponse } from '@/shared/types/api.types'

export interface Office {
  id: number
  provinceId: number | null
  name: string
  city: string | null
  region: string | null
  address: string
  mapUrl: string | null
  latitude: string | null
  longitude: string | null
  coordinates: { lat: string | null; lng: string | null }
  manager: {
    name: string | null
    title: string | null
    mobile: string | null
    email: string | null
  }
  isHeadquarter: boolean
  isActive: boolean
}

export const officeService = {
  async getActiveOffices(signal?: AbortSignal): Promise<Office[]> {
    const response = await apiClient.get<ApiResponse<Office[]>>(
      API_CONFIG.OFFICES.ACTIVE,
      { skipAuth: true, cache: 'no-store', signal }
    )
    if (!response.ok) throw new Error('Could not load offices')

    const result = await response.json()
    if (result.success === false || !Array.isArray(result.data)) {
      throw new Error('Invalid offices response')
    }
    return result.data
  },
}

export function getOfficeMapQuery(office: Office): string {
  const rawLatitude = office.coordinates?.lat ?? office.latitude
  const rawLongitude = office.coordinates?.lng ?? office.longitude
  if (rawLatitude?.trim() && rawLongitude?.trim()) {
    const latitude = Number(rawLatitude)
    const longitude = Number(rawLongitude)
    if (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    ) {
      return `${latitude},${longitude}`
    }
  }
  return office.address?.trim() || ''
}

function parseSavedMapsUrl(value: string | null): URL | null {
  if (!value) return null

  try {
    const url = new URL(value)
    const mapsHost = /^maps\.google\.(?:com|com\.vn)$/.test(url.hostname)
    const sharedMapsPath = /^(?:www\.)?google\.(?:com|com\.vn)$/.test(url.hostname) &&
      (url.pathname === '/maps' || url.pathname.startsWith('/maps/'))
    return url.protocol === 'https:' && (mapsHost || sharedMapsPath) ? url : null
  } catch {
    return null
  }
}

export function getOfficeMapLinks(office: Office) {
  const savedUrl = parseSavedMapsUrl(office.mapUrl)
  const query = encodeURIComponent(getOfficeMapQuery(office))

  // A saved place link contains the listing identifier used by the map's place card.
  const placeHex = savedUrl?.pathname.match(/!1s0x[\da-f]+:(0x[\da-f]{1,16})(?=[!/]|$)/i)?.[1]
  const savedCid = savedUrl?.searchParams.get('cid')
  const cid = placeHex ? BigInt(placeHex).toString() : savedCid
  const embedTarget = cid && /^\d+$/.test(cid) ? `cid=${cid}` : query && `q=${query}`

  return {
    embedUrl: embedTarget ? `https://maps.google.com/maps?${embedTarget}&z=16&output=embed` : '',
    placeUrl: savedUrl?.href ?? (query ? `https://www.google.com/maps/search/?api=1&query=${query}` : ''),
  }
}
