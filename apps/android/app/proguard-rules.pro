# CarCast Release R8 / ProGuard 规则（保留 Shizuku AIDL、WebRTC JNI、Ktor 与 kotlinx.serialization）

-keep class androidx.annotation.Keep
-keep @androidx.annotation.Keep class * { *; }
-keepclasseswithmembers class * {
    @androidx.annotation.Keep <methods>;
}
-keepclasseswithmembers class * {
    @androidx.annotation.Keep <fields>;
}

# 内置 UID 2000 无线调试与 app_process 守护引擎（AIDL + LibADB + Conscrypt + 精准 BouncyCastle）
-keep class com.carcast.shizuku.** { *; }
-keep class com.carcast.shell.** { *; }
-keep class io.github.muntashirakon.adb.** { *; }
-keep class io.github.muntashirakon.crypto.** { *; }
-dontwarn io.github.muntashirakon.**
-keep class org.conscrypt.** { *; }
-dontwarn org.conscrypt.**
# 仅保留无线 ADB 与 Android Auto TLS 实际依赖的 BouncyCastle 证书/签名/JCE 提供者，让 R8 彻底剥离数 MB 冗余算法（PQC/PGP/旧对称加密等）
-keep class org.bouncycastle.jce.provider.BouncyCastleProvider { *; }
-keep class org.bouncycastle.jcajce.provider.asymmetric.rsa.** { *; }
-keep class org.bouncycastle.jcajce.provider.asymmetric.ec.** { *; }
-keep class org.bouncycastle.jcajce.provider.asymmetric.x509.** { *; }
-keep class org.bouncycastle.jcajce.provider.asymmetric.RSA* { *; }
-keep class org.bouncycastle.jcajce.provider.asymmetric.EC* { *; }
-keep class org.bouncycastle.jcajce.provider.asymmetric.X509* { *; }
-keep class org.bouncycastle.jcajce.provider.digest.SHA* { *; }
-keep class org.bouncycastle.jcajce.provider.digest.MD5* { *; }
-keep class org.bouncycastle.jcajce.provider.symmetric.AES* { *; }
-keep class org.bouncycastle.jcajce.provider.symmetric.PBE* { *; }
-keep class org.bouncycastle.jcajce.provider.keystore.** { *; }
-keep class org.bouncycastle.jcajce.provider.drbg.** { *; }
-keep class org.bouncycastle.asn1.x500.** { *; }
-keep class org.bouncycastle.asn1.x509.** { *; }
-keep class org.bouncycastle.asn1.pkcs.** { *; }
-keep class org.bouncycastle.cert.** { *; }
-keep class org.bouncycastle.operator.** { *; }
-dontwarn org.bouncycastle.**
-dontwarn javax.naming.**

# WebRTC Native JNI 回调必须完整保留
-keep class org.webrtc.** { *; }
-dontwarn org.webrtc.**

# libdatachannel-java Native JNI 与回调必须完整保留（手车互联零转码 WebRTC）
-keep class tel.schich.libdatachannel.** { *; }
-dontwarn tel.schich.libdatachannel.**
-dontwarn org.eclipse.jdt.annotation.**

# kotlinx.serialization 数据模型
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.carcast.model.**$$serializer { *; }
-keepclassmembers class com.carcast.model.** {
    *** Companion;
}
-keepclasseswithmembers class com.carcast.model.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.carcast.update.**$$serializer { *; }
-keepclassmembers class com.carcast.update.** {
    *** Companion;
}
-keepclasseswithmembers class com.carcast.update.** {
    kotlinx.serialization.KSerializer serializer(...);
}

# Ktor CIO & Coroutines（仅保留反射加载与引擎核心，允许 R8 裁剪未使用插件）
-keep class io.ktor.server.cio.** { *; }
-keep class io.ktor.server.engine.** { *; }
-keep class io.ktor.server.websocket.** { *; }
-keep class io.ktor.network.** { *; }
-dontwarn io.ktor.**
-dontwarn org.slf4j.**
-dontwarn java.lang.instrument.**
-dontwarn sun.misc.**

# Lottie Compose（仅保留公开与反射渲染类）
-keep class com.airbnb.lottie.LottieComposition { *; }
-keep class com.airbnb.lottie.LottieDrawable { *; }
-keep class com.airbnb.lottie.compose.** { *; }
-dontwarn com.airbnb.lottie.**
-dontwarn okio.**
-dontwarn org.codehaus.mojo.animal_sniffer.**
-dontwarn javax.annotation.**

# Release 包剥离冗余调试日志调用，进一步收敛体积与运行时开销
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
}
