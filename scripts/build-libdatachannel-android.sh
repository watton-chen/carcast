#!/usr/bin/env bash
set -euo pipefail

# Build media-enabled (NO_MEDIA=OFF) libdatachannel-java.so for Android arm64-v8a
# Upstream: pschichtel/libdatachannel-java v0.24.1.1 (MPL-2.0) + Mbed TLS 3.6.5 (Apache-2.0)

OUT_SO="${1:-apps/android/app/src/main/jniLibs/arm64-v8a/libdatachannel-java.so}"
ABI="arm64-v8a"
ANDROID_API="24"
LDC_JAVA_TAG="v0.24.1.1"
MBEDTLS_VER="3.6.5"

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

# 1. Download pre-generated Mbed TLS 3.6.5 release tarball (zero Python codegen dependencies)
echo "[libdatachannel] Downloading Mbed TLS ${MBEDTLS_VER} release tarball..."
curl -fsSL "https://github.com/Mbed-TLS/mbedtls/releases/download/mbedtls-${MBEDTLS_VER}/mbedtls-${MBEDTLS_VER}.tar.bz2" \
  -o "$WORK_DIR/mbedtls.tar.bz2"
tar -xjf "$WORK_DIR/mbedtls.tar.bz2" -C "$WORK_DIR"
MBEDTLS_SRC="$WORK_DIR/mbedtls-${MBEDTLS_VER}"

# Enable DTLS-SRTP in Mbed TLS 3.6.5 (required by libdatachannel NO_MEDIA=OFF!)
sed -i 's|//#define MBEDTLS_SSL_DTLS_SRTP|#define MBEDTLS_SSL_DTLS_SRTP|' "$MBEDTLS_SRC/include/mbedtls/mbedtls_config.h"
grep -q "^#define MBEDTLS_SSL_DTLS_SRTP" "$MBEDTLS_SRC/include/mbedtls/mbedtls_config.h"

echo "[libdatachannel] Building Mbed TLS ${MBEDTLS_VER} (${ABI})..."
cmake -S "$MBEDTLS_SRC" -B "$WORK_DIR/mbedtls-build" \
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

# Remove MbedTLSConfig.cmake so libdatachannel & libsrtp cleanly use FindMbedTLS.cmake (defines MbedTLS::MbedTLS!)
rm -rf "$PREFIX/lib/cmake"
test -f "$PREFIX/lib/libmbedtls.a"
test -f "$PREFIX/lib/libmbedcrypto.a"
test -f "$PREFIX/lib/libmbedx509.a"

# 2. Clone pschichtel/libdatachannel-java v0.24.1.1 + full submodules
echo "[libdatachannel] Cloning libdatachannel-java ${LDC_JAVA_TAG}..."
git clone --depth=1 --branch "$LDC_JAVA_TAG" \
  https://github.com/pschichtel/libdatachannel-java.git "$WORK_DIR/ldc-java"
(cd "$WORK_DIR/ldc-java" && git submodule update --init --recursive)

# Align compileJava toolchain to JDK 17 (avoids JDK 11 foojay download failures on runner)
sed -i 's/JavaLanguageVersion.of(11)/JavaLanguageVersion.of(17)/g' \
  "$WORK_DIR/ldc-java/conventions/src/main/kotlin/tel.schich.libdatachannel.convention.common.gradle.kts"

# Generate JNI C headers + jni-c-to-java.c via Gradle annotation processor
echo "[libdatachannel] Generating JNI glue via :compileJava..."
(cd "$WORK_DIR/ldc-java" && ./gradlew :compileJava --no-daemon)
test -f "$WORK_DIR/ldc-java/jni/generated/jni-c-to-java.c"

# Patch jni/CMakeLists.txt: enable media (NO_MEDIA OFF), relax -Werror, disable IPO/LTO for NDK static linking
sed -i \
  -e 's/set(NO_MEDIA ON/set(NO_MEDIA OFF/g' \
  -e 's/-Werror //g' \
  -e 's/set(CMAKE_INTERPROCEDURAL_OPTIMIZATION_RELEASE TRUE)/set(CMAKE_INTERPROCEDURAL_OPTIMIZATION_RELEASE FALSE)/g' \
  "$WORK_DIR/ldc-java/jni/CMakeLists.txt"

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
  -DCMAKE_FIND_ROOT_PATH="$PREFIX" \
  -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=BOTH \
  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=BOTH \
  -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=BOTH \
  -DCMAKE_PREFIX_PATH="$PREFIX" \
  -DMbedTLS_INCLUDE_DIR="$PREFIX/include" \
  -DMbedTLS_LIBRARY="$PREFIX/lib/libmbedtls.a" \
  -DMbedCrypto_LIBRARY="$PREFIX/lib/libmbedcrypto.a" \
  -DMbedX509_LIBRARY="$PREFIX/lib/libmbedx509.a" \
  -DMBEDTLS_INCLUDE_DIRS="$PREFIX/include" \
  -DMBEDTLS_LIBRARIES="$PREFIX/lib/libmbedtls.a;$PREFIX/lib/libmbedx509.a;$PREFIX/lib/libmbedcrypto.a" \
  -DPROJECT_VERSION="0.24.1.1" \
  -DNO_WEBSOCKET=ON \
  -DNO_MEDIA=OFF \
  -DNO_TESTS=ON \
  -DNO_EXAMPLES=ON \
  -DUSE_MBEDTLS=ON \
  -DUSE_GNUTLS=OFF \
  -DUSE_NICE=OFF \
  -DPREFER_SYSTEM_LIB=OFF \
  -DENABLE_MBEDTLS=ON \
  -DCRYPTO_LIBRARY=mbedtls \
  -DBUILD_WITH_WARNINGS=OFF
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
  NM_OUT="$("$LLVM_NM" -D "$BUILT_SO")"
  grep -q "Java_tel_schich_libdatachannel_LibDataChannelNative_rtcAddTrack" <<< "$NM_OUT"
  grep -q "Java_tel_schich_libdatachannel_LibDataChannelNative_rtcSendMessage" <<< "$NM_OUT"
  echo "[libdatachannel] Verified rtcAddTrack & rtcSendMessage JNI exports!"
fi

mkdir -p "$(dirname "$OUT_SO")"
cp -f "$BUILT_SO" "$OUT_SO"
ls -lh "$OUT_SO"
