#!/usr/bin/env bash
# 同步 app.css / app.js 到 DSH-Go 导出目录。
# 注意：只改写导出副本里的版本号，不改仓库里的 index.html，避免应用内更新被本地改动卡住。
set -e
cd "$(dirname "$0")"
OUT="${SIM_PHONE_EXPORT_DIR:-/sdcard/Download/DSH-Go}"
if [ ! -d "$OUT" ] && [ -d "/storage/emulated/0/Download/DSH-Go" ]; then
  OUT="/storage/emulated/0/Download/DSH-Go"
fi
CV=$(md5sum app.css | cut -c1-8)
JV=$(md5sum app.js | cut -c1-8)
if [ -d "$OUT" ]; then
  python3 - "$CV" "$JV" "$OUT/sim-phone-index.html" <<'PY'
import re, sys
cv, jv, out = sys.argv[1], sys.argv[2], sys.argv[3]
s = open('index.html', encoding='utf-8').read()
s = re.sub(r'app\.css\?v=[^"\']*', 'app.css?v=' + cv, s)
s = re.sub(r'app\.js\?v=[^"\']*', 'app.js?v=' + jv, s)
open(out, 'w', encoding='utf-8').write(s)
PY
  cp app.css app.js "$OUT/"
  echo "synced to $OUT css=$CV js=$JV"
else
  echo "synced css=$CV js=$JV（未找到 DSH-Go 导出目录，跳过复制）"
fi
