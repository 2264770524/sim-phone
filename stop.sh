#!/bin/sh
# 停止本目录的 sim-phone Node 服务
cd "$(dirname "$0")" || exit 1
TAG="/$(basename "$(pwd)")"
ps -eo pid,args | awk '$2=="node" && $3 ~ /server\.mjs$/ {print $1}' | while read p; do
  case "$(readlink /proc/$p/cwd 2>/dev/null)" in *"$TAG") kill "$p" 2>/dev/null && echo "stopped pid $p";; esac
done
