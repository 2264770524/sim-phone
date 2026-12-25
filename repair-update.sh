#!/bin/sh
# 一键修复手机端更新：找到 sim-phone 仓库 -> 自动备份本地改动 -> 拉取最新版 -> 重启本机服务
# 用法（Termux）：curl -fsSL https://2264770524.github.io/sim-phone/repair-update.sh | sh
set -e
echo "== sim-phone 一键修复更新 =="
FOUND=""
if [ -f "./server.mjs" ] && [ -d "./.git" ] && grep -q "api/update/apply" ./server.mjs 2>/dev/null; then
  FOUND="$(pwd)"
fi
if [ -z "$FOUND" ]; then
  for base in "$HOME" "/sdcard/Download/DSH-Go" "/storage/emulated/0/Download/DSH-Go" "/sdcard/Download/sim-phone" "/storage/emulated/0/Download/sim-phone"; do
    [ -d "$base" ] || continue
    for f in $(find "$base" -maxdepth 4 -type f -name server.mjs 2>/dev/null); do
      dir=$(dirname "$f")
      if [ -d "$dir/.git" ] && grep -q "api/update/apply" "$f" 2>/dev/null; then
        FOUND="$dir"
        break
      fi
    done
    [ -n "$FOUND" ] && break
  done
fi
if [ -z "$FOUND" ]; then
  echo "没找到 sim-phone 项目目录。请先进入放 server.mjs 的目录，再运行：sh repair-update.sh"
  exit 1
fi
cd "$FOUND" || exit 1
echo "项目目录：$FOUND"
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "发现本地改动，先自动备份到 git stash（不会删除 .llm_key）..."
  git -c user.name="sim-phone" -c user.email="sim-phone@local" stash push -m "一键修复更新前自动备份 $(date +%Y%m%d-%H%M%S)" || true
fi
echo "拉取 GitHub 最新代码..."
git fetch origin main
git merge --ff-only origin/main
echo "已更新到 $(git rev-parse --short HEAD)"
if [ -f "./start.sh" ]; then
  echo "重启本机服务..."
  sh ./start.sh
fi
echo "== 完成！回到浏览器（127.0.0.1:8080）刷新页面即可 =="
