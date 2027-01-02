#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
MODE=${1:-unsigned}
SOURCE=${2:-..}
mkdir -p build
python3 stage_game.py "$SOURCE" QAFAR/Game --icon QAFAR/Assets.xcassets/AppIcon.appiconset/AppIcon.png --report build/native-build-report.json
xcodegen generate --spec project.yml
if [[ "$MODE" == unsigned ]]; then
  xcodebuild -project QAFAR.xcodeproj -scheme QAFAR -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -derivedDataPath build/DerivedData CODE_SIGNING_ALLOWED=NO CODE_SIGNING_REQUIRED=NO build
  APP=build/DerivedData/Build/Products/Release-iphoneos/QAFAR.app
  test -f "$APP/QAFAR" && test -f "$APP/Game/offline-manifest.json"
  mkdir -p build/unsigned/Payload; rm -rf build/unsigned/Payload/QAFAR.app; cp -R "$APP" build/unsigned/Payload/
  (cd build/unsigned && zip -qry ../QAFAR-UNSIGNED-NOT-INSTALLABLE.ipa Payload)
  echo 'UNSIGNED archive: cannot be installed on an ordinary iPhone; must be signed with a valid Apple profile.'
elif [[ "$MODE" == signed ]]; then
  : "${IOS_TEAM_ID:?Set your Apple Developer team ID}" "${IOS_BUNDLE_ID:?Set the registered bundle ID}" "${IOS_PROFILE_NAME:?Set a matching installed provisioning profile name}"
  : "${IOS_SIGN_IDENTITY:?Set the corresponding installed Apple Development or Apple Distribution identity}"
  xcodebuild -project QAFAR.xcodeproj -scheme QAFAR -configuration Release -sdk iphoneos -destination 'generic/platform=iOS' -archivePath build/QAFAR.xcarchive DEVELOPMENT_TEAM="$IOS_TEAM_ID" PRODUCT_BUNDLE_IDENTIFIER="$IOS_BUNDLE_ID" CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY="$IOS_SIGN_IDENTITY" PROVISIONING_PROFILE_SPECIFIER="$IOS_PROFILE_NAME" archive
  : "${IOS_EXPORT_OPTIONS:?Set local path to an ExportOptions.plist for the provisioned distribution method}"
  xcodebuild -exportArchive -archivePath build/QAFAR.xcarchive -exportPath build/signed -exportOptionsPlist "$IOS_EXPORT_OPTIONS"
  test -f build/signed/QAFAR.ipa || { echo 'Xcode did not export QAFAR.ipa'; exit 1; }
  tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
  unzip -q build/signed/QAFAR.ipa -d "$tmp"
  codesign --verify --deep --strict --verbose=2 "$tmp/Payload/QAFAR.app"
  test -f "$tmp/Payload/QAFAR.app/Game/offline-manifest.json"
  echo 'Signature verified locally. Installation still requires a compatible provisioning profile / registered device or Apple distribution channel.'
else
  echo "Usage: $0 unsigned|signed [repo root]" >&2; exit 2
fi
