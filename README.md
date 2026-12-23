# AI Shortlist Check by Broadcastwell

A free Chrome extension that shows the Absence Index record of the software company whose website you are viewing.

Click the toolbar icon on a software company's site. If the company is one of the 286 vendors in the Absence Index (release 2026-09), you see how many of up to 150 answers from ChatGPT, Claude, Perplexity, Google AI Overviews and Google AI Mode named it, how often its own domain was cited, and which vendors were named most in its category. Every figure shows its base and its Wilson 95% interval, exactly as the Index publishes it. If it is your company, one click opens our free check: we ask AI engines three questions your buyers might ask. You can change each one, and you read every answer in full. No card and no account needed. You can also search all 286 vendors from any page.

Observed answers on stated dates, not a ranking. This is not a judgment of product quality.

Does AI name your company when buyers ask? [Check my company, free](https://app.broadcastwell.com/start?utm_source=github&utm_medium=social&utm_campaign=organic-dec26). We ask AI engines three questions your buyers might ask, and you can change each one. No card and no account needed.

## Privacy

- One permission: `activeTab`. The extension reads the address of the current tab only when you click its icon.
- It compares that address with a vendor list that ships inside the extension. It stores nothing and sends nothing anywhere.
- No account, no analytics, no cookies, no remote code, no background script, no content script.
- Links to broadcastwell.com and the Index carry `utm_source=chrome_extension` so Broadcastwell can see that a visit came from the extension. The label holds no personal data. When the site you are on is not in the Index, the free check link also carries its hostname, so the form opens with it filled in.

The full privacy policy is at https://broadcastwell.com/ai-shortlist-check#privacy. Questions: hello@broadcastwell.com.

## The data

- Source: the Absence Index, release 2026-09, released 23 September 2026. Answers captured 22 to 23 September 2026, method v1.1. 14 categories, 286 vendors, 2095 valid target answers. Ten buyer questions per category, three scheduled runs, five engines.
- Release files: https://index.broadcastwell.com/data/release-2026-09.json and one CSV per category. The copies used for this version are in `source/` with their SHA-256 hashes in `source/SHA256SUMS.txt`.
- License: CC BY 4.0 with attribution to Broadcastwell. DOI 10.5281/zenodo.22907695. Permanent record: https://index.broadcastwell.com/releases/2026-09/
- `scripts/build-data.mjs` builds `data/index-2026-09.json` from those files. It checks every figure against both the release JSON and the category CSV and recomputes every Wilson interval from its counts. Any mismatch stops the build.

Each Index release ships as a new version of the extension.

## Working on it

No build step and no runtime dependencies.

```
npm test
npm run build:data
npm run package
```

`npm test` covers the data, domain matching, the manifest, a static scan of the shipped files and the copy rules, the popup rendered in light and dark, the unpacked extension loaded in Chrome, and the package contents.

## License

Code: MIT, see `LICENSE`. Data: CC BY 4.0, Broadcastwell, see `data/DATA-LICENSE.txt`. Fonts: Geist and Geist Mono under the SIL Open Font License 1.1, see `fonts/OFL.txt`.

Broadcastwell is AI visibility software for companies. We ask five AI engines the questions your buyers ask, keep every answer, and write pages for questions that leave you out. https://broadcastwell.com
