/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string
  readonly VITE_OSM_TILE_URL: string
  readonly VITE_OSM_ATTRIBUTION: string
  readonly VITE_PMD_FFD_URL: string
  readonly VITE_ALERT_POLL_SECONDS: string
  readonly VITE_DEMO_LOCATION?: string
}
