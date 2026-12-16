package com.telestack.vendortrack

import com.google.gson.JsonParser
import com.telestack.vendortrack.data.remote.CreateOrderRequest
import com.telestack.vendortrack.data.remote.CreatePurchaseRequest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ModelDefaultsTest {
    @Test
    fun purchaseDefaultsToItemWise() {
        val req = CreatePurchaseRequest(clientMutationId = "mut-1")
        assertEquals("ITEM_WISE", req.entryMode)
    }

    @Test
    fun orderDefaultsToItemWise() {
        val req = CreateOrderRequest(vendorId = "v1", clientMutationId = "mut-2")
        assertEquals("ITEM_WISE", req.entryMode)
    }

    @Test
    fun lottieAssetsAreValidAnimations() {
        val lottieDir = listOf(
            File("src/main/assets/lottie"),
            File("app/src/main/assets/lottie")
        ).first { it.exists() }

        val expected = listOf("hero_trade.json", "empty_search.json", "success_pulse.json")
        expected.forEach { name ->
            val file = File(lottieDir, name)
            assertTrue("Missing $name", file.exists())
            val obj = JsonParser.parseString(file.readText()).asJsonObject
            assertTrue("$name missing version", obj.has("v"))
            assertTrue("$name missing layers", obj.getAsJsonArray("layers").size() > 0)
            assertTrue("$name width > 0", obj.get("w").asInt > 0)
            assertTrue("$name height > 0", obj.get("h").asInt > 0)
        }
    }
}
