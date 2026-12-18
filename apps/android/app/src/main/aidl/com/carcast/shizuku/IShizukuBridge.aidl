package com.carcast.shizuku;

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
     * 向指定 displayId 注入按键事件 (KeyEvent.KEYCODE_BACK=4 等)。
     */
    boolean injectKey(int displayId, int keyCode) = 6;

    /**
     * 以 shell 权限执行命令并返回输出（用于 dumpsys 穿透扫描与 am start --display 强拉组件）。
     */
    String execShell(String command) = 7;

    /**
     * 返回最近一次虚拟屏创建等操作的底层详细错误信息，便于排查。
     */
    String getLastError() = 8;
}
