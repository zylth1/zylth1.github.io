# Ivy Tools

Free online tools that run entirely in the browser. No server and no paid services are needed. The site is hosted for free on GitHub Pages and can be funded by ads (Google AdSense). It has a light and a dark theme.

| Page | What it does |
|---|---|
| `pdf.html` | Merge PDFs (and images), split and extract pages, compress, convert to JPG/PNG, sign |
| `images.html` | Resize, crop, convert (HEIC → JPG, WebP → PNG…), compress, strip EXIF data |
| `background-remover.html` | Remove a photo's background with an AI model that runs in the browser |
| `resume.html` | Resume in 9 templates with color presets, PDF download, autosave |
| `invoice.html` | Invoices in any currency, with or without VAT/GST/sales tax, EU reverse charge and export notes, payment QR code (SEPA/EPC or Czech QR Platba), optional Czech ARES lookup, invoice history |
| `qr.html` | QR codes: link, Wi-Fi, contact card, email, SMS, payment; PNG and SVG |

## How it works

- Plain HTML, CSS and JavaScript. No build step and no `npm install`.
- Libraries load from the public jsDelivr CDN (pdf-lib, pdf.js, JSZip, heic2any, qrcode-generator, @imgly/background-removal).
- User files are never uploaded. The resume, invoice details, invoices and the theme choice are stored in the browser's `localStorage`.
- Resume and invoice PDFs are made with the browser's print dialog ("Save as PDF"), so the text stays sharp and selectable.
- The ivy decorations are drawn as SVG by `assets/js/common.js` (`ivySvg`). Add `<div class="ivy" data-seed="5"></div>` anywhere to place a vine.

## Run it locally

The pages use JavaScript modules, so they can't be opened by double-clicking (`file://`). Start a small server in this folder:

```
python -m http.server 8000
```

Then open http://localhost:8000.

## Publish on GitHub Pages (free)

1. Create a **public** repository on https://github.com and push this folder to it.
2. Open **Settings → Pages**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and click **Save**.
3. After a minute or two the site is live at `https://YOUR-NAME.github.io/REPO-NAME/`.

### Custom domain (recommended for ads)

AdSense approves sites on their own domain much more easily than `github.io` addresses.

1. In **Settings → Pages → Custom domain** enter your domain, e.g. `www.example.com`.
2. At your domain registrar, add a `CNAME` record for `www` pointing to `YOUR-NAME.github.io`.
3. Once it is verified, tick **Enforce HTTPS**.

## Your details and visitor statistics

The privacy policy and terms of use (`privacy.html`, `terms.html`) read the operator's details from `OPERATOR` in `assets/js/common.js`. Fill in your name and a contact email there; until then the pages show "[not filled in yet]".

To count visitors without cookies, create a free Cloudflare account, open **Analytics & Logs → Web Analytics → Add a site**, enter the site's address and copy the token from the snippet. Put it in `CF_ANALYTICS_TOKEN` in the same file. The privacy policy switches its statistics section on automatically.

## Turning on ads (Google AdSense)

1. Fill in `OPERATOR` in `assets/js/common.js` (your name and contact email). AdSense requires a privacy policy, and it already switches its ads section on once `ADSENSE_CLIENT` is set.
2. Sign up at https://adsense.google.com and add your site.
3. Put your publisher ID in `assets/js/common.js`:
   ```js
   export const ADSENSE_CLIENT = 'ca-pub-1234567890123456';
   ```
   The dotted "Advertisement" boxes then turn into real ads. Without further setup, Auto ads are used. If you create ad units in AdSense, put their IDs in `AD_SLOTS` in the same file.
4. Add an `ads.txt` file to the site root with the line AdSense shows you, e.g.:
   ```
   google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0
   ```
5. **Cookie consent (EU/UK):** in AdSense open **Privacy & messaging → European regulations** and turn on the Google-certified consent banner (CMP). It is free and needs no code changes.

## Changing the name or colors

- The site name is `SITE_NAME` in `assets/js/common.js` (also update the `<title>` tags in the HTML files).
- Colors are CSS variables at the top of `assets/style.css`: `:root` for the light theme and `:root[data-theme="dark"]` for the dark theme.

## License

The background remover uses `@imgly/background-removal`, licensed under **AGPL-3.0**, so the site's source code must be publicly available. A public GitHub repository does that. Add the AGPL-3.0 license to the repository: on GitHub click **Add file → Create new file**, name it `LICENSE` and pick the **GNU Affero General Public License v3.0** template.

If you don't want to publish the code, delete `background-remover.html`, `assets/js/bg.js` and the links to them (in `index.html` and in the `TOOLS` list in `assets/js/common.js`).

## Where things are

```
index.html, pdf.html, …   tool pages (the text for search engines is in them)
assets/style.css          shared look, light and dark theme
assets/doc.css            resume and invoice templates
assets/favicon.svg        leaf icon
assets/js/common.js       header, footer, theme switch, ivy drawing, ads, helpers
assets/js/qrlib.js        QR codes and payment formats (SEPA/EPC, Czech SPAYD, IBAN checks)
assets/js/*.js            logic for each tool
```
