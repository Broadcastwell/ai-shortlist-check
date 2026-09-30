# Landing and privacy page copy: broadcastwell.com/ai-shortlist-check

Build this page to the site's existing design system (same header, footer, container and type ramp as the live pages). One filled primary button on the page: the $490 Category Audit. Section headings in sentence case. Screenshots come from `LISTING\`.

## Page settings

Path: `/ai-shortlist-check`

Page title (browser tab and search result):
>>>
AI Shortlist Check, a free Chrome extension | Broadcastwell
<<<

Meta description:
>>>
See how often ChatGPT, Claude, Perplexity, Google AI Overviews and Google AI Mode name the software company you are viewing. Free, private, no account.
<<<

## Hero

Heading (H1):
>>>
AI Shortlist Check, a free Chrome extension
<<<

Lead:
>>>
See how often ChatGPT, Claude, Perplexity, Google AI Overviews and Google AI Mode name the software company you are viewing, straight from the Absence Index.
<<<

Store button: until the listing is approved it reads "Coming to the Chrome Web Store" and has no link. After approval: "Add to Chrome, free", linking to the listing.

## What it shows

Section heading:
>>>
What it shows
<<<

Card 1 (screenshot `screenshot-2-category-leader.png`):
>>>
The record for the site you are on
On a software company's site, one click shows its Absence Index record: how many of up to 150 answers named it, how often its own site was cited, and the vendors named most in its category. Every figure carries its base and its Wilson 95% interval, exactly as the Index publishes it.
<<<

Card 2 (screenshot `screenshot-4-not-in-index.png`):
>>>
Not in the Index
If the company is not one of the 286 vendors, the extension says so and opens the Free 10-question check (one engine) for that site in one click.
<<<

Card 3 (screenshot `screenshot-5-search.png`):
>>>
Search from any page
Search all 286 vendors across 14 categories by vendor, category or domain, from any tab.
<<<

Line under the cards:
>>>
Observed answers on stated dates, not a ranking. This is not a judgment of product quality.
<<<

## Who it is for

Section heading:
>>>
Who it is for
<<<

Body:
>>>
Software marketers checking whether AI engines name their company when buyers ask for a shortlist. Founders sizing up a category before a launch. Agencies preparing a client conversation. Buyers who want to see which vendors AI engines put forward, with the numbers behind it.
<<<

## The data

Section heading:
>>>
The data
<<<

Body:
>>>
The extension carries the Absence Index, release 2026-09: 14 categories and 286 vendors, released 23 September 2026. Ten buyer questions per category went to five engines (ChatGPT, Claude, Perplexity, Google AI Overviews and Google AI Mode), three scheduled runs each, with answers captured 22 to 23 September 2026 under method v1.1. The data is published under CC BY 4.0 with attribution to Broadcastwell, DOI 10.5281/zenodo.22907695. Each new Index release ships as a new version of the extension.
<<<

Links: "Explore the Index" to https://index.broadcastwell.com/ , "Method" to https://index.broadcastwell.com/method.html , "Release files" to https://index.broadcastwell.com/releases/2026-09/ .

## Privacy policy (section id `privacy`)

Section heading:
>>>
AI Shortlist Check privacy policy
<<<

Body:
>>>
Effective date: 30 September 2026.

This policy covers the AI Shortlist Check extension for Chrome, published by Broadcastwell LLC.

What the extension accesses. The address of the tab you are viewing, and only at the moment you click the extension's icon. It uses Chrome's activeTab permission and asks for no other permission. It cannot read the content of any page.

What it does with it. It takes the website name from that address and compares it, on your device, with the list of vendors and data that ships inside the extension.

What it stores. Nothing. The extension keeps no history, no settings and no identifiers, and sets no cookies.

What it sends. Nothing. The extension makes no network requests, runs no analytics and loads no remote code. When you choose to open a link in the extension, your browser opens that page in a new tab like any other link. Links to broadcastwell.com and index.broadcastwell.com carry a label (utm_source=chrome_extension) so Broadcastwell can see that a visit came from the extension; the label holds no personal data. The checkout link carries no label. Pages you open are covered by the Broadcastwell privacy notice at https://broadcastwell.com/privacy.

Third parties. None. The extension shares no data with anyone, because it collects none. It does not sell or transfer user data, use it for any purpose unrelated to its single purpose, or use it to determine creditworthiness or for lending.

Changes. If this policy changes, the new version will be posted here with a new effective date, and a new version of the extension will be published.

Contact. Broadcastwell LLC, 517 E Kirkwood Ave, Bloomington, IN 47408. hello@broadcastwell.com. (812) 345-7272.
<<<

## Closing call to action

Heading:
>>>
Want the full picture for your category?
<<<

Body:
>>>
The Category Audit measures ten buyer questions on five engines, three times each.
<<<

Primary button (the only filled button on the page): "Get the $490 Category Audit" linking to https://broadcastwell.com/buy/audit

Secondary text link: "Free 10-question check (one engine)" linking to https://audit.broadcastwell.com

## Addition to /privacy

Heading:
>>>
Chrome extension
<<<

Body:
>>>
The AI Shortlist Check extension for Chrome collects no personal data: it reads the address of the current tab only when you click it, compares it on your device with data that ships inside the extension, and sends nothing. Its full privacy policy is at https://broadcastwell.com/ai-shortlist-check#privacy.
<<<

## Structured data

Add to the page head. No ratings or review counts until real ones exist. After approval, add "downloadUrl" and "installUrl" with the listing URL.

```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "AI Shortlist Check by Broadcastwell",
  "description": "See how often ChatGPT, Claude, Perplexity, Google AI Overviews and Google AI Mode name the software company you are viewing.",
  "url": "https://broadcastwell.com/ai-shortlist-check",
  "operatingSystem": "Chrome",
  "applicationCategory": "BrowserApplication",
  "softwareVersion": "1.0.0",
  "offers": {
    "@type": "Offer",
    "price": "0",
    "priceCurrency": "USD"
  },
  "publisher": {
    "@type": "Organization",
    "name": "Broadcastwell",
    "url": "https://broadcastwell.com"
  }
}
```
