import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

export interface SelectOption {
  value: string
  label: string
  group?: string
  meta?: string
  aliases?: string[]
  disabled?: boolean
}

export interface SelectDropdownProps {
  options: SelectOption[]
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  name?: string
  required?: boolean
  disabled?: boolean
  id?: string
  label?: string
  hideLabel?: boolean
  ariaLabel?: string
  ariaDescribedBy?: string
  placeholder?: string
  searchable?: boolean
  searchPlaceholder?: string
  emptyLabel?: string
  clearSearchLabel?: string
  alignEnd?: boolean
  className?: string
}

export function SelectChevron() {
  return (
    <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" focusable="false">
      <path d="m5.5 7.75 4.5 4.5 4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function normalizeSearch(text: string) {
  return text.trim().toLowerCase().replace(/[\s_-]+/g, '')
}

function matchRank(option: SelectOption, raw: string, compact: string): number | null {
  let best: number | null = null
  const terms = [option.label, ...(option.group ? [option.group] : []), ...(option.aliases ?? [])]
  for (const term of terms) {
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

function firstEnabledIndex(list: SelectOption[]): number {
  return list.findIndex((option) => !option.disabled)
}

function lastEnabledIndex(list: SelectOption[]): number {
  for (let i = list.length - 1; i >= 0; i--) {
    if (!list[i].disabled) return i
  }
  return -1
}

function nextEnabledIndex(list: SelectOption[], current: number, delta: 1 | -1): number {
  if (list.length === 0) return -1
  const start = current < 0 ? (delta === 1 ? 0 : list.length - 1) : (current + delta + list.length) % list.length
  for (let offset = 0; offset < list.length; offset++) {
    const index = (start + offset * delta + list.length) % list.length
    if (!list[index].disabled) return index
  }
  return -1
}

export function SelectDropdown({
  options,
  value,
  defaultValue = '',
  onChange,
  name,
  required,
  disabled = false,
  id,
  label,
  hideLabel = false,
  ariaLabel,
  ariaDescribedBy,
  placeholder,
  searchable = false,
  searchPlaceholder,
  emptyLabel,
  clearSearchLabel,
  alignEnd = false,
  className,
}: SelectDropdownProps) {
  const { t } = useTranslation()
  const generatedId = useId()
  const listboxId = useId()
  const triggerId = id ?? generatedId

  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = useState(defaultValue)
  const currentValue = isControlled ? value : internalValue

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])

  const filtered = useMemo(() => {
    const raw = query.trim().toLowerCase()
    if (!searchable || !raw) return options
    const compact = normalizeSearch(query)
    return options
      .map((option, index) => ({ option, index, rank: matchRank(option, raw, compact) }))
      .filter((entry): entry is { option: SelectOption; index: number; rank: number } => entry.rank !== null)
      .sort((a, b) => a.rank - b.rank || a.index - b.index)
      .map((entry) => entry.option)
  }, [options, query, searchable])

  const clampedActiveIndex = filtered.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), filtered.length - 1)
  const selectedOption = options.find((option) => option.value === currentValue)
  const isPlaceholder = !selectedOption && !currentValue
  const displayText = selectedOption?.label ?? (currentValue || placeholder || '—')
  const showGroups = filtered.some((option) => Boolean(option.group))

  const resolvedSearchPlaceholder = searchPlaceholder ?? t('common.searchOptions')
  const resolvedEmptyLabel = emptyLabel ?? t('common.noMatchingOptions')
  const resolvedClearLabel = clearSearchLabel ?? t('common.clearSearch')

  useEffect(() => {
    if (isControlled) return
    const form = containerRef.current?.closest('form')
    if (!form) return
    const handleReset = () => {
      setInternalValue(defaultValue)
      setQuery('')
      setOpen(false)
    }
    form.addEventListener('reset', handleReset)
    return () => form.removeEventListener('reset', handleReset)
  }, [isControlled, defaultValue])

  useEffect(() => {
    if (!open || !searchable) return
    searchRef.current?.focus()
  }, [open, searchable])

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
    if (disabled || triggerRef.current?.matches(':disabled')) return
    const selectedIdx = options.findIndex((option) => option.value === currentValue && !option.disabled)
    const fallbackIdx = firstEnabledIndex(options)
    setQuery('')
    setActiveIndex(selectedIdx >= 0 ? selectedIdx : Math.max(fallbackIdx, 0))
    setOpen(true)
  }

  const closeMenu = (returnFocus = false) => {
    setOpen(false)
    setQuery('')
    if (returnFocus) triggerRef.current?.focus()
  }

  const selectOption = (nextValue: string) => {
    if (!isControlled) setInternalValue(nextValue)
    closeMenu(true)
    if (nextValue !== currentValue) onChange?.(nextValue)
  }

  const stopEscape = (event: React.KeyboardEvent) => {
    event.preventDefault()
    event.stopPropagation()
    event.nativeEvent?.stopImmediatePropagation?.()
    closeMenu(true)
  }

  const showLabel = Boolean(label) && !hideLabel

  return (
    <div className={['atlas-area-control', 'fw-dropdown', className].filter(Boolean).join(' ')}>
      {showLabel && <label htmlFor={triggerId}>{label}</label>}
      <div
        ref={containerRef}
        className="fw-picker"
        data-open={open ? 'true' : undefined}
        data-align={alignEnd ? 'end' : undefined}
      >
        {name && (
          <input
            type="text"
            className="fw-picker-native-value"
            tabIndex={-1}
            aria-hidden="true"
            name={name}
            value={currentValue}
            required={required}
            disabled={disabled}
            onChange={() => {}}
            onInvalid={() => triggerRef.current?.focus()}
          />
        )}
        <button
          ref={triggerRef}
          id={triggerId}
          type="button"
          role="combobox"
          className="fw-picker-trigger"
          aria-label={showLabel ? undefined : (ariaLabel ?? label)}
          aria-describedby={ariaDescribedBy}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-controls={open ? listboxId : undefined}
          aria-activedescendant={
            open && !searchable && clampedActiveIndex >= 0
              ? `${listboxId}-opt-${clampedActiveIndex}`
              : undefined
          }
          disabled={disabled}
          onClick={() => (open ? closeMenu() : openMenu())}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && open) {
              stopEscape(event)
            } else if (event.key === 'ArrowDown') {
              event.preventDefault()
              if (!open) openMenu()
              else setActiveIndex(nextEnabledIndex(filtered, clampedActiveIndex, 1))
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              if (!open) openMenu()
              else setActiveIndex(nextEnabledIndex(filtered, clampedActiveIndex, -1))
            } else if (event.key === 'Home' && open) {
              event.preventDefault()
              const idx = firstEnabledIndex(filtered)
              if (idx >= 0) setActiveIndex(idx)
            } else if (event.key === 'End' && open) {
              event.preventDefault()
              const idx = lastEnabledIndex(filtered)
              if (idx >= 0) setActiveIndex(idx)
            } else if ((event.key === 'Enter' || event.key === ' ') && !searchable) {
              if (open) {
                event.preventDefault()
                const chosen = filtered[clampedActiveIndex]
                if (chosen && !chosen.disabled) selectOption(chosen.value)
              } else if (event.key === ' ') {
                event.preventDefault()
                openMenu()
              }
            } else if (event.key === 'Tab' && open) {
              closeMenu()
            } else if (!searchable && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
              const needle = event.key.toLowerCase()
              if (!open) {
                const match = options.find((option) => !option.disabled && option.label.toLowerCase().startsWith(needle))
                if (match) {
                  if (!isControlled) setInternalValue(match.value)
                  if (match.value !== currentValue) onChange?.(match.value)
                }
              } else {
                const start = clampedActiveIndex >= 0 ? clampedActiveIndex + 1 : 0
                for (let offset = 0; offset < filtered.length; offset++) {
                  const idx = (start + offset) % filtered.length
                  if (!filtered[idx].disabled && filtered[idx].label.toLowerCase().startsWith(needle)) {
                    setActiveIndex(idx)
                    break
                  }
                }
              }
            }
          }}
        >
          <span className="fw-picker-value" data-placeholder={isPlaceholder ? 'true' : undefined}>
            {displayText}
          </span>
          <span className="fw-picker-chevron">
            <SelectChevron />
          </span>
        </button>

        {open && (
          <div className="fw-picker-menu">
            {searchable && (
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
                  aria-label={resolvedSearchPlaceholder}
                  placeholder={resolvedSearchPlaceholder}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value)
                    setActiveIndex(0)
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'ArrowDown') {
                      event.preventDefault()
                      setActiveIndex(nextEnabledIndex(filtered, clampedActiveIndex, 1))
                    } else if (event.key === 'ArrowUp') {
                      event.preventDefault()
                      setActiveIndex(nextEnabledIndex(filtered, clampedActiveIndex, -1))
                    } else if (event.key === 'Home') {
                      event.preventDefault()
                      const idx = firstEnabledIndex(filtered)
                      if (idx >= 0) setActiveIndex(idx)
                    } else if (event.key === 'End') {
                      event.preventDefault()
                      const idx = lastEnabledIndex(filtered)
                      if (idx >= 0) setActiveIndex(idx)
                    } else if (event.key === 'Enter') {
                      event.preventDefault()
                      const chosen = filtered[clampedActiveIndex]
                      if (chosen && !chosen.disabled) selectOption(chosen.value)
                    } else if (event.key === 'Escape') {
                      stopEscape(event)
                    } else if (event.key === 'Tab') {
                      closeMenu()
                    }
                  }}
                />
                {query && (
                  <button
                    type="button"
                    className="fw-picker-search-clear"
                    aria-label={resolvedClearLabel}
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
            )}

            <div id={listboxId} role="listbox" aria-label={label ?? ariaLabel} className="fw-picker-list">
              {filtered.length === 0 ? (
                <div className="fw-picker-empty" role="status">{resolvedEmptyLabel}</div>
              ) : (
                filtered.map((option, index) => {
                  const isSelected = option.value === currentValue
                  const isActive = index === clampedActiveIndex
                  const prevGroup = index > 0 ? filtered[index - 1].group : undefined
                  const renderGroup = showGroups && option.group && option.group !== prevGroup
                  return (
                    <Fragment key={`${option.group ?? ''}:${option.value}`}>
                      {renderGroup && (
                        <div className="fw-picker-group-label" role="presentation">
                          {option.group}
                        </div>
                      )}
                      <button
                        id={`${listboxId}-opt-${index}`}
                        ref={(el) => {
                          optionRefs.current[index] = el
                        }}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        data-active={isActive ? 'true' : undefined}
                        disabled={option.disabled}
                        className="fw-picker-option"
                        onMouseEnter={() => {
                          if (!option.disabled) setActiveIndex(index)
                        }}
                        onClick={() => {
                          if (!option.disabled) selectOption(option.value)
                        }}
                      >
                        <span className="fw-picker-option-label">{option.label}</span>
                        {option.meta && <span className="fw-picker-option-meta">{option.meta}</span>}
                        {isSelected && (
                          <svg className="fw-picker-check" viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                            <path d="m3.5 8.5 3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </button>
                    </Fragment>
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
