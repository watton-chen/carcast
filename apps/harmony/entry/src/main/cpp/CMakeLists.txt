cmake_minimum_required(VERSION 3.16)
project(jycast_capture)

set(NATIVERENDER_ROOT_PATH ${CMAKE_CURRENT_SOURCE_DIR})

add_library(jycast_capture SHARED
    screen_capture_napi.cpp
)

target_link_libraries(jycast_capture PUBLIC
    libace_napi.z.so
    libnative_avscreen_capture.so
    libnative_media_venc.so
    libnative_media_codecbase.so
    libnative_media_core.so
    libnative_window.so
    libhilog_ndk.z.so
)
