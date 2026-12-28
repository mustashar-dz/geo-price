import { beforeEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { countryFromZone, currencyFor, formatMoney, geoPrice, parsePrices } from './geo-price.js'

const store = new Map()
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
globalThis.document = { documentElement: { lang: 'en' } }
beforeEach(() => store.clear())

// The smallest page the module needs: elements with prices, and events.
function page(...prices) {
  const els = prices.map(p => ({ dataset: { prices: JSON.stringify(p) }, textContent: '' }))
  const root = new EventTarget()
  root.querySelectorAll = q => (q === '[data-prices]' ? els : [])
  return { root, els }
}

test('time zone to country', () => {
  assert.equal(countryFromZone('Africa/Algiers'), 'DZ')
  assert.equal(countryFromZone('Asia/Riyadh'), 'SA')
  assert.equal(countryFromZone('Etc/UTC'), null)
})

test('only a currency you price in is shown', () => {
  assert.equal(currencyFor('DZ', ['DZD', 'USD'], 'USD'), 'DZD')
  assert.equal(currencyFor('fr', ['DZD', 'EUR'], 'DZD'), 'EUR')
  assert.equal(currencyFor('JP', ['DZD', 'USD'], 'USD'), 'USD')
  assert.equal(currencyFor(null, ['DZD', 'USD'], 'USD'), 'USD')
})

test('formatting', () => {
  assert.equal(formatMoney(135, 'USD', 'en'), '$135')
  assert.equal(formatMoney(9.5, 'USD', 'en'), '$9.50')
  assert.match(formatMoney(45000, 'DZD', 'ar'), /45/)
  assert.doesNotMatch(formatMoney(45000, 'DZD', 'ar'), /[٠-٩]/)
})

test('bad price data is ignored', () => {
  assert.deepEqual(parsePrices('{"USD":10,"usd":3,"EUR":"9"}'), { USD: 10 })
  assert.deepEqual(parsePrices('oops'), {})
})

test('a known country sets the price, and the saved choice beats it', async () => {
  const a = page({ USD: 100, SAR: 400 })
  const first = await geoPrice({ root: a.root, fallback: 'USD', country: async () => 'SA' })
  assert.equal(a.els[0].dataset.shown, 'SAR')
  first.choose('USD')
  assert.equal(a.els[0].textContent, '$100')
  const b = page({ USD: 100, SAR: 400 })
  await geoPrice({ root: b.root, fallback: 'USD', country: 'SA' })
  assert.equal(b.els[0].dataset.shown, 'USD')
})

test('a failing or slow lookup keeps the page usable', async () => {
  const a = page({ USD: 100, SAR: 400 })
  await geoPrice({ root: a.root, fallback: 'USD', zone: 'Africa/Algiers', country: async () => { throw new Error('offline') } })
  assert.equal(a.els[0].textContent, '$100')
  const b = page({ USD: 100, SAR: 400 })
  await geoPrice({ root: b.root, fallback: 'USD', country: () => new Promise(() => {}), timeout: 20 })
  assert.ok(b.els[0].textContent)
})

test('a choice made while the lookup runs is kept, even without storage', async () => {
  const a = page({ USD: 100, SAR: 400, EUR: 90 })
  const select = new EventTarget()
  Object.assign(select, { options: [1], value: '' })
  a.root.querySelectorAll = q => (q === '[data-prices]' ? a.els : [select])
  const { setItem } = globalThis.localStorage
  globalThis.localStorage.setItem = () => { throw new Error('private mode') }
  let release
  const running = geoPrice({ root: a.root, zone: 'Etc/UTC', fallback: 'USD', country: () => new Promise(r => { release = r }) })
  await new Promise(r => setTimeout(r, 5))
  select.value = 'EUR'
  select.dispatchEvent(new Event('change'))
  release('SA')
  await running
  globalThis.localStorage.setItem = setItem
  assert.equal(a.els[0].dataset.shown, 'EUR')
})

test('an item without the chosen currency falls back', async () => {
  const a = page({ USD: 100, SAR: 400 }, { USD: 7 })
  await geoPrice({ root: a.root, fallback: 'USD', country: 'SA' })
  assert.equal(a.els[1].dataset.shown, 'USD')
  await assert.rejects(geoPrice({ root: page({ USD: 1 }).root, fallback: 'EUR' }))
})
