#!/usr/bin/env bash
# Compila cucurucho.apk. Necesita Node 22, JDK 17 y el SDK de Android (ANDROID_HOME).
set -euo pipefail
cd "$(dirname "$0")"
: "${EXPO_PUBLIC_SUPABASE_URL:?Falta EXPO_PUBLIC_SUPABASE_URL}" "${EXPO_PUBLIC_SUPABASE_KEY:?Falta EXPO_PUBLIC_SUPABASE_KEY}"
npx expo prebuild -p android --clean --no-install
firma=()
if [ -n "${FIRMA_BASE64:-}" ]; then
  llave="$(mktemp)"; trap 'rm -f "$llave"' EXIT
  printf '%s' "$FIRMA_BASE64" | base64 -d > "$llave"
  firma=("-Pandroid.injected.signing.store.file=$llave" "-Pandroid.injected.signing.store.password=$FIRMA_CLAVE"
    "-Pandroid.injected.signing.key.alias=cucurucho" "-Pandroid.injected.signing.key.password=$FIRMA_CLAVE")
else
  echo "Aviso: sin FIRMA_BASE64 se firma con la llave de pruebas." >&2
fi
(cd android && ./gradlew assembleRelease -PreactNativeArchitectures="${ARQUITECTURAS:-arm64-v8a,armeabi-v7a}" "${firma[@]}")
cp android/app/build/outputs/apk/release/app-release.apk cucurucho.apk
ls -lh cucurucho.apk
