# JY Cast Third-Party Open Source Notices

JY Cast is distributed under the MIT License. The Android app includes the following third-party open-source components:

## 1. libdatachannel-java 0.24.1.1 / libdatachannel 0.24.1 / libjuice — MPL-2.0
- Upstream: https://github.com/pschichtel/libdatachannel-java
- Upstream: https://github.com/paullouisageneau/libdatachannel
- License: Mozilla Public License Version 2.0 (https://www.mozilla.org/en-US/MPL/2.0/)
- Build Note: The Android `arm64-v8a` `libdatachannel-java.so` binary is built from upstream source in CI (`scripts/build-libdatachannel-android.sh`) with media transport enabled (`NO_MEDIA=OFF`) and Mbed TLS (`USE_MBEDTLS=ON`).

## 2. Mbed TLS 3.6.5 — Apache-2.0 (elected under Apache-2.0 OR GPL-2.0-or-later)
- Upstream: https://github.com/Mbed-TLS/mbedtls
- License: Apache License, Version 2.0

## 3. libsrtp 2.7.0 & usrsctp — BSD-3-Clause
- Bundled statically via libdatachannel submodules for SRTP media encryption and SCTP DataChannel transport.

## 4. plog & SLF4J NOP 2.0.17 — MIT
- Logging facade and C++ header-only logging library.

## 5. Ktor, Jetpack Compose, Stream WebRTC, libadb-android, Conscrypt, Lottie — Apache-2.0 / MIT
- Core Android UI, embedded HTTP/WebSocket server, wireless ADB engine, and animation runtime.
