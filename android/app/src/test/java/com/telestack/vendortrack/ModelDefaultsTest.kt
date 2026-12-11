package com.telestack.vendortrack

import com.telestack.vendortrack.data.remote.CreateOrderRequest
import com.telestack.vendortrack.data.remote.CreatePurchaseRequest
import org.junit.Assert.assertEquals
import org.junit.Test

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
}
