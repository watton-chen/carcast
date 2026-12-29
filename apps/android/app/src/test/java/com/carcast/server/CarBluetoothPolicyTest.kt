package com.carcast.server

import com.carcast.model.AppPreferences
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CarBluetoothPolicyTest {

    @Test
    fun matchesTargetCar_disabledAlwaysFalse() {
        val prefs = AppPreferences(
            autoStartOnCarBluetooth = false,
            carBluetoothAddress = "AA:BB:CC:DD:EE:FF"
        )
        assertFalse(CarBluetoothPolicy.matchesTargetCar(prefs, "AA:BB:CC:DD:EE:FF", "极越07"))
    }

    @Test
    fun matchesTargetCar_pinnedMacCaseInsensitiveAndStrict() {
        val prefs = AppPreferences(
            autoStartOnCarBluetooth = true,
            carBluetoothAddress = "aa:bb:cc:dd:ee:ff",
            carBluetoothName = "我的爱车"
        )
        assertTrue(CarBluetoothPolicy.matchesTargetCar(prefs, "AA:BB:CC:DD:EE:FF", "任意名字"))
        // 即使名称含关键词，只要已绑定 MAC 且不匹配，绝不误触其他设备
        assertFalse(CarBluetoothPolicy.matchesTargetCar(prefs, "11:22:33:44:55:66", "极越01"))
        assertFalse(CarBluetoothPolicy.matchesTargetCar(prefs, null, "极越01"))
    }

    @Test
    fun matchesTargetCar_keywordFallbackWhenNoPinnedMac() {
        val prefs = AppPreferences(
            autoStartOnCarBluetooth = true,
            carBluetoothAddress = ""
        )
        assertTrue(CarBluetoothPolicy.matchesTargetCar(prefs, "11:22:33:44:55:66", "极越07 车机"))
        assertTrue(CarBluetoothPolicy.matchesTargetCar(prefs, "11:22:33:44:55:66", "JIYUE_BT_01"))
        assertTrue(CarBluetoothPolicy.matchesTargetCar(prefs, "11:22:33:44:55:66", "ROBO-X"))
        assertFalse(CarBluetoothPolicy.matchesTargetCar(prefs, "11:22:33:44:55:66", "AirPods Pro"))
        assertFalse(CarBluetoothPolicy.matchesTargetCar(prefs, "11:22:33:44:55:66", "OPPO Watch"))
    }

    @Test
    fun shouldAutoStopAfterGrace_onlyWhenIdleAndEnabled() {
        val enabled = AppPreferences(
            autoStartOnCarBluetooth = true,
            autoStopOnCarBluetoothDisconnect = true
        )
        assertTrue(CarBluetoothPolicy.shouldAutoStopAfterGrace(enabled, connectedClients = 0, casting = false, carLinkActive = false))
        assertFalse(CarBluetoothPolicy.shouldAutoStopAfterGrace(enabled, connectedClients = 1, casting = false, carLinkActive = false))
        assertFalse(CarBluetoothPolicy.shouldAutoStopAfterGrace(enabled, connectedClients = 0, casting = true, carLinkActive = false))
        assertFalse(CarBluetoothPolicy.shouldAutoStopAfterGrace(enabled, connectedClients = 0, casting = false, carLinkActive = true))

        val stopDisabled = enabled.copy(autoStopOnCarBluetoothDisconnect = false)
        assertFalse(CarBluetoothPolicy.shouldAutoStopAfterGrace(stopDisabled, connectedClients = 0, casting = false, carLinkActive = false))
    }
}
