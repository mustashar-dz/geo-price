# geo-price

[![test](https://github.com/mustashar-dz/geo-price/actions/workflows/test.yml/badge.svg)](https://github.com/mustashar-dz/geo-price/actions/workflows/test.yml)

Show your own fixed price in the visitor's currency, on any static site. **[Live demo](https://mustashar-dz.github.io/geo-price/)**

![One price shown in dollars, dinars, euros and riyals](preview.webp)

- **Your prices, not a conversion.** You write each amount, so it stays round and stable.
- **No redirect.** Every visitor and every search engine gets the same page.
- **The visitor decides.** A choice made in the selector is remembered and always wins.
- **Works without a server.** The time zone gives a first guess. No request, no IP address, no tracking.

One file, no dependencies.

## Use

```html
<span data-prices='{"USD":149,"EUR":139,"SAR":560,"DZD":19900}'>$149</span>
<select data-currency aria-label="Currency"></select>

<script type="module">
  import { geoPrice } from './geo-price.js'
  geoPrice({ fallback: 'USD' })
</script>
```

Copy [`geo-price.js`](geo-price.js) into your project, or run `npm install github:mustashar-dz/geo-price`.

## A more precise country

The time zone is a hint, and a VPN or a traveller can fool it. If your host knows the country, pass it. The page shows the first guess at once, then corrects it.

```js
import { geoPrice, cloudflareCountry } from './geo-price.js'

geoPrice({ fallback: 'USD', country: cloudflareCountry })                       // site behind Cloudflare
geoPrice({ fallback: 'USD', country: () => fetch('/country').then(r => r.text()) })  // your own endpoint
```

If the lookup fails or takes more than 1.5 seconds, the first guess stays.

## Options

| Option | Default | |
|---|---|---|
| `fallback` | first currency found | Shown when you have no price in the visitor's currency |
| `country` | none | A country code, or a function that returns one |
| `locale` | the page's `lang` | Language used to format amounts. Digits are always Latin |
| `currencies` | built-in list | Extra pairs, such as `{ SN: 'XOF' }` |
| `zone` | the browser's | Time zone to use instead, handy in tests |
| `timeout` | `1500` | Longest wait for `country`, in milliseconds |

`geoPrice()` resolves to `{ choose(currency), currency, offered }` and fires a `geo-price` event on the document each time the currency changes.

## Before you go live

What you show must match what you charge. If your payment provider bills in another currency, say so next to the button.

<div dir="rtl">

## بالعربية

يعرض السعر الذي تحدده أنت بعملة الزائر، دون تحويل آلي ودون نقله إلى صفحة أخرى. يخمّن البلد من المنطقة الزمنية، ويمكن للزائر تغيير العملة في أي وقت.

</div>

## License

MIT. Made by [Mustashar](https://mustashar.org), Algiers.
