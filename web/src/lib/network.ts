interface Connection {
  saveData?: boolean
  effectiveType?: string
}

/**
 * True on a 2G-class connection or when the user has asked the browser to save data. Pages use it to
 * skip what is only decoration (the landing terrain, the dashboard photo) and to stop fetching ahead.
 */
export function slowNetwork(): boolean {
  if (typeof navigator === 'undefined') return false
  const connection = (navigator as Navigator & { connection?: Connection }).connection
  return !!connection && (!!connection.saveData || /(^|-)2g$/.test(connection.effectiveType ?? ''))
}
