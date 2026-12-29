plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

android {
    namespace = "com.carcast"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.carcast.android"
        minSdk = 29
        targetSdk = 35
        versionCode = 2702
        versionName = "2.7.2"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        resourceConfigurations += listOf("zh", "en")
        ndk {
            abiFilters += listOf("arm64-v8a")
        }
    }

    signingConfigs {
        // 固定开发/侧载签名证书，避免 GitHub Actions 每次新建 VM 随机生成 debug.keystore 导致覆盖安装提示「签名不一致」
        val fixedDebugKs = file("debug.keystore")
        if (fixedDebugKs.exists()) {
            getByName("debug") {
                storeFile = fixedDebugKs
                storePassword = "android"
                keyAlias = "jycastdebug"
                keyPassword = "android"
            }
        }

        val ksPath = System.getenv("CARCAST_KEYSTORE_PATH")
        if (!ksPath.isNullOrBlank() && file(ksPath).exists()) {
            create("release") {
                storeFile = file(ksPath)
                storePassword = System.getenv("CARCAST_KEYSTORE_PASSWORD") ?: ""
                keyAlias = System.getenv("CARCAST_KEY_ALIAS") ?: ""
                keyPassword = System.getenv("CARCAST_KEY_PASSWORD") ?: ""
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val relSigning = signingConfigs.findByName("release")
            signingConfig = relSigning ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    testOptions {
        unitTests.all {
            it.testLogging {
                events("failed")
                exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
                showStackTraces = true
            }
        }
    }
    buildFeatures {
        compose = true
        aidl = true
        buildConfig = true
    }
    packaging {
        jniLibs {
            useLegacyPackaging = true
        }
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1,INDEX.LIST,io.netty.versions.properties,DEPENDENCIES,LICENSE*,NOTICE*,*.txt,*.md}"
            excludes += "/META-INF/versions/9/OSGI-INF/MANIFEST.MF"
            excludes += "/META-INF/com.android.tools/**"
            excludes += "/META-INF/proguard/**"
            excludes += "/META-INF/BC*.DSA"
            excludes += "/META-INF/BC*.SF"
            excludes += "DebugProbesKt.bin"
            excludes += "kotlin-tooling-metadata.json"
        }
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2024.12.01")
    implementation(composeBom)
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    implementation("androidx.activity:activity-compose:1.9.3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.documentfile:documentfile:1.0.1")

    // 内嵌 HTTP + WebSocket + Range 服务器 (Ktor CIO)
    val ktorVersion = "2.3.13"
    implementation("io.ktor:ktor-server-core:$ktorVersion")
    implementation("io.ktor:ktor-server-cio:$ktorVersion")
    implementation("io.ktor:ktor-server-websockets:$ktorVersion")
    implementation("io.ktor:ktor-server-partial-content:$ktorVersion")
    implementation("io.ktor:ktor-server-auto-head-response:$ktorVersion")

    // 硬件 H.264 WebRTC（主屏/独立副屏投屏）
    implementation("io.getstream:stream-webrtc-android:1.3.4")

    // 零转码 H.264 + Opus RED WebRTC 引擎（手车互联模块，MPL-2.0；配合 CI 源码编译的 NO_MEDIA=OFF arm64-v8a libdatachannel-java.so）
    implementation("tel.schich:libdatachannel-java:0.24.1.1")
    implementation("org.slf4j:slf4j-nop:2.0.17")

    // 内置无线调试引擎 (Android 11+ mDNS + SPAKE2 + TLS 1.3，免装 Shizuku 等任何第三方管理器)
    implementation("com.github.MuntashirAkon:libadb-android:3.1.1")
    implementation("org.bouncycastle:bcpkix-jdk15to18:1.81")
    implementation("org.conscrypt:conscrypt-android:2.5.3")

    // 同源轻量 Lottie 微动效（与车机 Web 端共享 4 套极越光场 JSON，严守 LTPO 1Hz 暂停策略）
    implementation("com.airbnb.android:lottie-compose:6.6.2")

    // Kotlin 序列化与协程
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.7.3")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.9.0")

    testImplementation("junit:junit:4.13.2")
}
