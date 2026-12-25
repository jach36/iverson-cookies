# Iverson Mall Cookies website

The online store for Iverson Mall Cookies, a family-owned bakery at 3813 Branch Ave, Temple Hills, MD. Customers can order cookies for shipping or pickup and sign up for a monthly box.

Products, photos, prices, hours and holiday closings come from Square. The website runs on Cloudflare Pages, and customers pay on Square's checkout page.

## Changing the website

| To change | Go to |
|---|---|
| Products, prices, photos, sold-out items | Square |
| Pickup hours | Square, business hours in the pickup account |
| Shipping prices, monthly plans, holiday closings, homepage cookies | The "Website settings" item in the Square shipping account |
| Page text, articles and design | The files in `src/` and `public/css/` |

Changes in Square show up on the site in about a minute. [SETUP.md](SETUP.md) explains each setting and has the lines to paste into "Website settings".

## Going live

Every push to `main` updates the site once Cloudflare Pages is connected to this repository.

| Cloudflare Pages setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | `node build.mjs` |
| Output directory | `public` |

The site needs two encrypted secrets in the Cloudflare project, one for each Square account:

- `SQUARE_SHIP_TOKEN`
- `SQUARE_PICKUP_TOKEN`

Add them in the Cloudflare dashboard. Never save a Square token in this repository. The full checklist, including the domain, is in [SETUP.md](SETUP.md#going-live).

## Folders

| Folder | What's in it |
|---|---|
| `src/` | The text and layout of each page. Articles are in `src/guides/` |
| `public/` | The finished site. `build.mjs` writes the HTML files here, so edit `src/` instead |
| `functions/` | The parts that run on Cloudflare: the live menu and checkout |
| `lib/` | Reads the menu and settings from Square |
| `tests/` | Automatic tests |
| `review/` | Builds the one-page preview used for design review |

## Working on the code

You need Node 22. There is nothing to install for the build itself.

```sh
node build.mjs                                            # rebuild the pages after editing src/
node --test tests/dates.test.mjs tests/lineup.test.mjs    # date and homepage cookie rules
bash tests/run.sh                                         # full site test with a pretend Square (needs wrangler and playwright)
```

`node tests/sandbox.mjs` places test orders in Square's sandbox. It needs a sandbox access token.
