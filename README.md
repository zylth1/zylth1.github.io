# Ivy Tools

**Free tools for PDFs, images, resumes, invoices and QR codes that run right in your browser.**

👉 **Use them at [zylth1.github.io](https://zylth1.github.io/)**

No sign-up, no watermarks, and your files never leave your device: everything is processed locally in the browser.

## Tools

| Tool | What you can do |
|---|---|
| [PDF](https://zylth1.github.io/pdf.html) | Merge PDFs and images, split and extract pages with page previews, compress, convert to JPG/PNG, sign |
| [Images](https://zylth1.github.io/images.html) | Resize, crop, convert (HEIC → JPG, WebP → PNG…), compress, remove EXIF data |
| [Remove background](https://zylth1.github.io/background-remover.html) | Cut out the background of a photo with an AI model that runs on your device |
| [Resume](https://zylth1.github.io/resume.html) | 9 templates and accent colors, edit text right on the page, bold/italic/underline, text size, fit to one page, free PDF download |
| [Invoice](https://zylth1.github.io/invoice.html) | Invoices in any currency, with or without VAT, payment QR code (SEPA/EPC or Czech QR Platba), invoice history |
| [QR code](https://zylth1.github.io/qr.html) | Links, Wi-Fi, contact cards, email, SMS and payments; download as PNG or SVG |
| [Video](https://zylth1.github.io/video.html) | Simple video editing in the browser |

Light and dark theme included.

## Privacy

- Files you open are processed in your browser and are never uploaded.
- Your resume, invoice details and settings are saved only in your browser (`localStorage`), so you can come back to them later on the same device.
- Resume and invoice PDFs are made with the browser's own "Save as PDF", so the text stays sharp and selectable.

## Built with

Plain HTML, CSS and JavaScript, with no build step. Libraries: [pdf-lib](https://github.com/Hopding/pdf-lib), [pdf.js](https://github.com/mozilla/pdf.js), [JSZip](https://github.com/Stuk/jszip), [heic2any](https://github.com/alexcorvi/heic2any), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) and [@imgly/background-removal](https://github.com/imgly/background-removal-js).

To run it on your own computer, start a small web server in the project folder and open http://localhost:8000:

```
python -m http.server 8000
```

## Feedback

Found a bug or missing a feature? [Open an issue](../../issues).

## License

[GNU AGPL-3.0](LICENSE).
