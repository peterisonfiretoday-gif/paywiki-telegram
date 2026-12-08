import { useMemo, useState } from 'react'
import { Check } from 'lucide-react'
import type { Catalog } from '@/lib/data'
import type { Method } from '@/lib/types'
import { cx } from '@/lib/format'
import { haptic } from '@/tg/telegram'
import { Button, Checkbox, Flag, Sheet, TextInput } from '@/ui'
import { categoryLabel, countryName, methodCountries, methodCurrencies } from './shopLib'

/**
 * Edit which markets and currencies a cart line keeps (the site's ShopMarketPicker in "edit" mode).
 * The add-mode picker lives inside the shared AddToCartButton.
 */
export function MarketSheet({
  method,
  catalog,
  initialCountries,
  initialCurrencies,
  onClose,
  onConfirm,
}: {
  method: Method
  catalog: Catalog
  initialCountries: string[]
  initialCurrencies: string[]
  onClose: () => void
  onConfirm: (countries: string[], currencies: string[]) => void
}) {
  const allCountries = useMemo(() => methodCountries(method).sort((a, b) => countryName(catalog, a).localeCompare(countryName(catalog, b))), [method, catalog])
  const allCurrencies = useMemo(() => methodCurrencies(method), [method])
  const [countries, setCountries] = useState<Set<string>>(() => new Set(initialCountries.map((c) => c.toUpperCase())))
  const [currencies, setCurrencies] = useState<Set<string>>(() => new Set(initialCurrencies.map((c) => c.toUpperCase())))
  const [q, setQ] = useState('')

  const visibleCountries = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return allCountries
    return allCountries.filter((iso2) => iso2.toLowerCase().includes(needle) || countryName(catalog, iso2).toLowerCase().includes(needle))
  }, [allCountries, q, catalog])

  const flip = (set: Set<string>, value: string) => {
    const copy = new Set(set)
    if (copy.has(value)) copy.delete(value)
    else copy.add(value)
    return copy
  }
  const canConfirm = (allCountries.length === 0 || countries.size > 0) && (allCurrencies.length === 0 || currencies.size > 0)

  return (
    <Sheet
      open
      onClose={onClose}
      title={
        <span className="block">
          <span className="block truncate">{method.name}</span>
          <span className="block font-mono text-[11px] font-normal uppercase tracking-[0.06em] text-muted-foreground">{categoryLabel(method)}</span>
        </span>
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-[12px] tracking-[0.04em] text-muted-foreground">
            {countries.size} {countries.size === 1 ? 'country' : 'countries'} · {currencies.size} {currencies.size === 1 ? 'currency' : 'currencies'}
          </span>
          <Button
            variant="primary"
            size="lg"
            disabled={!canConfirm}
            onClick={() =>
              onConfirm(
                allCountries.filter((c) => countries.has(c)),
                allCurrencies.filter((c) => currencies.has(c)),
              )
            }
          >
            Update
          </Button>
        </div>
      }
    >
      {allCountries.length > 12 && <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter countries" className="mb-3" aria-label="Filter countries" />}

      {allCountries.length > 0 && (
        <section className="mb-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{allCountries.length > 1 ? 'Countries to include' : 'Country'}</span>
            {allCountries.length > 1 && (
              <button
                type="button"
                className="min-h-9 font-mono text-[11px] uppercase tracking-[0.1em] text-accent"
                onClick={() => {
                  haptic.select()
                  setCountries(countries.size === allCountries.length ? new Set() : new Set(allCountries))
                }}
              >
                {countries.size === allCountries.length ? 'clear' : 'select all'}
              </button>
            )}
          </div>
          {visibleCountries.length === 0 ? (
            <p className="py-2 text-[13px] text-muted-foreground">No countries match.</p>
          ) : (
            <div className="space-y-3">
              {visibleCountries.map((iso2) => (
                <Checkbox key={iso2} checked={countries.has(iso2)} onChange={() => setCountries((s) => flip(s, iso2))}>
                  <span className="inline-flex items-center gap-2">
                    <Flag iso2={iso2} size={18} />
                    {countryName(catalog, iso2)}
                  </span>
                </Checkbox>
              ))}
            </div>
          )}
        </section>
      )}

      {allCurrencies.length > 0 && (
        <section>
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">{allCurrencies.length > 1 ? 'Currencies to include' : 'Currency'}</span>
            {allCurrencies.length > 1 && (
              <button
                type="button"
                className="min-h-9 font-mono text-[11px] uppercase tracking-[0.1em] text-accent"
                onClick={() => {
                  haptic.select()
                  setCurrencies(currencies.size === allCurrencies.length ? new Set() : new Set(allCurrencies))
                }}
              >
                {currencies.size === allCurrencies.length ? 'clear' : 'select all'}
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {allCurrencies.map((code) => {
              const on = currencies.has(code)
              return (
                <button
                  key={code}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    haptic.select()
                    setCurrencies((s) => flip(s, code))
                  }}
                  className={cx('inline-flex min-h-9 items-center gap-1 rounded-[3px] border px-2.5 py-1.5 font-mono text-[12.5px]', on ? 'border-accent bg-accent/[0.07] text-accent' : 'border-border text-muted-foreground')}
                >
                  {on && <Check className="h-3.5 w-3.5" aria-hidden />}
                  {code}
                </button>
              )
            })}
          </div>
        </section>
      )}

      <p className="pt-4 text-[12.5px] leading-snug text-muted-foreground">Only the markets and currencies you keep here are sent with the inquiry.</p>
    </Sheet>
  )
}
