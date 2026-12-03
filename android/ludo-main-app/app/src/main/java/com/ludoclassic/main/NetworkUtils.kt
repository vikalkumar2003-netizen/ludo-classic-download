package com.ludoclassic.main

import java.net.Inet4Address
import java.net.NetworkInterface

/**
 * Discovers Phone 1's active local Wi-Fi or Android Mobile Hotspot IPv4 address
 * strictly offline without querying any external service.
 */
object NetworkUtils {
    private val PREFERRED_PREFIXES = listOf("wlan", "ap", "swlan", "softap")

    fun getLocalIpv4Address(): String? {
        val candidates = mutableListOf<Pair<Int, String>>()
        val interfaces = NetworkInterface.getNetworkInterfaces() ?: return null

        for (iface in interfaces) {
            if (!iface.isUp || iface.isLoopback || iface.isVirtual) continue
            val name = iface.name.lowercase()
            val priority = PREFERRED_PREFIXES.indexOfFirst { name.startsWith(it) }
                .let { if (it >= 0) it else 10 }

            for (addr in iface.inetAddresses) {
                if (addr is Inet4Address && !addr.isLoopbackAddress && !addr.isLinkLocalAddress) {
                    val host = addr.hostAddress ?: continue
                    if (isPrivateLanIp(host)) {
                        candidates.add(priority to host)
                    }
                }
            }
        }

        return candidates.minByOrNull { it.first }?.second
    }

    private fun isPrivateLanIp(ip: String): Boolean {
        return ip.startsWith("192.168.") ||
            ip.startsWith("10.") ||
            ip.matches(Regex("^172\\.(1[6-9]|2[0-9]|3[0-1])\\..*"))
    }
}
