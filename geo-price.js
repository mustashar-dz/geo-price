/*! geo-price 1.0.0 | MIT | https://github.com/mustashar-dz/geo-price */

const EURO = 'AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK'.split(' ')

/** Country to currency, for the currencies you are most likely to price in. Extend it with `currencies`. */
export const CURRENCY_OF = {
  ...Object.fromEntries(EURO.map(c => [c, 'EUR'])),
  DZ: 'DZD', MA: 'MAD', TN: 'TND', EG: 'EGP', LY: 'LYD', SA: 'SAR', AE: 'AED', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR', JO: 'JOD',
  US: 'USD', GB: 'GBP', CA: 'CAD', CH: 'CHF', TR: 'TRY', IN: 'INR', JP: 'JPY', AU: 'AUD',
}

/** Time zones that point to one country. A hint only: it needs no request and never leaves the browser. */
const ZONES = {
  'Africa/Algiers': 'DZ', 'Africa/Casablanca': 'MA', 'Africa/Tunis': 'TN', 'Africa/Cairo': 'EG', 'Africa/Tripoli': 'LY',
  'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Qatar': 'QA', 'Asia/Kuwait': 'KW', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM', 'Asia/Amman': 'JO',
  'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Brussels': 'BE', 'Europe/Amsterdam': 'NL',
  'Europe/Lisbon': 'PT', 'Europe/Vienna': 'AT', 'Europe/Dublin': 'IE', 'Europe/Athens': 'GR', 'Europe/London': 'GB', 'Europe/Zurich': 'CH', 'Europe/Istanbul': 'TR',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Toronto': 'CA', 'America/Vancouver': 'CA',
  'Asia/Kolkata': 'IN', 'Asia/Tokyo': 'JP', 'Australia/Sydney': 'AU',
}

export function countryFromZone(zone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return ZONES[zone] ?? null
}

/** The currency to show: the visitor's own if you price in it, else your fallback. */
export function currencyFor(country, offered, fallback, currencies = CURRENCY_OF) {
  const own = currencies[String(country ?? '').toUpperCase()]
  return offered.includes(own) ? own : fallback
}

/** Formats an amount. Whole amounts drop the decimals; digits are Latin in every language. */
export function formatMoney(amount, currency, locale = 'en') {
  const whole = Number.isInteger(amount)
  return new Intl.NumberFormat(locale, {
    style: 'currency', currency, numberingSystem: 'latn', ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).format(amount)
}

/** Reads '{"DZD":45000,"EUR":300}'. Keeps only valid amounts. */
export function parsePrices(json) {
  try {
    return Object.fromEntries(Object.entries(JSON.parse(json)).filter(([c, n]) => /^[A-Z]{3}$/.test(c) && typeof n === 'number' && Number.isFinite(n)))
  } catch {
    return {}
  }
}

const storage = {
  get(key) { try { return localStorage.getItem(key) } catch { return null } },
  set(key, value) { try { localStorage.setItem(key, value) } catch { /* private mode */ } },
}

/**
 * Fills every [data-prices] element and every <select data-currency> on the page.
 * Order: the visitor's saved choice, `country` (a code or an async function), the time zone, the fallback.
 */
export async function geoPrice({ fallback, country, locale, root = document, currencies, zone, storageKey = 'geo-price', timeout = 1500 } = {}) {
  const items = [...root.querySelectorAll('[data-prices]')].map(el => ({ el, prices: parsePrices(el.dataset.prices) }))
  const offered = [...new Set(items.flatMap(i => Object.keys(i.prices)))]
  const base = fallback ?? offered[0]
  if (!offered.includes(base)) throw new Error(`geo-price: no price in the fallback currency ${base}`)
  const lang = locale ?? (document.documentElement.lang || 'en')
  const map = { ...CURRENCY_OF, ...currencies }
  const selects = [...root.querySelectorAll('select[data-currency]')]
  let current
  let hasChosen = false

  function show(currency) {
    current = currency
    for (const { el, prices } of items) {
      const used = currency in prices ? currency : base in prices ? base : Object.keys(prices)[0]
      if (!used) continue
      el.textContent = formatMoney(prices[used], used, lang)
      el.dataset.shown = used
    }
    for (const s of selects) s.value = currency
    root.dispatchEvent(new CustomEvent('geo-price', { detail: { currency } }))
  }

  function choose(currency) {
    if (!offered.includes(currency)) return
    hasChosen = true
    storage.set(storageKey, currency)
    show(currency)
  }

  for (const s of selects) {
    if (!s.options.length) for (const c of offered) s.add(new Option(c, c))
    s.addEventListener('change', () => choose(s.value))
  }

  const saved = storage.get(storageKey)
  if (offered.includes(saved)) {
    show(saved)
  } else {
    show(currencyFor(countryFromZone(zone), offered, base, map))
    if (country) {
      const wait = new Promise(resolve => setTimeout(resolve, timeout, null))
      const found = await Promise.race([Promise.resolve().then(() => (typeof country === 'function' ? country() : country)).catch(() => null), wait])
      // A choice made while we were waiting wins.
      if (found && !hasChosen) show(currencyFor(found, offered, base, map))
    }
  }
  return { choose, get currency() { return current }, offered }
}

/** Country from Cloudflare's own trace page. Works only on a site served through Cloudflare. */
export async function cloudflareCountry() {
  const text = await (await fetch('/cdn-cgi/trace')).text()
  return text.match(/^loc=([A-Z]{2})$/m)?.[1] ?? null
}
