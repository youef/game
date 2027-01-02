#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/simulator
UDID=$(xcrun simctl list devices available -j | python3 -c 'import json,sys; d=json.load(sys.stdin)["devices"]; candidates=[v["udid"] for rt,ds in sorted(d.items(),reverse=True) if "iOS" in rt for v in ds if v.get("isAvailable",True) and v["name"].startswith("iPhone")]; print(candidates[0] if candidates else "")')
test -n "$UDID" || { echo 'No available iPhone simulator'; exit 2; }
xcodebuild -project QAFAR.xcodeproj -scheme QAFAR -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath build/SimulatorData CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
python3 - "$UDID" <<'PY'
import subprocess,sys
u=sys.argv[1]
subprocess.run(["xcrun","simctl","boot",u],check=False,timeout=60)
subprocess.run(["xcrun","simctl","bootstatus",u,"-b"],check=True,timeout=180)
PY
trap 'xcrun simctl terminate "$UDID" com.youef.qafar 2>/dev/null || true' EXIT
xcrun simctl install "$UDID" build/SimulatorData/Build/Products/Release-iphonesimulator/QAFAR.app
SIMCTL_CHILD_QAFAR_NATIVE_SMOKE=1 xcrun simctl launch --terminate-running-process "$UDID" com.youef.qafar
for i in {1..30}; do
  sleep 5
  xcrun simctl spawn "$UDID" log show --last 4m --style compact --predicate 'eventMessage CONTAINS "QAFAR_NATIVE_WORLD_READY"' > build/simulator/smoke.log 2>/dev/null || true
  if grep -q QAFAR_NATIVE_WORLD_READY build/simulator/smoke.log; then
    xcrun simctl io "$UDID" screenshot build/simulator/QAFAR-iOS-simulator.png
    printf 'PASS: native offline world HTML and canvas loaded on iPhone simulator.\n' | tee build/simulator/result.txt
    exit 0
  fi
done
xcrun simctl io "$UDID" screenshot build/simulator/QAFAR-iOS-simulator.png || true
printf 'Native game launch was not verified within the simulator timeout.\n' | tee build/simulator/result.txt
exit 1
