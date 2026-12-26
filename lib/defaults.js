// Shipping prices the site uses until the "Shipping costs" item in Square has its own, so orders are never blocked by a missing price.
// They're based on standard USPS prices for a 3 lb box, plus 2 lb for each extra box. Change them in Square, not here.
// "Everywhere else" is Alaska, Hawaii, the territories and military addresses, which are priced case by case over email.
export const DEFAULTS = `Shipping to NC, DC, VA, MD: $17.00 for 2 boxes, then $3.00 per extra box
Shipping to DE, PA, NJ, NY, CT, RI, MA, VT, NH, ME, WV, OH, KY, TN, SC, GA, IN, MI: $17.00 for 1 box, then $3.00 per extra box
Shipping to FL, AL, MS, LA, AR, MO, IA, IL, WI, MN: $18.00 for 1 box, then $3.00 per extra box
Shipping to TX, OK, KS, NE, SD, ND, CO, NM, WY: $20.00 for 1 box, then $5.00 per extra box
Shipping to CA, OR, WA, NV, AZ, UT, ID, MT: $24.00 for 1 box, then $6.00 per extra box
Shipping to everywhere else: email us
Small platters count as: 2 boxes
Medium platters count as: 3 boxes
Large platters count as: 4 boxes`;
