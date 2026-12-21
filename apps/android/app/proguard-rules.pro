# CarCast Release R8 / ProGuard 规则（保留 Shizuku AIDL、WebRTC JNI、Ktor 与 kotlinx.serialization）

-keep class androidx.annotation.Keep
-keep @androidx.annotation.Keep class * { *; }
-keepclasseswithmembers class * {
    @androidx.annotation.Keep <methods>;
}
-keepclasseswithmembers class * {
    @androidx.annotation.Keep <fields>;
}

# 内置 UID 2000 无线调试与 app_process 守护引擎（AIDL + LibADB + Conscrypt + BouncyCastle）
-keep class com.carcast.shizuku.** { *; }
-keep class com.carcast.shell.** { *; }
-keep class io.github.muntashirakon.adb.** { *; }
-keep class io.github.muntashirakon.crypto.** { *; }
-dontwarn io.github.muntashirakon.**
-keep class org.conscrypt.** { *; }
-dontwarn org.conscrypt.**
-keep class org.bouncycastle.** { *; }
-dontwarn org.bouncycastle.**
-dontwarn javax.naming.**

# WebRTC Native JNI 回调必须完整保留
-keep class org.webrtc.** { *; }
-dontwarn org.webrtc.**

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

# Ktor CIO & Coroutines
-keep class io.ktor.** { *; }
-dontwarn io.ktor.**
-dontwarn org.slf4j.**
-dontwarn java.lang.instrument.**
-dontwarn sun.misc.**

# Lottie Compose（避免 Release R8 裁剪动画模型反射类）
-keep class com.airbnb.lottie.** { *; }
-dontwarn com.airbnb.lottie.**

# Release 包剥离冗余调试日志调用，进一步收敛体积与运行时开销
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
}
