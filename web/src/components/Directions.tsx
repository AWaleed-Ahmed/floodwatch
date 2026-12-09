import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Shelter } from '../api/types'
import type { Point } from '../lib/location'

const isApple = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent)

/**
 * Route links from the user (when known) to the shelter. Without a starting point the map app uses the
 * phone's own location. Apple Maps comes first on Apple devices.
 */
export function directionLinks(shelter: Pick<Shelter, 'latitude' | 'longitude'>, from: Point | null, appleFirst: boolean) {
  const destination = `${shelter.latitude},${shelter.longitude}`
  const google = new URLSearchParams({ api: '1', destination, travelmode: 'driving' })
  const apple = new URLSearchParams({ daddr: destination, dirflg: 'd' })
  if (from) {
    google.set('origin', `${from.lat},${from.lon}`)
    apple.set('saddr', `${from.lat},${from.lon}`)
  }
  const links = [
    { key: 'google', label: 'shelters.googleMaps', href: 'https://www.google.com/maps/dir/?' + google },
    { key: 'apple', label: 'shelters.appleMaps', href: 'https://maps.apple.com/?' + apple },
  ]
  return appleFirst ? links.reverse() : links
}

/** One button that opens a short menu with Google Maps and Apple Maps (Apple first on Apple devices). */
export function DirectionsMenu({ shelter, from }: { shelter: Pick<Shelter, 'latitude' | 'longitude'>; from: Point | null }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === 'Escape' : !box.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  const links = directionLinks(shelter, from, isApple()).map((link) => ({ ...link, label: t(link.label) }))

  return (
    <div className="atlas-directions" ref={box}>
      <button type="button" className="atlas-directions-button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 2 18 10 10 18 2 10Z M7.5 12V9.5h4V8l2.5 2.25-2.5 2.25V11H9v1" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>
        {t('shelters.directions')}
      </button>
      {open && (
        <ul className="atlas-directions-menu">
          {links.map((link) => (
            <li key={link.key}>
              <a href={link.href} target="_blank" rel="noreferrer" onClick={() => setOpen(false)}>{link.label}</a>
            </li>
          ))}
          <li className="atlas-directions-note">{t('shelters.routeNote')}</li>
        </ul>
      )}
    </div>
  )
}

