#!/usr/bin/env bash
# Usage: scripts/build-release-apk.sh https://your-api-host/api/v1
# Builds a release-signed APK. Needs a public HTTPS API; plain HTTP is refused.
set -euo pipefail
API_URL="${1:-}"
[[ "$API_URL" == https://* ]] || { echo "Give the HTTPS API URL, e.g. https://api.example.com/api/v1"; exit 1; }
export JAVA_HOME="${JAVA_HOME:-/c/Program Files/Eclipse Adoptium/jdk-21.0.2.13-hotspot}"
export ANDROID_HOME="${ANDROID_HOME:-$LOCALAPPDATA/Android/Sdk}"; export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"
cd "$(dirname "$0")/.."

# Release key lives OUTSIDE the project. Lose it and you can never update the app on Play: back it up.
KEYDIR="$HOME/.houseboy-release"; KS="$KEYDIR/houseboy-release.jks"; PROPS="$KEYDIR/signing.properties"
if [[ ! -f "$KS" ]]; then
  mkdir -p "$KEYDIR"; PW="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
  keytool -genkeypair -v -keystore "$KS" -alias houseboy -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass "$PW" -keypass "$PW" -dname "CN=House Boy, O=House Boy, C=IN" >/dev/null
  printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=houseboy\nkeyPassword=%s\n' "$(cygpath -m "$KS" 2>/dev/null || echo "$KS")" "$PW" "$PW" > "$PROPS"
fi

# Fresh native project, then apply release settings (android/ is generated and gitignored).
pnpm exec expo prebuild --platform android --no-install >/dev/null
python - <<'PY'
import re
p='android/app/build.gradle'; s=open(p,encoding='utf-8').read()
s=s.replace("    signingConfigs {\n","    signingConfigs {\n        release {\n            storeFile file(findProperty('HB_STORE_FILE'))\n            storePassword findProperty('HB_STORE_PASSWORD')\n            keyAlias findProperty('HB_KEY_ALIAS')\n            keyPassword findProperty('HB_KEY_PASSWORD')\n        }\n",1)
s=re.sub(r"(release \{\n)(\s*// Caution.*?\n\s*// see .*?\n\s*)signingConfig signingConfigs\.debug",r"\1            signingConfig signingConfigs.release",s,count=1,flags=re.S)
s=s.replace("\nandroid {\n","\nandroid {\n    externalNativeBuild { cmake { buildStagingDirectory = file('C:/h') } } // Windows 260-char path workaround\n",1)
open(p,'w',encoding='utf-8',newline='').write(s)
PY
grep -q "signingConfigs.release" android/app/build.gradle || { echo "signing patch failed"; exit 1; }

get() { grep "^$1=" "$PROPS" | cut -d= -f2-; }
cd android
EXPO_PUBLIC_API_URL="$API_URL" ./gradlew.bat app:assembleRelease -x lint -x test -PreactNativeArchitectures=arm64-v8a \
  -PHB_STORE_FILE="$(get storeFile)" -PHB_STORE_PASSWORD="$(get storePassword)" -PHB_KEY_ALIAS="$(get keyAlias)" -PHB_KEY_PASSWORD="$(get keyPassword)"
cp app/build/outputs/apk/release/app-release.apk ../../../HouseBoy-release.apk
echo "Built D:/houseboy/HouseBoy-release.apk -> $API_URL"
