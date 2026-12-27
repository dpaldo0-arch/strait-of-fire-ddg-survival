#!/usr/bin/env bash
set -euo pipefail

ROOT="/home/antigravity/strait-of-fire"
ANDROID_DIR="$ROOT/android"
WEB_DIR="$ROOT/web"
WORK="$ROOT/build/work"
OUT_APK="$ROOT/build/StraitOfFire-DDGSurvival-v1.0.apk"

SDK="/opt/android-sdk"
BT="$SDK/build-tools/35.0.0"
PLATFORM_JAR="$SDK/platforms/android-35/android.jar"
KEYSTORE="$ROOT/android/release-debug.jks"

echo "[1/7] Preparing clean build workspace..."
rm -rf "$WORK"
mkdir -p "$WORK/gen" "$WORK/classes" "$WORK/dex" "$WORK/res_compiled" "$WORK/stage/assets"

echo "[2/7] Generating launcher icons..."
python3 "$ANDROID_DIR/gen_icons.py"

echo "[3/7] Compiling Android resources with aapt2..."
"$BT/aapt2" compile --dir "$ANDROID_DIR/res" -o "$WORK/res_compiled.zip"
"$BT/aapt2" link \
  --manifest "$ANDROID_DIR/AndroidManifest.xml" \
  -I "$PLATFORM_JAR" \
  -o "$WORK/base.apk" \
  --java "$WORK/gen" \
  --auto-add-overlay \
  "$WORK/res_compiled.zip"

echo "[4/7] Compiling Java sources..."
javac -source 11 -target 11 \
  -classpath "$PLATFORM_JAR" \
  -d "$WORK/classes" \
  "$WORK/gen/com/straitoffire/ddg/R.java" \
  "$ANDROID_DIR/src/com/straitoffire/ddg/MainActivity.java"

echo "[5/7] Converting bytecode to DEX with d8..."
"$BT/d8" --lib "$PLATFORM_JAR" --min-api 26 --output "$WORK/dex" $(find "$WORK/classes" -name '*.class')

echo "[6/7] Packaging web 3D game assets and DEX into APK..."
cp "$WORK/base.apk" "$WORK/unsigned.apk"
cp "$WORK/dex/classes.dex" "$WORK/stage/classes.dex"
cp -r "$WEB_DIR"/* "$WORK/stage/assets/"
(cd "$WORK/stage" && zip -q -r -0 "$WORK/unsigned.apk" assets && zip -q "$WORK/unsigned.apk" classes.dex)

"$BT/zipalign" -f -p 4 "$WORK/unsigned.apk" "$WORK/aligned.apk"

echo "[7/7] Signing & verifying APK..."
if [ ! -f "$KEYSTORE" ]; then
  keytool -genkeypair -v \
    -keystore "$KEYSTORE" \
    -alias straitoffire \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass android -keypass android \
    -dname "CN=StraitOfFire,OU=Arcade,O=StraitOfFire,L=NA,S=NA,C=US" >/dev/null 2>&1
fi

"$BT/apksigner" sign \
  --ks "$KEYSTORE" \
  --ks-key-alias straitoffire \
  --ks-pass pass:android \
  --key-pass pass:android \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --v3-signing-enabled true \
  --out "$OUT_APK" \
  "$WORK/aligned.apk"

"$BT/apksigner" verify --verbose "$OUT_APK"
ls -lh "$OUT_APK"
echo "BUILD SUCCESS: $OUT_APK"
