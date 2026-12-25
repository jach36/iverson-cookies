# Iverson Cookies website

## For the owners: changing things in Square
The website checks Square about once a minute.

| To change | Do this in Square |
|---|---|
| A price, name, photo or description | Edit the item |
| Add or remove a cookie | Add the item, or archive it |
| Sold out for now | Mark it sold out |
| Pickup hours | Edit the location's business hours in the pickup account |
| The spinning homepage cookies | Add a see-through photo to the cookie (below) |
| Holidays, vacations, shipping fee | Edit the "Website settings" item (below) |

**Shipping and pickup are two Square accounts.** An item in the shipping account shows under Shipping. An item in the pickup account shows under Pickup. To sell something both ways, add it to both.

**Pickup only or shipping only.** Type `Pickup only` in an item's name or description and the website keeps it off the Shipping menu, whichever account it is in. `Shipping only` keeps it off the Pickup menu.

### The "Website settings" item
Make one item with exactly that name in the **shipping** account, and don't show it on the old Square store. Type these lines in its description:

    Shipping to NC, DC, VA, MD: $17.00 for 2 boxes, then $3.00 per extra box
    Shipping to DE, PA, NJ, NY, CT, RI, MA, VT, NH, ME, WV, OH, KY, TN, SC, GA, IN, MI: $17.00 for 1 box, then $3.00 per extra box
    Shipping to FL, AL, MS, LA, AR, MO, IA, IL, WI, MN: $18.00 for 1 box, then $3.00 per extra box
    Shipping to TX, OK, KS, NE, SD, ND, CO, NM, WY, PR, VI: $20.00 for 1 box, then $5.00 per extra box
    Shipping to everywhere else: $24.00 for 1 box, then $6.00 per extra box
    3 month plan: 4 boxes, every 3 months
    6 month plan: 6 boxes, every 2 months
    12 month plan: 12 boxes, every month
    Monthly box shipping: every box
    Small platters count as: 2 boxes
    Medium platters count as: 3 boxes
    Large platters count as: 4 boxes
    Days needed before shipping: 1
    Hours needed before pickup: 3
    Closed: Nov 25 2027 to Nov 28 2027, Thanksgiving


**Homepage cookies.** To give a cookie its own spinning picture, open the item and add a second photo of one cookie with the background removed.
- Keep the normal photo first. It shows when someone opens the cookie. The see-through one shows on the homepage and in the Our cookies menu.
- It has to be a PNG with a transparent background, cropped close to the cookie, about 1200 pixels wide and under 3 MB. On an iPhone, press and hold the cookie in a photo, then tap Share and Save Image. If it saves with a white background, use a background remover such as remove.bg.
- To replace a picture, delete the old see-through photo and add the new one. If a cookie is in both accounts, one see-through photo in either account is enough.
- A cookie without a see-through photo uses the built-in cut-out if there is one, or its normal photo. To change the picture of a cookie that has a built-in cut-out, add a see-through photo to it.

To choose which cookies appear and in what order, add this line, using item names from Square (up to 12):

    Homepage cookies: Snickerdoodles, Strawberry Shortcake Cookies, Chocolate Chip Cookies

The giant spinning cookie is the first one on the list with a picture at least 700 pixels wide. Without this line, the site uses its usual lineup, and any new cookie with a see-through photo joins it.

**Shipping prices.** Each "Shipping to" line covers a place. List states, or ZIP codes and ZIP ranges, such as `Shipping to 900-961: $24.00 for 2 boxes, then $8.00 per extra box`. A ZIP line beats a state line, and "everywhere else" covers the rest. To take orders for a place by phone only, write `Shipping to HI, AK: call us`. 

The starting prices come from the USPS Ground Advantage retail list dated October 4, 2026, and the zone map from ZIP 207. They assume one packed box weighs 3 lb and each extra box adds 2 lb. **Weigh a packed box and adjust them.** USPS prices are expected to change in January 2027.

**Box counts.** Every item ships as one box, however many cookies are in it. A "count as" line changes that for any item with those words in its name, such as `Medium platters count as: 3 boxes`.

**Monthly boxes.** The "month plan" lines say how many boxes each plan sends and how far apart. The number at the start has to match the number in the item's name, such as "Monthly Box - 3 months". Each plan runs about a year, so the 3 month plan is 4 boxes, and its price in Square should cover all 4. Customers choose the first month (next month at the earliest) and a day from the 1st to the 28th. The order in Square lists every ship date and cookie. Nothing reminds you when a later box is due, so put the dates on your calendar when an order comes in. A box that lands on a closure ships the day you're back.

**Monthly box shipping.** `every box` charges shipping for each box, all at once when they order. Use `once` to charge a single shipment, or `free` if your price includes it. If you change this, update the FAQ too.

If you change the flat-rate states or the 2-box limit, also update the Shipping page and FAQ text.

**Notes for the box.** Customers can leave a gift message or request at checkout. It shows on the order as "NOTE FOR THE BOX".

**Pickup notice** counts open hours only. With 3 hours, an order placed an hour before closing is ready 2 hours after you next open.

**Closures.** Add one "Closed" line for each break. The site reopens the day after the last date unless you add "back" and a date. Customers see the new date and have to tick a box before they pay. Shipping orders stay off until the "Shipping to" lines are filled in, so nothing ships free by mistake. If the site can't understand a line, it skips it. You can see skipped lines under "problems" at /api/menu.

## Going live
1. **GitHub.** The code lives in a private repository. Every push to `main` updates the site.
2. **Cloudflare.** Workers & Pages, Create application, then the Cloudflare Pages link at the bottom, Import an existing Git repository. Build command `node build.mjs`, output directory `public`.
3. **Square test run.** `node tests/sandbox.mjs` places test orders in Square's sandbox and prints what Square stored.
4. **Square access.** In each Square account, create an app at developer.squareup.com and copy its **production** access token into the Cloudflare project under Settings, Variables and Secrets, as an encrypted secret: `SQUARE_SHIP_TOKEN` for shipping, `SQUARE_PICKUP_TOKEN` for pickup. Then redeploy. Never put a token in a file, email or chat.
5. **Check.** Place one real shipping, pickup and monthly order on the pages.dev address and refund them.
6. **Domain.** Add iversoncookies.com to Cloudflare as a free zone. Before changing nameservers at Squarespace, check that Cloudflare copied the `pickup` CNAME, both mailgun MX records and the SPF TXT record. Then add the domain to the Pages project under Custom domains.
7. **Search.** Add the site to Google Search Console and Bing Webmaster Tools, and submit /sitemap.xml.

## For developers
Pages are in `src/`. Run `node build.mjs` after editing them. `lib/square.js` reads Square, `functions/api/checkout.js` creates the payment link, `public/js/dates.js` holds the holiday rules. Tests: `node --test tests/dates.test.mjs` and `bash tests/run.sh`.
