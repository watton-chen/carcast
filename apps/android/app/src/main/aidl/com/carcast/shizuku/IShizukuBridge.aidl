package com.carcast.shizuku;

import android.os.ParcelFileDescriptor;
import android.view.Surface;

interface IShizukuBridge {
    // Shizuku 标准退出方法编号
    void destroy() = 16777114;

    int ping() = 1;

    /**
     * 在 UID 2000 (shell) 进程中创建虚拟副屏，绑定来自主 App 的 Surface，返回 displayId（失败返回 -1）。
     */
    int createVirtualDisplay(String name, int width, int height, int dpi, in Surface surface) = 2;

    void resizeVirtualDisplay(int width, int height, int dpi) = 3;

    void releaseVirtualDisplay() = 4;

    /**
     * 向指定 displayId 注入硬件级触摸事件 (MotionEvent.ACTION_DOWN=0 / UP=1 / MOVE=2)。
     */
    boolean injectTouch(int displayId, int action, float x, float y) = 5;

    /**
     * 向指定 displayId 注入按键事件 (BACK=4, HOME=3, RECENTS=187, VOL_UP=24, VOL_DOWN=25, MUTE=164, MEDIA_*, PASTE=279)。
     */
    boolean injectKey(int displayId, int keyCode) = 6;

    /**
     * 以 shell 权限执行受控命令并返回输出。
     */
    String execShell(String command) = 7;

    /**
     * 返回最近一次操作的底层详细错误信息，便于排查。
     */
    String getLastError() = 8;

    /**
     * 控制物理主屏供电开关（scrcpy --turn-screen-off 原理）：关屏省电防烧屏且不中断投屏推流。
     */
    boolean setPhysicalScreenPower(boolean on) = 9;

    /**
     * 定向将指定应用启动到目标虚拟副屏 displayId。
     */
    boolean launchAppOnDisplay(String packageName, String activityName, int displayId) = 10;

    /**
     * 动态调节目标虚拟副屏 DPI 缩放密度。
     */
    boolean setVirtualDisplayDensity(int displayId, int dpi) = 11;

    /**
     * 为目标虚拟副屏开启/关闭忽略应用竖屏锁定请求（配合车机横屏体验）。
     */
    boolean setIgnoreOrientationRequest(int displayId, boolean ignore) = 12;

    /**
     * 授予本应用 PROJECT_MEDIA appops 权限，减少主屏录屏确认弹窗摩擦。
     */
    boolean grantProjectMediaOp(String packageName) = 13;

    /**
     * 按指定窗口模式（0=默认, 1=强制横屏全屏, 5=自由浮窗）将应用启动到目标虚拟副屏。
     */
    boolean launchAppWithMode(String packageName, String activityName, int displayId, int windowingMode) = 14;

    /**
     * 为虚拟副屏开启/关闭全套车机横屏与自由窗口系统适配，关闭时自动恢复手机原始系统设置。
     */
    boolean prepareLandscapeVirtualDisplay(int displayId, boolean enable) = 15;

    /**
     * 通过 URI DeepLink（如高德/百度地图一键导航）定向在目标虚拟副屏拉起原生界面。
     */
    boolean launchUriOnDisplay(String uri, String packageName, int displayId, int windowingMode) = 16;

    /**
     * 读取手机当前活跃媒体会话（dumpsys media_session）摘要，供车机主屏显示正在播放曲目。
     */
    String getNowPlayingSummary() = 17;

    /**
     * 在 UID 2000 (com.android.shell) 中以 REMOTE_SUBMIX 打开 48kHz 立体声系统内录，
     * 并通过 Binder 传递跨 SELinux 域的内核管道读端（彻底免 Socket 权限拦截与零回音）。
     */
    ParcelFileDescriptor openAudioStream() = 18;

    /**
     * 立即停止 UID 2000 REMOTE_SUBMIX 系统内录并释放音频路由（秒回手机/车载蓝牙）。
     */
    void stopAudioStream() = 19;

    /**
     * 独立副屏电源组定向唤醒：手机物理锁屏后仅唤醒独立 DisplayGroup 副屏，绝不误点亮手机主屏。
     * 若副屏已隔离且保持/恢复 STATE_ON 返回 true；若被 ROM 强制并入默认组 0 导致无法独立唤醒则返回 false。
     */
    boolean ensureVirtualDisplayAwake(int displayId) = 20;

    /**
     * 向指定 displayId 注入完整多指硬件触控事件（最多 5 指，支持地图双指捏合缩放与旋转）。
     * actionMasked: ACTION_DOWN=0, ACTION_UP=1, ACTION_MOVE=2, ACTION_CANCEL=3, ACTION_POINTER_DOWN=5, ACTION_POINTER_UP=6
     */
    boolean injectMultiTouch(int displayId, int actionMasked, int actionIndex, in int[] pointerIds, in float[] xs, in float[] ys) = 21;

    /**
     * 查询当前所有屏幕（主屏 0 及虚拟副屏）的可见运行任务列表，每行格式：
     * displayId|taskId|packageName|windowingMode|left,top,right,bottom
     */
    String listRunningTasks() = 22;

    /**
     * 无损迁移活体任务到目标屏幕并设置窗口模式与矩形坐标（right<=left 或 bottom<=top 时按全屏处理）。
     */
    boolean moveTaskToDisplay(int taskId, int targetDisplayId, int windowingMode, int left, int top, int right, int bottom) = 23;

    /**
     * 以指定窗口模式与自由窗口矩形将应用打开或无损迁入目标虚拟副屏。
     */
    boolean launchAppWithBounds(String packageName, String activityName, int displayId, int windowingMode, int left, int top, int right, int bottom) = 24;

    /**
     * 实时调整已有任务窗口模式与像素坐标（用于 6:4 / 5:5 / 7:3 切换、左右互换与恢复全屏）。
     */
    boolean resizeTaskBounds(int taskId, int windowingMode, int left, int top, int right, int bottom) = 25;

    /**
     * 关闭副屏中的指定任务。
     */
    boolean removeTask(int taskId) = 26;
}
