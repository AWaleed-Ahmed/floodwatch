import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Area } from '../api/types'
import { areaLabel, groupAreas } from '../api/areaLabel'

interface Props {
  areas: Area[]
  areaId: string | null
  onChange: (id: string) => void
  placeholder?: string
}

interface CityAreaPickerProps extends Props {
  className?: string
  hideLabels?: boolean
}

export function SelectChevron() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="m5.5 7.75 4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function AreaPicker({ areas, areaId, onChange, placeholder }: Props) {
  const { t } = useTranslation()
  const groups = groupAreas(areas, t('atlas.defaultCity'))
  return (
    <label className="atlas-area-control">
      <span>{t('common.area')}</span>
      <span className="atlas-select">
        <select
          value={areaId ?? ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={!areas.length}
        >
          {!areas.length && <option value="">{placeholder ?? '—'}</option>}
          {areas.length > 0 && placeholder && !areaId && <option value="">{placeholder}</option>}
          {groups.map((group) => (
            <optgroup key={group.city} label={group.city}>
              {group.areas.map((area) => (
                <option key={area.id} value={area.id}>{areaLabel(area, t)}</option>
              ))}
            </optgroup>
          ))}
        </select>
        <SelectChevron />
      </span>
    </label>
  )
}

interface SearchableOption {
  value: string
  label: string
  aliases?: string[]
  meta?: string
}

interface SearchableSelectProps {
  label: string
  hideLabel?: boolean
  options: SearchableOption[]
  value: string
  placeholder?: string
  searchPlaceholder: string
  emptyLabel: string
  clearSearchLabel: string
  disabled?: boolean
  alignEnd?: boolean
  onChange: (value: string) => void
}

function normalizeSearch(text: string) {
  return text.trim().toLowerCase().replace(/[\s_-]+/g, '')
}

function matchRank(option: SearchableOption, raw: string, compact: string): number | null {
  let best: number | null = null
  for (const term of [option.label, ...(option.aliases ?? [])]) {
    const lower = term.toLowerCase()
    const normalized = compact.length > 0 ? normalizeSearch(term) : ''
    let rank: number | null = null
    if (lower === raw || (compact.length > 0 && normalized === compact)) {
      rank = 0
    } else if (lower.startsWith(raw) || (compact.length > 0 && normalized.startsWith(compact))) {
      rank = 1
    } else if (lower.split(/[\s\-/,()]+/).some((word) => word.startsWith(raw))) {
      rank = 2
    } else if (lower.includes(raw) || (compact.length > 0 && normalized.includes(compact))) {
      rank = 3
    }
    if (rank !== null && (best === null || rank < best)) best = rank
  }
  return best
}

function SearchableSelect({
  label,
  hideLabel = false,
  options,
  value,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  clearSearchLabel,
  disabled = false,
  alignEnd = false,
  onChange,
}: SearchableSelectProps) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const listboxId = useId()

  const filtered = useMemo(() => {
    const raw = query.trim().toLowerCase()
    if (!raw) return options
    const compact = normalizeSearch(query)
    return options
      .map((option, index) => ({ option, index, rank: matchRank(option, raw, compact) }))
      .filter((entry): entry is { option: SearchableOption; index: number; rank: number } => entry.rank !== null)
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map((entry) => entry.option)
  }, [options, query])

  const clampedActiveIndex = filtered.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), filtered.length - 1)
  const selectedOption = options.find((option) => option.value === value)
  const displayText = selectedOption?.label ?? (value || placeholder || '—')

  useEffect(() => {
    if (!open) return
    searchRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [open])

  useEffect(() => {
    if (!open || clampedActiveIndex < 0) return
    optionRefs.current[clampedActiveIndex]?.scrollIntoView?.({ block: 'nearest' })
  }, [open, clampedActiveIndex])

  const openMenu = () => {
    if (disabled) return
    const selectedIdx = options.findIndex((option) => option.value === value)
    setQuery('')
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : 0)
    setOpen(true)
  }

  const closeMenu = (returnFocus = false) => {
    setOpen(false)
    setQuery('')
    if (returnFocus) triggerRef.current?.focus()
  }

  const selectOption = (nextValue: string) => {
    closeMenu(true)
    if (nextValue !== value) onChange(nextValue)
  }

  return (
    <div className="atlas-area-control">
      {!hideLabel && <span>{label}</span>}
      <div
        ref={containerRef}
        className="fw-picker"
        data-open={open ? 'true' : undefined}
        data-align={alignEnd ? 'end' : undefined}
      >
        <button
          ref={triggerRef}
          type="button"
          role="combobox"
          className="fw-picker-trigger"
          aria-label={label}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          disabled={disabled}
          onClick={() => (open ? closeMenu() : openMenu())}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault()
              if (!open) openMenu()
            } else if (event.key === 'Escape' && open) {
              event.preventDefault()
              closeMenu()
            }
          }}
        >
          <span className="fw-picker-value">{displayText}</span>
          <span className="fw-picker-chevron">
            <SelectChevron />
          </span>
        </button>

        {open && (
          <div className="fw-picker-menu">
            <div className="fw-picker-search">
              <svg className="fw-picker-search-icon" viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
                <circle cx="8.75" cy="8.75" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
                <path d="m12.8 12.8 3.7 3.7" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
              </svg>
              <input
                ref={searchRef}
                type="text"
                role="searchbox"
                className="fw-picker-search-input"
                aria-label={searchPlaceholder}
                placeholder={searchPlaceholder}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value)
                  setActiveIndex(0)
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown') {
                    event.preventDefault()
                    if (filtered.length > 0) setActiveIndex((clampedActiveIndex + 1) % filtered.length)
                  } else if (event.key === 'ArrowUp') {
                    event.preventDefault()
                    if (filtered.length > 0) setActiveIndex((clampedActiveIndex - 1 + filtered.length) % filtered.length)
                  } else if (event.key === 'Home') {
                    event.preventDefault()
                    setActiveIndex(0)
                  } else if (event.key === 'End') {
                    event.preventDefault()
                    setActiveIndex(Math.max(0, filtered.length - 1))
                  } else if (event.key === 'Enter') {
                    event.preventDefault()
                    const chosen = filtered[clampedActiveIndex]
                    if (chosen) selectOption(chosen.value)
                  } else if (event.key === 'Escape') {
                    event.preventDefault()
                    closeMenu(true)
                  } else if (event.key === 'Tab') {
                    closeMenu()
                  }
                }}
              />
              {query && (
                <button
                  type="button"
                  className="fw-picker-search-clear"
                  aria-label={clearSearchLabel}
                  onClick={() => {
                    setQuery('')
                    setActiveIndex(0)
                    searchRef.current?.focus()
                  }}
                >
                  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                    <path d="M4 4l8 8M12 4 4 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>

            <div id={listboxId} role="listbox" aria-label={label} className="fw-picker-list">
              {filtered.length === 0 ? (
                <div className="fw-picker-empty" role="status">{emptyLabel}</div>
              ) : (
                filtered.map((option, index) => {
                  const isSelected = option.value === value
                  const isActive = index === clampedActiveIndex
                  return (
                    <button
                      key={option.value}
                      ref={(el) => {
                        optionRefs.current[index] = el
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-active={isActive ? 'true' : undefined}
                      className="fw-picker-option"
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectOption(option.value)}
                    >
                      <span className="fw-picker-option-label">{option.label}</span>
                      {option.meta && <span className="fw-picker-option-meta">{option.meta}</span>}
                      {isSelected && (
                        <svg className="fw-picker-check" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                          <path d="m3.5 8.5 3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </button>
                  )
                })
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export function CityAreaPicker({ areas, areaId, onChange, placeholder, className, hideLabels = false }: CityAreaPickerProps) {
  const { t } = useTranslation()
  const defaultCity = t('atlas.defaultCity')
  const groups = groupAreas(areas, defaultCity)
  const selectedArea = areas.find((area) => area.id === areaId)
  const selectedCity = selectedArea ? selectedArea.city ?? defaultCity : groups[0]?.city ?? ''
  const selectedGroup = groups.find((group) => group.city === selectedCity)

  const cityOptions: SearchableOption[] = groups.map((group) => ({
    value: group.city,
    label: group.city,
    meta: String(group.areas.length),
  }))

  const areaOptions: SearchableOption[] = (selectedGroup?.areas ?? []).map((area) => {
    const label = areaLabel(area, t)
    return {
      value: area.id,
      label,
      aliases: label === area.name ? undefined : [area.name],
    }
  })

  return (
    <div className={['atlas-city-area-picker', className].filter(Boolean).join(' ')}>
      <SearchableSelect
        label={t('common.city')}
        hideLabel={hideLabels}
        options={cityOptions}
        value={selectedCity}
        placeholder={placeholder}
        searchPlaceholder={t('common.searchCity')}
        emptyLabel={t('common.noMatchingCities')}
        clearSearchLabel={t('common.clearSearch')}
        disabled={!groups.length}
        onChange={(nextCity) => {
          const nextArea = groups.find((group) => group.city === nextCity)?.areas[0]
          if (nextArea) onChange(nextArea.id)
        }}
      />
      <SearchableSelect
        label={t('common.area')}
        hideLabel={hideLabels}
        options={areaOptions}
        value={areaId ?? ''}
        placeholder={placeholder}
        searchPlaceholder={t('common.searchArea')}
        emptyLabel={t('common.noMatchingAreas')}
        clearSearchLabel={t('common.clearSearch')}
        disabled={!selectedGroup?.areas.length}
        alignEnd
        onChange={onChange}
      />
    </div>
  )
}

export function SearchableAreaPicker({ areas, areaId, onChange, placeholder }: Props) {
  const { t } = useTranslation()
  const defaultCity = t('atlas.defaultCity')
  const groups = groupAreas(areas, defaultCity)
  const selectedArea = areas.find((area) => area.id === areaId)
  const selectedCity = selectedArea ? selectedArea.city ?? defaultCity : groups[0]?.city ?? ''
  const selectedGroup = groups.find((group) => group.city === selectedCity)

  const areaOptions: SearchableOption[] = (selectedGroup?.areas ?? []).map((area) => {
    const label = areaLabel(area, t)
    return {
      value: area.id,
      label,
      aliases: label === area.name ? undefined : [area.name],
    }
  })

  return (
    <SearchableSelect
      label={t('common.area')}
      options={areaOptions}
      value={areaId ?? ''}
      placeholder={placeholder}
      searchPlaceholder={t('common.searchArea')}
      emptyLabel={t('common.noMatchingAreas')}
      clearSearchLabel={t('common.clearSearch')}
      disabled={!selectedGroup?.areas.length}
      alignEnd
      onChange={onChange}
    />
  )
}
