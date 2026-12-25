#!/bin/sh
# sim-phone (2264770524) 本机服务：静态页 + /api/chat LLM 代理
cd "$(dirname "$0")" || exit 1
export PORT="${PORT:-8080}"
export HOST="${HOST:-0.0.0.0}"
[ -f "./.llm_key" ] && [ -z "$LLM_API_KEY" ] && LLM_API_KEY="$(cat ./.llm_key)" && export LLM_API_KEY
./stop.sh >/dev/null 2>&1
nohup setsid node server.mjs >> /tmp/sim-phone-http.log 2>&1 &
sleep 0.8
./status.sh
