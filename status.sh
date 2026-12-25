#!/bin/sh
cd "$(dirname "$0")" || exit 1
TAG="/$(basename "$(pwd)")"
PID=""
for p in $(ps -eo pid,args | awk '$2=="node" && $3 ~ /server\.mjs$/ {print $1}'); do
  case "$(readlink /proc/$p/cwd 2>/dev/null)" in *"$TAG") PID="$p";; esac
done
echo "pid: ${PID:-none}"
curl -s -m 2 "http://127.0.0.1:${PORT:-8080}/api/health" || echo 'health: offline'
echo
