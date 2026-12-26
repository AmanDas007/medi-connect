'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, X, Sparkles, SlidersHorizontal, Star, MapPin, Building2, Stethoscope, Activity, UserRound } from 'lucide-react'

const SEARCH_MODES = [
  {
    id: 'hybrid',
    label: 'Hybrid',
    description: 'Combines keyword, fuzzy & EIS semantic search (RRF)',
  },
  {
    id: 'semantic',
    label: 'Semantic',
    description: 'Understands symptoms & natural-language queries via EIS',
  },
  {
    id: 'fuzzy',
    label: 'Fuzzy',
    description: 'Handles typos and misspellings',
  },
  {
    id: 'keyword',
    label: 'Keyword',
    description: 'Matches exact words and phrases',
  },
]

const RATING_OPTIONS = [
  { value: '', label: 'Any rating' },
  { value: '4', label: '4+ ★' },
  { value: '3', label: '3+ ★' },
  { value: '2', label: '2+ ★' },
  { value: '1', label: '1+ ★' },
]

const SUGGESTION_META = {
  doctor: { label: 'Doctor', icon: UserRound, badgeClass: 'bg-primary-50 text-primary-700' },
  specialization: { label: 'Specialty', icon: Stethoscope, badgeClass: 'bg-indigo-50 text-indigo-700' },
  symptom: { label: 'Symptom', icon: Activity, badgeClass: 'bg-emerald-50 text-emerald-700' },
  clinic: { label: 'Clinic', icon: Building2, badgeClass: 'bg-amber-50 text-amber-700' },
  city: { label: 'City', icon: MapPin, badgeClass: 'bg-sky-50 text-sky-700' },
  state: { label: 'State', icon: MapPin, badgeClass: 'bg-slate-100 text-slate-600' },
}

export default function DoctorSearchBar({
  query,
  onQueryChange,
  mode,
  onModeChange,
  minFee,
  maxFee,
  minRating,
  onMinFeeChange,
  onMaxFeeChange,
  onMinRatingChange,
  onResetFilters,
  onImmediateSearch,
  searchMeta,
}) {
  const router = useRouter()
  const containerRef = useRef(null)

  const [suggestions, setSuggestions] = useState([])
  const [acLoading, setAcLoading] = useState(false)
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [filtersOpen, setFiltersOpen] = useState(true)

  const hasActiveFilters = Boolean(minFee !== '' || maxFee !== '' || minRating !== '')
  const activeFilterCount = [minFee !== '' || maxFee !== '', minRating !== ''].filter(Boolean).length
  const selectedModeMeta = SEARCH_MODES.find(item => item.id === mode) || SEARCH_MODES[0]

  useEffect(() => {
    const handleClickOutside = event => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setDropdownOpen(false)
        setActiveIndex(-1)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    const trimmed = query.trim()

    if (!trimmed) {
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setAcLoading(true)
      try {
        const res = await fetch(
          `/api/doctors/autocomplete?q=${encodeURIComponent(trimmed)}&limit=8`,
          {
            method: 'GET',
            cache: 'no-store',
            signal: controller.signal,
          }
        )

        if (!res.ok) {
          setSuggestions([])
          return
        }

        const data = await res.json()
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : [])
        setActiveIndex(-1)
      } catch (error) {
        if (error?.name !== 'AbortError') {
          setSuggestions([])
        }
      } finally {
        setAcLoading(false)
      }
    }, 180)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [query])

  const handleSelectSuggestion = item => {
    setDropdownOpen(false)
    setActiveIndex(-1)

    if (item.type === 'doctor' && item.doctorId) {
      router.push(`/doctors/${item.doctorId}`)
      return
    }

    onQueryChange(item.value)
    onImmediateSearch?.(item.value)
  }

  const handleKeyDown = event => {
    if (!dropdownOpen || suggestions.length === 0) {
      if (event.key === 'Enter') {
        setDropdownOpen(false)
        onImmediateSearch?.(query.trim())
      }
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : 0))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex(prev => (prev > 0 ? prev - 1 : suggestions.length - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (activeIndex >= 0 && suggestions[activeIndex]) {
        handleSelectSuggestion(suggestions[activeIndex])
      } else {
        setDropdownOpen(false)
        onImmediateSearch?.(query.trim())
      }
    } else if (event.key === 'Escape') {
      setDropdownOpen(false)
      setActiveIndex(-1)
    }
  }

  return (
    <div ref={containerRef} className="mt-6 bg-white rounded-2xl border border-slate-100 shadow-card">
      <div className="relative p-3">
        <div className="flex items-center gap-2 sm:gap-3">
          <Search className="w-5 h-5 text-slate-400 ml-2 shrink-0" />
          <input
            value={query}
            onFocus={() => {
              if (query.trim()) setDropdownOpen(true)
            }}
            onChange={e => {
              const nextValue = e.target.value
              onQueryChange(nextValue)
              if (nextValue.trim()) {
                setDropdownOpen(true)
              } else {
                setDropdownOpen(false)
                setSuggestions([])
                setAcLoading(false)
                setActiveIndex(-1)
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search doctor name, specialization, symptom, clinic, city, or state..."
            className="flex-1 min-w-0 py-2.5 text-sm outline-none text-slate-700 placeholder:text-slate-400 bg-transparent"
            role="combobox"
            aria-label="Search doctors"
            aria-autocomplete="list"
            aria-controls="doctor-search-listbox"
            aria-expanded={dropdownOpen && (suggestions.length > 0 || acLoading)}
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                onQueryChange('')
                setSuggestions([])
                setDropdownOpen(false)
                onImmediateSearch?.('')
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setFiltersOpen(prev => !prev)}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-all shrink-0 ${
              hasActiveFilters
                ? 'bg-primary-50 border-primary-200 text-primary-700'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>

          <button
            type="button"
            onClick={() => {
              setDropdownOpen(false)
              onImmediateSearch?.(query.trim())
            }}
            className="px-4 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-sm font-medium transition-colors shrink-0"
          >
            Search
          </button>
        </div>

        {dropdownOpen && query.trim() && (acLoading || suggestions.length > 0) && (
          <div className="absolute left-3 right-3 top-full -mt-1 z-40 bg-white border border-slate-200 rounded-2xl shadow-modal overflow-hidden">
            {acLoading && suggestions.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-500">
                Finding suggestions...
              </div>
            ) : (
              <ul id="doctor-search-listbox" role="listbox" className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {suggestions.map((item, index) => {
                  const meta = SUGGESTION_META[item.type] || SUGGESTION_META.specialization
                  const Icon = meta.icon
                  const active = index === activeIndex

                  return (
                    <li key={`${item.type}-${item.value}-${index}`} role="option" aria-selected={active}>
                      <button
                        type="button"
                        onMouseDown={e => e.preventDefault()}
                        onClick={() => handleSelectSuggestion(item)}
                        onMouseEnter={() => setActiveIndex(index)}
                        className={`w-full px-4 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                          active ? 'bg-primary-50/70' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-800 truncate">
                              {item.label}
                            </p>
                            {item.sublabel && (
                              <p className="text-xs text-slate-400 truncate">
                                {item.sublabel}
                              </p>
                            )}
                          </div>
                        </div>
                        <span className={`badge shrink-0 ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 px-4 py-3 flex flex-col gap-3">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 mr-1">
              <Sparkles className="w-3.5 h-3.5 text-primary-500" />
              Mode:
            </span>
            {SEARCH_MODES.map(item => {
              const active = mode === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onModeChange(item.id)}
                  title={item.description}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    active
                      ? 'bg-primary-600 border-primary-600 text-white shadow-sm'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-primary-200 hover:text-primary-700 hover:bg-primary-50/40'
                  }`}
                >
                  {item.label}
                </button>
              )
            })}
          </div>

          <div className="flex items-center justify-between md:justify-end gap-2">
            <p className="text-xs text-slate-400">
              {searchMeta?.query
                ? `${selectedModeMeta.label} search${typeof searchMeta.tookMs === 'number' ? ` · ${searchMeta.tookMs}ms` : ''}`
                : selectedModeMeta.description}
            </p>
            <button
              type="button"
              onClick={() => setFiltersOpen(prev => !prev)}
              className={`sm:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                hasActiveFilters
                  ? 'bg-primary-50 border-primary-200 text-primary-700'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              <SlidersHorizontal className="w-3 h-3" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-slate-500">Consultation Fee (₹)</span>
              <input
                type="number"
                min="0"
                step="50"
                value={minFee}
                onChange={e => onMinFeeChange(e.target.value)}
                placeholder="Min"
                aria-label="Minimum consultation fee"
                className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
              />
              <span className="text-xs text-slate-300">–</span>
              <input
                type="number"
                min="0"
                step="50"
                value={maxFee}
                onChange={e => onMaxFeeChange(e.target.value)}
                placeholder="Max"
                aria-label="Maximum consultation fee"
                className="w-24 px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-700 placeholder:text-slate-400 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                <Star className="w-3.5 h-3.5 text-amber-500" />
                Rating
              </span>
              <select
                value={minRating}
                onChange={e => onMinRatingChange(e.target.value)}
                aria-label="Minimum rating"
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10"
              >
                {RATING_OPTIONS.map(option => (
                  <option key={option.value || 'any'} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="sm:ml-auto text-xs font-medium text-primary-600 hover:text-primary-700 hover:underline self-start sm:self-center"
              >
                Reset filters
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
