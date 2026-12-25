#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
CV=$(md5sum app.css | cut -c1-8)
JV=$(md5sum app.js | cut -c1-8)
python3 - "$CV" "$JV" <<'PY'
import re,sys
cv,jv=sys.argv[1],sys.argv[2]
s=open('index.html',encoding='utf-8').read()
s=re.sub(r'app\.css\?v=[0-9a-f]*','app.css?v='+cv,s)
s=re.sub(r'app\.js\?v=[0-9a-f]*','app.js?v='+jv,s)
open('index.html','w',encoding='utf-8').write(s)
PY
cp index.html /sdcard/Download/DSH-Go/sim-phone-index.html
cp app.css app.js /sdcard/Download/DSH-Go/
echo "synced css=$CV js=$JV"
