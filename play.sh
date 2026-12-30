#!/usr/bin/env bash
# ПОБЕГ ОТ СЁМЫ 3D — запуск для Linux/macOS
cd "$(dirname "$0")"
PORT=8123
PY="$(command -v python3 || command -v python)"
if [ -z "$PY" ]; then echo "Нужен Python 3"; exit 1; fi
echo "ПОБЕГ ОТ СЁМЫ 3D → http://localhost:$PORT/"
( sleep 1; command -v xdg-open >/dev/null && xdg-open "http://localhost:$PORT/" || open "http://localhost:$PORT/" ) >/dev/null 2>&1 &
exec "$PY" -m http.server $PORT --bind 127.0.0.1
