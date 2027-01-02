#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/http-fixture/assets
printf '0123456789' > build/http-fixture/assets/test.mp4
printf '<!doctype html><title>QAFAR</title>' > build/http-fixture/index.html
swiftc -o build/server-smoke QAFAR/Sources/GameHTTPServer.swift tests/main.swift
build/server-smoke build/http-fixture >build/server-smoke.log 2>&1 & PID=$!
trap 'kill "$PID" 2>/dev/null || true' EXIT
for i in {1..30}; do if curl -fsS --max-time 1 http://127.0.0.1:38421/ >/dev/null 2>&1; then break; fi; sleep 1; done
base=http://127.0.0.1:38421
[[ $(curl -fsS "$base/assets/test.mp4") == 0123456789 ]]
[[ $(curl -fsS -H 'Range: bytes=2-5' "$base/assets/test.mp4") == 2345 ]]
[[ $(curl -fsS -H 'Range: bytes=-3' "$base/assets/test.mp4") == 789 ]]
[[ $(curl -sI "$base/assets/test.mp4" | tr -d '\r' | grep -i '^Content-Length:') == 'Content-Length: 10' ]]
[[ $(curl -s -o /dev/null -w '%{http_code}' -H 'Range: bytes=40-' "$base/assets/test.mp4") == 416 ]]
[[ $(curl -s -o /dev/null -w '%{http_code}' -X POST "$base/") == 405 ]]
[[ $(curl -s -o /dev/null -w '%{http_code}' -H 'Host: other.example' "$base/") == 403 ]]
[[ $(curl -s --path-as-is -o /dev/null -w '%{http_code}' "$base/../Info.plist") == 403 ]]
[[ $(curl -s -o /dev/null -w '%{http_code}' "$base/missing") == 404 ]]
echo 'Local HTTP GET, HEAD, byte range, traversal, host and method tests passed.'
