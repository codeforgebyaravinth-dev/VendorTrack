package com.telestack.vendortrack.data.remote

data class HealthResponse(val status: String, val service: String)

data class LoginRequest(
    val email: String,
    val password: String,
    val deviceId: String = "android-app"
)

data class RefreshRequest(
    val refreshToken: String
)

data class ChangePasswordRequest(
    val currentPassword: String,
    val newPassword: String
)

data class AuthResponse(
    val accessToken: String,
    val refreshToken: String,
    val centrifugoToken: String,
    val user: UserDto
)

data class MeResponse(
    val user: UserDto,
    val centrifugoToken: String
)

data class UserCountsDto(
    val purchasesCreated: Int = 0,
    val ordersCreated: Int = 0,
    val receiptsCreated: Int = 0
)

data class UserDto(
    val id: String,
    val email: String,
    val fullName: String,
    val phone: String? = null,
    val employeeCode: String? = null,
    val designation: String? = null,
    val department: String? = null,
    val deviceName: String? = null,
    val address: String? = null,
    val emergencyContact: String? = null,
    val joinedAt: String? = null,
    val notes: String? = null,
    val hasPhoto: Boolean = false,
    val isActive: Boolean = true,
    val isAdmin: Boolean = false,
    val canView: Boolean = true,
    val canCreatePurchase: Boolean = true,
    val canEditPurchase: Boolean = false,
    val canDeletePurchase: Boolean = false,
    val canCreateOrder: Boolean = true,
    val canReceiveOrder: Boolean = true,
    val canManageCatalog: Boolean = true,
    val canExport: Boolean = true,
    val canBulkImport: Boolean = false,
    val _count: UserCountsDto? = null
)

data class StaffDetailDto(
    val id: String,
    val email: String,
    val fullName: String,
    val phone: String? = null,
    val employeeCode: String? = null,
    val designation: String? = null,
    val department: String? = null,
    val deviceName: String? = null,
    val address: String? = null,
    val emergencyContact: String? = null,
    val joinedAt: String? = null,
    val notes: String? = null,
    val hasPhoto: Boolean = false,
    val isActive: Boolean = true,
    val isAdmin: Boolean = false,
    val canView: Boolean = true,
    val canCreatePurchase: Boolean = true,
    val canEditPurchase: Boolean = false,
    val canDeletePurchase: Boolean = false,
    val canCreateOrder: Boolean = true,
    val canReceiveOrder: Boolean = true,
    val canManageCatalog: Boolean = true,
    val canExport: Boolean = true,
    val canBulkImport: Boolean = false,
    val _count: UserCountsDto? = null,
    val refreshTokens: List<RefreshSessionDto> = emptyList()
)

data class RefreshSessionDto(
    val id: String,
    val deviceId: String? = null,
    val createdAt: String,
    val expiresAt: String
)

data class CreateUserRequest(
    val email: String,
    val fullName: String,
    val password: String,
    val phone: String? = null,
    val employeeCode: String? = null,
    val designation: String? = null,
    val department: String? = null,
    val deviceName: String? = null,
    val isAdmin: Boolean = false,
    val canView: Boolean = true,
    val canCreatePurchase: Boolean = true,
    val canEditPurchase: Boolean = false,
    val canDeletePurchase: Boolean = false,
    val canCreateOrder: Boolean = true,
    val canReceiveOrder: Boolean = true,
    val canManageCatalog: Boolean = false,
    val canExport: Boolean = true,
    val canBulkImport: Boolean = false
)

data class UpdateUserRequest(
    val email: String? = null,
    val fullName: String? = null,
    val phone: String? = null,
    val employeeCode: String? = null,
    val designation: String? = null,
    val department: String? = null,
    val deviceName: String? = null,
    val address: String? = null,
    val emergencyContact: String? = null,
    val notes: String? = null,
    val isActive: Boolean? = null,
    val isAdmin: Boolean? = null,
    val canView: Boolean? = null,
    val canCreatePurchase: Boolean? = null,
    val canEditPurchase: Boolean? = null,
    val canDeletePurchase: Boolean? = null,
    val canCreateOrder: Boolean? = null,
    val canReceiveOrder: Boolean? = null,
    val canManageCatalog: Boolean? = null,
    val canExport: Boolean? = null,
    val canBulkImport: Boolean? = null
)

data class ResetPasswordRequest(val password: String)

data class UpdateSelfProfileRequest(
    val phone: String? = null,
    val address: String? = null,
    val emergencyContact: String? = null
)

data class BrandDto(val id: String, val name: String)

data class VendorDto(
    val id: String,
    val name: String,
    val phone: String? = null,
    val email: String? = null,
    val address: String? = null,
    val gstNumber: String? = null,
    val notes: String? = null,
    val isActive: Boolean = true,
    val deletedAt: String? = null,
    val updatedAt: String
)

data class CreateVendorRequest(
    val name: String,
    val phone: String? = null,
    val email: String? = null,
    val address: String? = null,
    val gstNumber: String? = null,
    val notes: String? = null
)

data class UpdateVendorRequest(
    val name: String? = null,
    val phone: String? = null,
    val email: String? = null,
    val address: String? = null,
    val gstNumber: String? = null,
    val notes: String? = null
)

data class ProductDto(
    val id: String,
    val name: String,
    val sku: String? = null,
    val unit: String = "pcs",
    val brand: BrandDto? = null,
    val latestPrice: Double? = null,
    val latestUnit: String? = null,
    val latestPurchaseDate: String? = null,
    val latestVendorId: String? = null,
    val notes: String? = null,
    val deletedAt: String? = null,
    val updatedAt: String
)

data class VendorPriceComparisonDto(
    val vendorId: String,
    val vendorName: String,
    val latestPrice: Double,
    val lowestPrice: Double,
    val unit: String? = null,
    val lastDate: String,
    val purchaseCount: Int
)

data class CreateProductRequest(
    val name: String,
    val unit: String = "pcs",
    val brandName: String? = null,
    val sku: String? = null,
    val notes: String? = null
)

data class UpdateProductRequest(
    val name: String? = null,
    val unit: String? = null,
    val brandName: String? = null,
    val sku: String? = null,
    val notes: String? = null
)

data class AttachmentDto(
    val id: String,
    val originalName: String,
    val mimeType: String,
    val sizeBytes: Int,
    val purchaseId: String? = null,
    val orderId: String? = null,
    val receiptId: String? = null
)

data class NamedRefDto(val id: String, val fullName: String? = null, val name: String? = null)

data class PurchaseDto(
    val id: String,
    val entryMode: String,
    val recordType: String = "PURCHASE",
    val billNumber: String? = null,
    val batchId: String? = null,
    val vendorId: String? = null,
    val productId: String? = null,
    val quantity: Double? = null,
    val unit: String? = null,
    val unitPrice: Double? = null,
    val totalPrice: Double? = null,
    val purchaseDate: String,
    val notes: String? = null,
    val createdBy: NamedRefDto? = null,
    val attachments: List<AttachmentDto> = emptyList(),
    val deletedAt: String? = null,
    val updatedAt: String
)

data class CreatePurchaseRequest(
    val entryMode: String = "ITEM_WISE",
    val recordType: String = "PURCHASE",
    val billNumber: String? = null,
    val vendorId: String? = null,
    val productId: String? = null,
    val quantity: Double? = null,
    val unit: String? = null,
    val unitPrice: Double? = null,
    val purchaseDate: String? = null,
    val notes: String? = null,
    val clientMutationId: String
)

data class UpdatePurchaseRequest(
    val vendorId: String? = null,
    val productId: String? = null,
    val quantity: Double? = null,
    val unit: String? = null,
    val unitPrice: Double? = null,
    val purchaseDate: String? = null,
    val notes: String? = null
)

data class OrderItemDto(
    val id: String,
    val orderId: String,
    val productId: String,
    val orderedQty: Double,
    val receivedQty: Double,
    val unit: String,
    val expectedPrice: Double? = null
)

data class OrderReceiptDto(
    val id: String,
    val receivedDate: String,
    val notes: String? = null,
    val markComplete: Boolean = false
)

data class OrderDto(
    val id: String,
    val orderNumber: String,
    val entryMode: String,
    val vendorId: String,
    val orderDate: String,
    val expectedDate: String? = null,
    val status: String,
    val notes: String? = null,
    val createdBy: NamedRefDto? = null,
    val items: List<OrderItemDto> = emptyList(),
    val receipts: List<OrderReceiptDto> = emptyList(),
    val attachments: List<AttachmentDto> = emptyList(),
    val deletedAt: String? = null,
    val updatedAt: String
)

data class CreateOrderItemRequest(
    val productId: String,
    val orderedQty: Double,
    val unit: String = "pcs",
    val expectedPrice: Double? = null
)

data class CreateOrderRequest(
    val entryMode: String = "ITEM_WISE",
    val vendorId: String,
    val orderDate: String? = null,
    val notes: String? = null,
    val items: List<CreateOrderItemRequest>? = null,
    val clientMutationId: String
)

data class UpdateOrderRequest(
    val vendorId: String? = null,
    val orderDate: String? = null,
    val notes: String? = null
)

data class ReceiveOrderItemRequest(
    val orderItemId: String,
    val quantityReceived: Double,
    val unitPrice: Double? = null
)

data class ReceiveOrderRequest(
    val notes: String? = null,
    val markComplete: Boolean = false,
    val createPurchases: Boolean = true,
    val items: List<ReceiveOrderItemRequest> = emptyList(),
    val clientMutationId: String
)

data class SyncPullResponse(
    val serverTime: String,
    val vendors: List<VendorDto>,
    val brands: List<BrandDto>,
    val products: List<ProductDto>,
    val purchases: List<PurchaseDto>,
    val orders: List<OrderDto>
)
