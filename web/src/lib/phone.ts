/** Returns a trimmed phone number when digits are present, or null for empty/placeholder values like "-". */
export function displayPhone(phone: string | null | undefined): string | null {
  if (!phone || !/\d/.test(phone)) return null
  return phone.trim()
}
