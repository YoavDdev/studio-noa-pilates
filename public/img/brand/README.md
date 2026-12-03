# Noa's logo files

Redrawn from her own logo (`public/img/logo.png`): the arch "n", the open half ring, and
"Noa Pilates Studio" along the lower-left of the same circle. Colours are the site's ink and rose.

| File | Use |
|---|---|
| `logo-square-1024.png`, `logo-square-512.png` | Profile pictures and uploads (PayPal, Google Business Profile, Instagram): cream background, lettering drawn in. |
| `logo-mark-1024.png` | The mark alone on cream, for small round avatars where the lettering is unreadable (used on PayPal). |
| `logo-transparent-1024.png` | The same on a transparent background, for light surfaces. |
| `logo-on-dark-1024.png` | Light version for dark surfaces. |
| `logo-mark.svg` | Vector mark without lettering. Scales to any size. |
| `logo.svg`, `logo-on-dark.svg` | Vector with live lettering (Avenir Next, falls back to Helvetica/Arial). Use the PNGs where the font is not guaranteed. |

The header and footer do not load these files: they draw the same mark as inline vectors
(`Mark` in `src/components/site/icons.tsx`) next to the name set in type.
