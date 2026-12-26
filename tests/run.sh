#!/bin/bash
# Usage: bash tests/run.sh   (needs wrangler and playwright)
cd "$(dirname "$0")/.."; W=${WRANGLER:-npx wrangler}; T=$(mktemp -d); export NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost WRANGLER_SEND_METRICS=false
node tests/mock-square.mjs & A=$!
$W pages dev --ip 127.0.0.1 --port 8788 --inspector-port 9301 --persist-to $T/a >$T/p.log 2>&1 & B=$!
$W pages dev --ip 127.0.0.1 --port 8789 --inspector-port 9302 --persist-to $T/b -b SQUARE_API_BASE=http://127.0.0.1:8799 -b CLOUDFLARE_API_BASE=http://127.0.0.1:8799/cf -b CLOUDFLARE_ACCOUNT_ID=ACC -b CLOUDFLARE_EMAIL_TOKEN=MAIL -b MENU_SECONDS=4 -b SQUARE_SHIP_TOKEN=SHIP -b SQUARE_PICKUP_TOKEN=PICK -b SQUARE_SHIP_LOCATION=LS -b SQUARE_PICKUP_LOCATION=LP >$T/l.log 2>&1 & C=$!
trap "kill $A $B $C 2>/dev/null" EXIT
for p in 8788 8789; do for i in $(seq 40); do curl -s -o /dev/null http://127.0.0.1:$p/about && break; sleep .5; done; done
PART=preview node tests/e2e.cjs & D=$!; [ -z "$ALSO" ] || { eval "$ALSO" & X=$!; }
PART=live node tests/e2e.cjs; R=$?; wait $D || R=1; [ -z "$X" ] || wait $X; [ $R = 0 ] || cat $T/p.log $T/l.log | tail -n 40; exit $R
