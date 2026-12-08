import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Area } from '../api/types'
import { areaLabel, groupAreas } from '../api/areaLabel'
import { locate } from '../lib/location'

interface Props {
  areas: Area[]
  areaId: string | null
  onChange: (id: string) => void
  /** Shown in place of the area name while the list is still loading. */
  fallback: string
}

/** "G-11", "g 11" and "g11" all match the same sector. */
const squash = (text: string) => text.toLowerCase().replace(/[\s\-_.]/g, '')

function PinIcon() {
  return (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <path d="M10 18s6-5.6 6-10A6 6 0 0 0 4 8c0 4.4 6 10 6 10Z" fill="currentColor" />
      <circle cx="10" cy="8" r="2.3" fill="var(--fw-surface)" />
    </svg>
  )
}

/**
 * The place button in the top bar. It shows the chosen area and city in full and opens one panel
 * where people can pick a city, tap an area, or search all 500-odd areas by name.
 */
export function LocationPicker({ areas, areaId, onChange, fallback }: Props) {
  const { t } = useTranslation()
  const panelId = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [viewCity, setViewCity] = useState<string | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const defaultCity = t('atlas.defaultCity')
  const groups = useMemo(() => groupAreas(areas, defaultCity), [areas, defaultCity])
  const selected = areas.find((area) => area.id === areaId)
  const selectedCity = selected ? selected.city ?? defaultCity : groups[0]?.city ?? ''
  const shownCity = viewCity ?? selectedCity
  const shownGroup = groups.find((group) => group.city === shownCity)

  const needle = squash(query.trim())
  const results = useMemo(() => {
    if (!needle) return []
    return groups
      .map((group) => ({
        city: group.city,
        areas: squash(group.city).includes(needle)
          ? group.areas
          : group.areas.filter((area) => squash(area.name).includes(needle) || squash(areaLabel(area, t)).includes(needle)),
      }))
      .filter((group) => group.areas.length > 0)
  }, [groups, needle, t])

  function close(returnFocus = true) {
    setOpen(false)
    if (returnFocus) triggerRef.current?.focus()
  }

  function choose(id: string) {
    onChange(id)
    close()
  }

  function toggle() {
    if (open) return close(false)
    setQuery('')
    setViewCity(null)
    setOpen(true)
  }

  // Search gets focus on devices with a real keyboard; on phones that would throw up the keyboard.
  useEffect(() => {
    if (!open) return
    if (window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) searchRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [open])

  const chip = (area: Area) => (
    <li key={area.id}>
      <button
        type="button"
        className="fw-place-chip"
        aria-pressed={area.id === areaId}
        onClick={() => choose(area.id)}
      >
        {areaLabel(area, t)}
      </button>
    </li>
  )

  return (
    <div className="fw-place" ref={rootRef}>
      <button
        ref={triggerRef}
        type="button"
        className="fw-place-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        disabled={!areas.length}
        onClick={toggle}
      >
        <span className="fw-place-pin"><PinIcon /></span>
        <span className="fw-place-text">
          <span className="fw-place-area">{selected ? areaLabel(selected, t) : fallback}</span>
          {selected && selected.name !== selectedCity && <span className="fw-place-city">{selectedCity}</span>}
        </span>
        <span className="sr-only">{t('location.picker.open')}</span>
        <svg className="fw-place-chevron" viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
          <path d="m5.5 7.75 4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      <div
        id={panelId}
        className="fw-place-panel"
        role="dialog"
        aria-label={t('location.picker.title')}
        data-open={open ? 'true' : undefined}
        inert={!open}
      >
        <div className="fw-place-head">
          <label className="fw-place-search">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <path d="m13.2 13.2 3.3 3.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('location.picker.search')}
              aria-label={t('location.picker.search')}
              autoComplete="off"
              spellCheck={false}
            />
          </label>
          <button
            type="button"
            className="fw-place-locate"
            onClick={() => {
              locate()
              close()
            }}
          >
            <PinIcon />
            <span>{t('location.picker.useMine')}</span>
          </button>
        </div>

        {needle ? (
          <div className="fw-place-results">
            {results.length === 0 && <p className="fw-place-empty">{t('location.picker.empty', { query: query.trim() })}</p>}
            {results.map((group) => (
              <section key={group.city} aria-label={group.city}>
                <h3 className="fw-place-label">{group.city}</h3>
                <ul className="fw-place-grid">{group.areas.map(chip)}</ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="fw-place-body" data-single={groups.length < 2 ? 'true' : undefined}>
            {groups.length > 1 && <ul className="fw-place-cities" aria-label={t('location.picker.cities')}>
              {groups.map((group) => (
                <li key={group.city}>
                  <button
                    type="button"
                    className="fw-place-city-btn"
                    aria-pressed={group.city === shownCity}
                    onClick={() => setViewCity(group.city)}
                  >
                    <span>{group.city}</span>
                    <small>{group.areas.length}</small>
                  </button>
                </li>
              ))}
            </ul>}
            <section className="fw-place-areas" aria-label={shownCity}>
              <h3 className="fw-place-label">{t('location.picker.areasIn', { city: shownCity })}</h3>
              <ul className="fw-place-grid">{shownGroup?.areas.map(chip)}</ul>
            </section>
          </div>
        )}
      </div>
    </div>
  )
}
