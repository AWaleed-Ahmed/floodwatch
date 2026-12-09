/** Version of the Terms of Service shown on /terms. It must match TermsOfService.CURRENT_VERSION in the API. */
export const TERMS_VERSION = '2026-12-09'

/** Areas residents can choose for email alerts: Islamabad sectors only, since other cities are experimental. */
export function alertableAreas<T extends { experimental?: boolean | null }>(areas: T[]): T[] {
  return areas.filter((area) => !area.experimental)
}
