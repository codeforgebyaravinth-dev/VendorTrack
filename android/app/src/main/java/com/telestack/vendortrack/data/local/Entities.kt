package com.telestack.vendortrack.data.local

import androidx.room.Entity
import androidx.room.PrimaryKey

@Entity(tableName = "vendors")
data class VendorEntity(
    @PrimaryKey val id: String,
    val name: String,
    val phone: String?,
    val email: String?,
    val address: String?,
    val gstNumber: String?,
    val notes: String?,
    val isActive: Boolean,
    val deletedAt: String?,
    val updatedAt: String
)

@Entity(tableName = "products")
data class ProductEntity(
    @PrimaryKey val id: String,
    val name: String,
    val sku: String?,
    val unit: String,
    val brandName: String?,
    val latestPrice: Double?,
    val latestUnit: String?,
    val latestPurchaseDate: String?,
    val latestVendorId: String?,
    val latestVendorName: String?,
    val notes: String?,
    val deletedAt: String?,
    val updatedAt: String
)

@Entity(tableName = "purchases")
data class PurchaseEntity(
    @PrimaryKey val id: String,
    val entryMode: String, // ITEM_WISE | IMAGE_NOTE
    val recordType: String = "PURCHASE", // PURCHASE | ENQUIRY
    val billNumber: String? = null,
    val vendorId: String?,
    val vendorName: String?,
    val productId: String?,
    val productName: String?,
    val brandName: String?,
    val quantity: Double?,
    val unit: String?,
    val unitPrice: Double?,
    val totalPrice: Double?,
    val purchaseDate: String,
    val notes: String?,
    val createdByName: String?,
    val attachmentCount: Int,
    val firstAttachmentId: String?,
    val pendingSync: Boolean = false,
    val deletedAt: String?,
    val updatedAt: String,
    val rawRateText: String? = null,
    val discountNote: String? = null,
    val gstPercent: Double? = null
)

@Entity(tableName = "orders")
data class OrderEntity(
    @PrimaryKey val id: String,
    val orderNumber: String,
    val entryMode: String, // ITEM_WISE | IMAGE_NOTE
    val vendorId: String,
    val vendorName: String?,
    val orderDate: String,
    val expectedDate: String? = null,
    val status: String, // ORDERED | PARTIALLY_RECEIVED | RECEIVED | CANCELLED
    val notes: String?,
    val createdByName: String?,
    val itemsSummary: String,
    val attachmentCount: Int,
    val pendingSync: Boolean = false,
    val deletedAt: String?,
    val updatedAt: String
)

@Entity(tableName = "order_items")
data class OrderItemEntity(
    @PrimaryKey val id: String,
    val orderId: String,
    val productId: String,
    val productName: String,
    val orderedQty: Double,
    val receivedQty: Double,
    val unit: String,
    val expectedPrice: Double?
)

@Entity(tableName = "attachments")
data class AttachmentEntity(
    @PrimaryKey val id: String,
    val originalName: String,
    val mimeType: String,
    val sizeBytes: Int,
    val purchaseId: String?,
    val orderId: String?,
    val receiptId: String?,
    val localPath: String? = null
)

@Entity(tableName = "pending_mutations")
data class PendingMutationEntity(
    @PrimaryKey val clientMutationId: String,
    val type: String, // PURCHASE | ORDER | RECEIVE_ORDER
    val targetOrderId: String?,
    val payloadJson: String,
    val localPhotoPath: String?,
    val createdAt: Long
)
