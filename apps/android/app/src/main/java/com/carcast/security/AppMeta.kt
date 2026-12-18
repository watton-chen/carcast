package com.carcast.security

import com.carcast.BuildConfig

object AppMeta {
    const val APP_NAME = "JY Cast"
    val VERSION_NAME: String get() = BuildConfig.VERSION_NAME
    val VERSION_CODE: Int get() = BuildConfig.VERSION_CODE
    const val POLICY_VERSION = "2026.12"
    const val COPYRIGHT = "© 2026 JY Cast"
    const val REPO_URL = "https://github.com/watton-chen/carcast"
}
