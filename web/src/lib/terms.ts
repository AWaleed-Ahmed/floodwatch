/** Version of the Terms of Service shown on /terms. It must match TermsOfService.CURRENT_VERSION in the API. */
export const TERMS_VERSION = '2026-12-09'

/** Areas residents can choose for email alerts: every monitored area is eligible. */
export function alertableAreas<T>(areas: T[]): T[] {
  return areas
}
