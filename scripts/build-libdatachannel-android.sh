#!/usr/bin/env bash
set -euo pipefail

# Build media-enabled (NO_MEDIA=OFF) libdatachannel-java.so for Android arm64-v8a
# Upstream: pschichtel/libdatachannel-java v0.24.1.1 (MPL-2.0) + Mbed TLS 3.6.5 (Apache-2.0)

OUT_SO="${1:-apps/android/app/src/main/jniLibs/arm64-v8a/libdatachannel-java.so}"
ABI="arm64-v8a"
ANDROID_API="24"
LDC_JAVA_TAG="v0.24.1.1"
MBEDTLS_TAG="v3.6.5"

if [ -f "$OUT_SO" ] && [ -s "$OUT_SO" ]; then
  echo "[libdatachannel] Using cached $OUT_SO ($(ls -lh "$OUT_SO" | awk '{print $5}'))"
  exit 0
fi

# Locate Android NDK on GitHub Actions Linux runner
NDK_DIR="${ANDROID_NDK_HOME:-${ANDROID_NDK_ROOT:-${ANDROID_NDK:-}}}"
if [ -z "$NDK_DIR" ] && [ -n "${ANDROID_SDK_ROOT:-}" ] && [ -d "${ANDROID_SDK_ROOT}/ndk" ]; then
  NDK_DIR="$(ls -d "${ANDROID_SDK_ROOT}/ndk/"* | sort -V | tail -n 1)"
fi
if [ -z "$NDK_DIR" ] && [ -n "${ANDROID_HOME:-}" ] && [ -d "${ANDROID_HOME}/ndk" ]; then
  NDK_DIR="$(ls -d "${ANDROID_HOME}/ndk/"* | sort -V | tail -n 1)"
fi
if [ -z "$NDK_DIR" ] || [ ! -f "$NDK_DIR/build/cmake/android.toolchain.cmake" ]; then
  echo "[libdatachannel] ERROR: Android NDK not found (NDK_DIR='$NDK_DIR')" >&2
  exit 1
fi
echo "[libdatachannel] Using NDK: $NDK_DIR"

WORK_DIR="$(mktemp -d "${RUNNER_TEMP:-/tmp}/ldc-build-XXXXXX")"
trap 'rm -rf "$WORK_DIR"' EXIT

JOBS="$(nproc 2>/dev/null || echo 4)"
TOOLCHAIN="$NDK_DIR/build/cmake/android.toolchain.cmake"
PREFIX="$WORK_DIR/prefix"
mkdir -p "$PREFIX"

# 1. Build Mbed TLS 3.6.5 statically (Apache-2.0)
echo "[libdatachannel] Cloning Mbed TLS ${MBEDTLS_TAG}..."
git clone --depth=1 --branch "$MBEDTLS_TAG" --recurse-submodules --shallow-submodules \
  https://github.com/Mbed-TLS/mbedtls.git "$WORK_DIR/mbedtls"

echo "[libdatachannel] Building Mbed TLS ${MBEDTLS_TAG} (${ABI})..."
cmake -S "$WORK_DIR/mbedtls" -B "$WORK_DIR/mbedtls-build" \
  -G Ninja \
  -DCMAKE_TOOLCHAIN_FILE="$TOOLCHAIN" \
  -DANDROID_ABI="$ABI" \
  -DANDROID_PLATFORM="android-${ANDROID_API}" \
  -DANDROID_STL=c++_static \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
  -DCMAKE_INSTALL_PREFIX="$PREFIX" \
  -DENABLE_TESTING=OFF \
  -DENABLE_PROGRAMS=OFF \
  -DUSE_SHARED_MBEDTLS_LIBRARY=OFF \
  -DUSE_STATIC_MBEDTLS_LIBRARY=ON
cmake --build "$WORK_DIR/mbedtls-build" -j "$JOBS"
cmake --install "$WORK_DIR/mbedtls-build"

# 2. Clone pschichtel/libdatachannel-java v0.24.1.1 + submodules (libdatachannel, libsrtp, usrsctp, libjuice, plog)
echo "[libdatachannel] Cloning libdatachannel-java ${LDC_JAVA_TAG}..."
git clone --depth=1 --branch "$LDC_JAVA_TAG" --recurse-submodules --shallow-submodules \
  https://github.com/pschichtel/libdatachannel-java.git "$WORK_DIR/ldc-java"

# Generate JNI C headers + jni-c-to-java.c via Gradle annotation processor
echo "[libdatachannel] Generating JNI glue via :compileJava..."
(cd "$WORK_DIR/ldc-java" && ./gradlew :compileJava --no-daemon)
test -f "$WORK_DIR/ldc-java/jni/generated/jni-c-to-java.c"

# Relax -Werror in jni/CMakeLists.txt so newer NDK Clang warnings don't abort CI builds
sed -i 's/-Werror //g' "$WORK_DIR/ldc-java/jni/CMakeLists.txt"

# 3. Compile libdatachannel-java.so with NO_MEDIA=OFF (enables SRTP video/audio tracks!) + USE_MBEDTLS=ON
echo "[libdatachannel] Building libdatachannel-java.so (NO_MEDIA=OFF, USE_MBEDTLS=ON, ${ABI})..."
cmake -S "$WORK_DIR/ldc-java/jni" -B "$WORK_DIR/ldc-build" \
  -G Ninja \
  -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
  -DCMAKE_TOOLCHAIN_FILE="$TOOLCHAIN" \
  -DANDROID_ABI="$ABI" \
  -DANDROID_PLATFORM="android-${ANDROID_API}" \
  -DANDROID_STL=c++_static \
  -DCMAKE_BUILD_TYPE=Release \
  -DCMAKE_POSITION_INDEPENDENT_CODE=ON \
  -DCMAKE_PREFIX_PATH="$PREFIX" \
  -DMbedTLS_DIR="$PREFIX/lib/cmake/MbedTLS" \
  -DPROJECT_VERSION="0.24.1.1" \
  -DNO_WEBSOCKET=ON \
  -DNO_MEDIA=OFF \
  -DNO_TESTS=ON \
  -DNO_EXAMPLES=ON \
  -DUSE_MBEDTLS=ON \
  -DUSE_GNUTLS=OFF \
  -DUSE_NICE=OFF \
  -DPREFER_SYSTEM_LIB=OFF \
  -DENABLE_MBEDTLS=ON
cmake --build "$WORK_DIR/ldc-build" --target datachannel-java -j "$JOBS"

BUILT_SO="$WORK_DIR/ldc-build/libdatachannel-java.so"
test -f "$BUILT_SO"

# Strip unneeded symbols and verify media JNI exports exist
LLVM_STRIP="$NDK_DIR/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip"
LLVM_NM="$NDK_DIR/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-nm"
if [ -x "$LLVM_STRIP" ]; then
  "$LLVM_STRIP" --strip-unneeded "$BUILT_SO"
fi
if [ -x "$LLVM_NM" ]; then
  "$LLVM_NM" -D "$BUILT_SO" | grep -q "Java_tel_schich_libdatachannel_LibDataChannelNative_rtcAddTrack"
  "$LLVM_NM" -D "$BUILT_SO" | grep -q "Java_tel_schich_libdatachannel_LibDataChannelNative_rtcSendMessage"
  echo "[libdatachannel] Verified rtcAddTrack & rtcSendMessage JNI exports!"
fi

mkdir -p "$(dirname "$OUT_SO")"
cp -f "$BUILT_SO" "$OUT_SO"
ls -lh "$OUT_SO"
