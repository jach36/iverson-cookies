# Iverson Mall Cookies website

The online store for Iverson Mall Cookies, a family-owned bakery at 3813 Branch Ave, Temple Hills, MD. Customers can order cookies for shipping or pickup and sign up for a monthly box.

Products, photos, prices, hours and holiday closings come from Square. The website runs on Cloudflare Pages, and customers pay on Square's checkout page.

## Where to edit products

**Edit every product in the Square Dashboard, under Items & services, then Item library. Nowhere else.** This applies to the owners, staff, developers and AI agents.

- Names, prices, sizes, photos, descriptions, categories, sold-out status and online visibility all come from there. The website reads them about once a minute, so nothing needs to be deployed.
- Don't use the Square Online **Editor** or its featured items sections. They only change the old Square website.
- Don't add, rename, reprice, hide or remove a product in this repository. If a product looks wrong on the website, fix the item in Square.
- `public/data/sample-menu.json` is made-up sample data for an account that isn't connected. Changing it does nothing to the live site.
- Check the account first. **Iverson Mall Cookies** is shipping, and **Iverson Cookies** is pickup. An item sold both ways has to be edited in both.
- To see what the website is getting from Square, open `/api/menu` on the site. It shows when Square was last read, which business each menu came from, and each item's last edit.

## Changing the website

| To change | Go to |
|---|---|
| Products, prices, photos, sold-out items | Square |
| Pickup hours | Square, business hours in the pickup account |
| Shipping prices, monthly plans, which cookies come first | The "Shipping costs" item in the Square shipping account |
| Holidays and other closings | The "Closed dates" item in the Square shipping account |
| Page text, articles and design | The files in `src/` and `public/css/` |

Changes in Square show up on the site in about a minute. [SETUP.md](SETUP.md) explains each setting and has the lines to paste into "Shipping costs".

## Running the store from Square

There are two Square accounts. Items in the shipping account show under Shipping, and items in the pickup account show under Pickup.

**To add an item:** create it in Square with a name, price, category and description, then add two photos. The first is the normal photo. The second is a cut-out, which is a PNG with the background removed. Do this for everything, including brownies, goody bags and gift boxes.

**Items with sizes:** add each size as a variation of one item, such as Mini and 9 inch, and give each variation its own price and photo. The website changes the price and the picture when someone picks a size. A size with no photo of its own shows the item's main photo.

**The homepage orbit:** every item on the open menu, Shipping or Pickup, takes a turn circling the big cookie, then falls into Our cookies as people scroll. Items with a cut-out look best. Items without one use their normal photo in a circle until a cut-out is added.

**Pickup only or shipping only:** type `Pickup only` or `Shipping only` in the item's description, and the website keeps it off the other menu. The website can't read Square's own pickup and shipping switches, so the words are what count.

**Orders are always open.** Customers can order at any hour and during holidays. A date in the "Closed dates" item moves the ship or pickup date to after the closing and tells the customer the date. Shipping prices come from "Shipping costs" too. Until it has them, the site uses the starting prices in `lib/defaults.js`.

**To take something down:** hide it online from the item's own page in Item library. Changes in the Square Online Editor only affect the old Square website, and archiving or deleting also takes the item off the store's register. If it's in both accounts, do it in both. New items need to be turned on for the online store to show. An item without a price doesn't show.

[SETUP.md](SETUP.md#adding-an-item-with-its-photos) has the steps for taking the photo, removing the background and uploading it.

**If someone else is making the cut-outs:** they can upload the finished PNG to the item in Square. To build one into the website instead, save it as a WebP in `public/img/c/` and add a line for it to `CUT` in `public/js/lineup.js`.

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

Two more, `CLOUDFLARE_EMAIL_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, turn on the emails that send the bakery each order's details.

Add them in the Cloudflare dashboard. Never save a Square token or an email key in this repository. The full checklist, including the domain, is in [SETUP.md](SETUP.md#going-live).

## Folders

| Folder | What's in it |
|---|---|
| `src/` | The text and layout of each page. Articles are in `src/guides/` |
| `public/` | The finished site. `build.mjs` writes the HTML files here, so edit `src/` instead |
| `functions/` | The parts that run on Cloudflare: the live menu, checkout and order emails |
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



## Editable phone pickup carts

Deploy this site before switching Cookie AI to `PICKUP_MODE=cart`. The Pages functions default to `https://cookie-ai.aaronjiwoo7963.workers.dev`. Override `COOKIE_WORKER_ORIGIN` on Pages if the Worker moves. The existing Square pickup credentials and location must be active.

A link to `/order?mode=pickup#cart=<token>` opens a separate cart. Edits persist in that tab. The link opens the original order in a fresh session and expires after 24 hours. Treat the link as private. The server checks the original items against the pickup catalog again before Square checkout. Regular phone packs are priced from Cookie's server-side rules. Additional catalog products use Square prices. No employee recount is triggered by edits.

Run `node --test tests/*.test.mjs` to check the integration with mocked payment and cart services.
