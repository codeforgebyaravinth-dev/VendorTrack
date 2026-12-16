package com.telestack.vendortrack.ui

import android.app.Application
import android.content.Intent
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.pdf.PdfDocument
import android.net.Uri
import androidx.core.content.FileProvider
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import coil.ImageLoader
import com.telestack.vendortrack.data.local.AttachmentEntity
import com.telestack.vendortrack.data.local.DemoSeeder
import com.telestack.vendortrack.data.local.OrderEntity
import com.telestack.vendortrack.data.local.OrderItemEntity
import com.telestack.vendortrack.data.local.OverviewPriceRow
import com.telestack.vendortrack.data.local.ProductEntity
import com.telestack.vendortrack.data.local.PurchaseEntity
import com.telestack.vendortrack.data.local.VendorEntity
import com.telestack.vendortrack.data.local.VendorTrackDatabase
import com.telestack.vendortrack.data.remote.AuditLogDto
import com.telestack.vendortrack.data.remote.ChangePasswordRequest
import com.telestack.vendortrack.data.remote.CreateOrderItemRequest
import com.telestack.vendortrack.data.remote.CreateOrderRequest
import com.telestack.vendortrack.data.remote.CreateProductRequest
import com.telestack.vendortrack.data.remote.CreatePurchaseRequest
import com.telestack.vendortrack.data.remote.CreateUserRequest
import com.telestack.vendortrack.data.remote.CreateVendorRequest
import com.telestack.vendortrack.data.remote.GlobalSearchDto
import com.telestack.vendortrack.data.remote.LoginRequest
import com.telestack.vendortrack.data.remote.NamedRefDto
import com.telestack.vendortrack.data.remote.RateCheckDto
import com.telestack.vendortrack.data.remote.ReceiveOrderItemRequest
import com.telestack.vendortrack.data.remote.ReceiveOrderRequest
import com.telestack.vendortrack.data.remote.ResetPasswordRequest
import com.telestack.vendortrack.data.remote.SearchOrderHit
import com.telestack.vendortrack.data.remote.SearchProductHit
import com.telestack.vendortrack.data.remote.SearchPurchaseHit
import com.telestack.vendortrack.data.remote.SearchVendorHit
import com.telestack.vendortrack.data.remote.SessionStore
import com.telestack.vendortrack.data.remote.StaffDetailDto
import com.telestack.vendortrack.data.remote.TrashResponseDto
import com.telestack.vendortrack.data.remote.UpdateOrderRequest
import com.telestack.vendortrack.data.remote.UpdateProductRequest
import com.telestack.vendortrack.data.remote.UpdatePurchaseRequest
import com.telestack.vendortrack.data.remote.UpdateSelfProfileRequest
import com.telestack.vendortrack.data.remote.UpdateUserRequest
import com.telestack.vendortrack.data.remote.UpdateVendorRequest
import com.telestack.vendortrack.data.remote.UserDto
import com.telestack.vendortrack.data.remote.VendorPriceComparisonDto
import com.telestack.vendortrack.data.remote.VendorTrackApi
import com.telestack.vendortrack.sync.RealtimeClient
import com.telestack.vendortrack.sync.SyncManager
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.flatMapLatest
import kotlinx.coroutines.flow.flowOf
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File
import java.time.Instant
import java.util.UUID

@OptIn(ExperimentalCoroutinesApi::class)
class VendorTrackViewModel(app: Application) : AndroidViewModel(app) {
    private val context = app.applicationContext
    private val db = VendorTrackDatabase.getInstance(context)
    val session = SessionStore(context)
    private val syncManager = SyncManager(context)
    val imageLoader: ImageLoader = VendorTrackApi.createImageLoader(context, session)

    private val realtimeClient = RealtimeClient(session, viewModelScope) {
        refreshSync(silent = true)
    }

    val isDemoMode = MutableStateFlow(session.isDemoMode)
    val isRealtimeConnected: StateFlow<Boolean> = realtimeClient.isConnected
    val serverUrl = MutableStateFlow(session.serverUrl)
    val currentUser = MutableStateFlow(session.currentUser)
    val isSyncing = MutableStateFlow(false)
    val errorMessage = MutableStateFlow<String?>(null)
    val infoMessage = MutableStateFlow<String?>(null)

    private val demoStaffList = MutableStateFlow(DemoSeeder.initialDemoStaff())

    val overviewQuery = MutableStateFlow("")
    val overviewResults: StateFlow<List<OverviewPriceRow>> = overviewQuery
        .flatMapLatest { q ->
            if (q.isBlank()) flowOf(emptyList())
            else {
                val normalized = q.trim().removePrefix("#").trim()
                db.productDao().searchOverviewPrices(normalized)
            }
        }
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val vendors: StateFlow<List<VendorEntity>> = db.vendorDao()
        .observeAllAlphabetical()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val products: StateFlow<List<ProductEntity>> = db.productDao()
        .observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val purchases: StateFlow<List<PurchaseEntity>> = db.purchaseDao()
        .observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val orders: StateFlow<List<OrderEntity>> = db.orderDao()
        .observeAll()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), emptyList())

    val pendingSyncCount: StateFlow<Int> = db.pendingMutationDao()
        .observeCount()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5000), 0)

    val adminUsers = MutableStateFlow<List<UserDto>>(emptyList())
    val auditLogs = MutableStateFlow<List<AuditLogDto>>(emptyList())
    val trashData = MutableStateFlow<TrashResponseDto?>(null)

    init {
        if (session.isDemoMode) {
            currentUser.value = session.currentUser ?: DemoSeeder.demoAdminUser
            syncDemoUsersList()
        } else if (session.accessToken != null) {
            realtimeClient.start()
            refreshSync(silent = true)
        }
    }

    override fun onCleared() {
        realtimeClient.stop()
        super.onCleared()
    }

    fun clearMessages() {
        errorMessage.value = null
        infoMessage.value = null
    }

    fun createCameraTempUri(): Uri {
        val dir = File(context.cacheDir, "camera").apply { mkdirs() }
        val file = File(dir, "cam_${System.currentTimeMillis()}.jpg")
        return FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
    }

    fun attachmentModel(att: AttachmentEntity): Any =
        att.localPath?.let { File(it) }
            ?: "${session.serverUrl.trimEnd('/')}/api/v1/attachments/${att.id}/file"

    fun staffPhotoUrl(userId: String, version: Int = 0): String =
        "${session.serverUrl.trimEnd('/')}/api/v1/users/$userId/photo?v=$version"

    // --- Demo Mode ---

    fun enterDemoMode() {
        viewModelScope.launch {
            clearMessages()
            realtimeClient.stop()
            session.clearAuth()
            session.isDemoMode = true
            session.currentUser = DemoSeeder.demoAdminUser
            isDemoMode.value = true
            currentUser.value = DemoSeeder.demoAdminUser
            demoStaffList.value = DemoSeeder.initialDemoStaff()
            syncDemoUsersList()
            DemoSeeder.seedAll(db, resetExisting = true)
            infoMessage.value = "Demo Mode loaded with 14 vendors & 16 items"
        }
    }

    fun resetDemoData() {
        viewModelScope.launch {
            DemoSeeder.seedAll(db, resetExisting = true)
            demoStaffList.value = DemoSeeder.initialDemoStaff()
            syncDemoUsersList()
            infoMessage.value = "Demo data reset to defaults"
        }
    }

    private fun syncDemoUsersList() {
        adminUsers.value = demoStaffList.value.map { d ->
            UserDto(
                id = d.id,
                email = d.email,
                fullName = d.fullName,
                phone = d.phone,
                employeeCode = d.employeeCode,
                designation = d.designation,
                department = d.department,
                deviceName = d.deviceName,
                address = d.address,
                emergencyContact = d.emergencyContact,
                joinedAt = d.joinedAt,
                notes = d.notes,
                hasPhoto = d.hasPhoto,
                isActive = d.isActive,
                isAdmin = d.isAdmin,
                canView = d.canView,
                canCreatePurchase = d.canCreatePurchase,
                canEditPurchase = d.canEditPurchase,
                canDeletePurchase = d.canDeletePurchase,
                canCreateOrder = d.canCreateOrder,
                canReceiveOrder = d.canReceiveOrder,
                canManageCatalog = d.canManageCatalog,
                canExport = d.canExport,
                canBulkImport = d.canBulkImport,
                _count = d._count
            )
        }
    }

    // --- Auth & Sync ---

    fun testServerConnection(url: String) {
        viewModelScope.launch {
            clearMessages()
            session.serverUrl = url.trim().trimEnd('/')
            serverUrl.value = session.serverUrl
            runCatching { VendorTrackApi.create(session).health() }
                .onSuccess { infoMessage.value = "Connected to ${it.service}" }
                .onFailure { errorMessage.value = "Cannot reach server: ${it.message}" }
        }
    }

    fun login(url: String, email: String, password: String) {
        viewModelScope.launch {
            clearMessages()
            session.isDemoMode = false
            isDemoMode.value = false
            session.serverUrl = url.trim().trimEnd('/')
            serverUrl.value = session.serverUrl
            try {
                val res = VendorTrackApi.create(session).login(
                    LoginRequest(email.trim(), password)
                )
                session.accessToken = res.accessToken
                session.refreshToken = res.refreshToken
                session.centrifugoToken = res.centrifugoToken
                session.currentUser = res.user
                currentUser.value = res.user
                realtimeClient.start()
                refreshSync(silent = true)
            } catch (e: Exception) {
                errorMessage.value = e.message ?: "Login failed"
            }
        }
    }

    fun logout() {
        realtimeClient.stop()
        session.clearAuth()
        isDemoMode.value = false
        currentUser.value = null
    }

    fun refreshSync(silent: Boolean = false) {
        if (isDemoMode.value) {
            if (!silent) infoMessage.value = "Demo Mode: using local sample database"
            return
        }
        viewModelScope.launch {
            isSyncing.value = true
            val result = syncManager.syncNow()
            isSyncing.value = false
            result.onSuccess {
                if (!silent) infoMessage.value = "Synced with server"
            }.onFailure {
                if (!silent) errorMessage.value = "Offline mode: changes queued locally"
            }
            if (currentUser.value?.isAdmin == true) {
                loadUsers()
            }
        }
    }

    // --- Purchases ---

    fun observePurchaseAttachments(purchaseId: String): Flow<List<AttachmentEntity>> =
        db.attachmentDao().observeForPurchase(purchaseId)

    fun observePurchasesByVendor(vendorId: String): Flow<List<PurchaseEntity>> =
        db.purchaseDao().observeByVendor(vendorId)

    fun observePurchasesByProduct(productId: String): Flow<List<PurchaseEntity>> =
        db.purchaseDao().observeByProduct(productId)

    fun recordPurchase(
        entryMode: String,
        vendor: VendorEntity?,
        product: ProductEntity?,
        quantity: Double?,
        unit: String?,
        unitPrice: Double?,
        notes: String?,
        photoUri: Uri?,
        recordType: String = "PURCHASE",
        billNumber: String? = null,
        gstPercent: Double? = null,
        discountNote: String? = null
    ) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                val id = "pur-${UUID.randomUUID()}"
                val nowIso = Instant.now().toString()
                val gstFactor = 1.0 + ((gstPercent ?: 0.0) / 100.0)
                val total = if (quantity != null && unitPrice != null) quantity * unitPrice * gstFactor else null
                var attCount = 0
                if (photoUri != null) {
                    saveDemoPhoto(photoUri, purchaseId = id)
                    attCount = 1
                }
                db.purchaseDao().upsert(
                    PurchaseEntity(
                        id = id,
                        entryMode = entryMode,
                        recordType = recordType,
                        billNumber = billNumber?.takeIf { it.isNotBlank() },
                        vendorId = vendor?.id,
                        vendorName = vendor?.name,
                        productId = if (entryMode == "ITEM_WISE") product?.id else null,
                        productName = if (entryMode == "ITEM_WISE") product?.name else null,
                        brandName = product?.brandName,
                        quantity = if (entryMode == "ITEM_WISE") quantity else null,
                        unit = if (entryMode == "ITEM_WISE") (unit ?: product?.unit) else null,
                        unitPrice = if (entryMode == "ITEM_WISE") unitPrice else null,
                        totalPrice = total,
                        discountNote = discountNote?.takeIf { it.isNotBlank() },
                        gstPercent = gstPercent,
                        purchaseDate = nowIso.take(10),
                        notes = notes?.takeIf { it.isNotBlank() },
                        createdByName = currentUser.value?.fullName,
                        attachmentCount = attCount,
                        firstAttachmentId = null,
                        pendingSync = false,
                        deletedAt = null,
                        updatedAt = nowIso
                    )
                )
                if (entryMode == "ITEM_WISE" && product != null && unitPrice != null) {
                    db.productDao().updateLatestPrice(
                        product.id,
                        unitPrice,
                        unit ?: product.unit,
                        vendor?.id,
                        vendor?.name
                    )
                }
                infoMessage.value = if (recordType == "ENQUIRY") "Rate enquiry saved (Demo)" else "Purchase saved (Demo)"
                return@launch
            }

            val req = CreatePurchaseRequest(
                entryMode = entryMode,
                recordType = recordType,
                billNumber = billNumber?.takeIf { it.isNotBlank() },
                vendorId = vendor?.id,
                productId = if (entryMode == "ITEM_WISE") product?.id else null,
                quantity = if (entryMode == "ITEM_WISE") quantity else null,
                unit = if (entryMode == "ITEM_WISE") (unit ?: product?.unit) else null,
                unitPrice = if (entryMode == "ITEM_WISE") unitPrice else null,
                gstPercent = gstPercent,
                discountNote = discountNote?.takeIf { it.isNotBlank() },
                purchaseDate = Instant.now().toString(),
                notes = notes?.takeIf { it.isNotBlank() },
                clientMutationId = UUID.randomUUID().toString()
            )
            syncManager.queuePurchase(
                request = req,
                vendorName = vendor?.name,
                productName = product?.name,
                brandName = product?.brandName,
                photoUri = photoUri
            )
            infoMessage.value = "Purchase saved"
            refreshSync(silent = true)
        }
    }

    fun updatePurchase(
        purchaseId: String,
        vendorId: String?,
        productId: String?,
        quantity: Double?,
        unit: String?,
        unitPrice: Double?,
        notes: String?,
        onDone: () -> Unit = {}
    ) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                val existing = db.purchaseDao().getById(purchaseId) ?: return@launch
                val v = vendorId?.let { db.vendorDao().getById(it) }
                val p = productId?.let { db.productDao().getById(it) }
                val total = if (quantity != null && unitPrice != null) quantity * unitPrice else null
                db.purchaseDao().upsert(
                    existing.copy(
                        vendorId = vendorId,
                        vendorName = v?.name ?: existing.vendorName,
                        productId = productId,
                        productName = p?.name ?: existing.productName,
                        quantity = quantity,
                        unit = unit,
                        unitPrice = unitPrice,
                        totalPrice = total,
                        notes = notes,
                        updatedAt = Instant.now().toString()
                    )
                )
                if (productId != null && unitPrice != null) {
                    db.productDao().updateLatestPrice(productId, unitPrice, unit ?: "pcs", vendorId, v?.name)
                }
                infoMessage.value = "Purchase updated (Demo)"
                onDone()
                return@launch
            }

            runCatching {
                VendorTrackApi.create(session).updatePurchase(
                    purchaseId,
                    UpdatePurchaseRequest(vendorId, productId, quantity, unit, unitPrice, notes = notes)
                )
                refreshSync(silent = true)
                infoMessage.value = "Purchase updated"
                onDone()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun deletePurchase(purchaseId: String, onDone: () -> Unit) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                db.purchaseDao().deleteById(purchaseId)
                infoMessage.value = "Purchase deleted (Demo)"
                onDone()
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).deletePurchase(purchaseId)
                db.purchaseDao().deleteById(purchaseId)
                refreshSync(silent = true)
                infoMessage.value = "Purchase deleted"
                onDone()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun uploadPhotoForPurchase(purchaseId: String, uri: Uri) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                saveDemoPhoto(uri, purchaseId = purchaseId)
                db.purchaseDao().getById(purchaseId)?.let { p ->
                    db.purchaseDao().upsert(p.copy(attachmentCount = p.attachmentCount + 1))
                }
                infoMessage.value = "Photo attached (Demo)"
                return@launch
            }
            runCatching {
                syncManager.uploadPhotoNow(uri, purchaseId = purchaseId)
                refreshSync(silent = true)
                infoMessage.value = "Photo uploaded"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun deleteAttachment(attachmentId: String) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                db.attachmentDao().deleteById(attachmentId)
                infoMessage.value = "Attachment removed (Demo)"
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).deleteAttachment(attachmentId)
                db.attachmentDao().deleteById(attachmentId)
                refreshSync(silent = true)
                infoMessage.value = "Attachment removed"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    // --- Orders ---

    fun observeOrderItems(orderId: String): Flow<List<OrderItemEntity>> =
        db.orderDao().observeItemsForOrder(orderId)

    fun observeOrderAttachments(orderId: String): Flow<List<AttachmentEntity>> =
        db.attachmentDao().observeForOrder(orderId)

    fun observeOrdersByVendor(vendorId: String): Flow<List<OrderEntity>> =
        db.orderDao().observeByVendor(vendorId)

    fun createOrder(
        entryMode: String,
        vendor: VendorEntity,
        itemsInput: List<Triple<ProductEntity, Double, Pair<String, Double?>>>,
        notes: String?,
        photoUri: Uri?
    ) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                val orderId = "ord-${UUID.randomUUID()}"
                val nowIso = Instant.now().toString()
                val orderNum = "ORD-${nowIso.take(10).replace("-", "")}-${(100..999).random()}"
                var attCount = 0
                if (photoUri != null) {
                    saveDemoPhoto(photoUri, orderId = orderId)
                    attCount = 1
                }
                val orderItems = if (entryMode == "ITEM_WISE") {
                    itemsInput.map { (product, orderedQty, unitPrice) ->
                        OrderItemEntity(
                            id = "oi-${UUID.randomUUID()}",
                            orderId = orderId,
                            productId = product.id,
                            productName = product.name,
                            orderedQty = orderedQty,
                            receivedQty = 0.0,
                            unit = unitPrice.first.ifBlank { product.unit },
                            expectedPrice = unitPrice.second
                        )
                    }
                } else emptyList()

                val summary = if (orderItems.isNotEmpty()) {
                    orderItems.joinToString(", ") { "${it.productName} (0.0/${it.orderedQty} ${it.unit})" }
                } else {
                    notes ?: "Photo / handwritten note"
                }

                db.orderDao().upsertOrders(
                    listOf(
                        OrderEntity(
                            id = orderId,
                            orderNumber = orderNum,
                            entryMode = entryMode,
                            vendorId = vendor.id,
                            vendorName = vendor.name,
                            orderDate = nowIso.take(10),
                            status = "ORDERED",
                            notes = notes?.takeIf { it.isNotBlank() },
                            createdByName = currentUser.value?.fullName,
                            itemsSummary = summary,
                            attachmentCount = attCount,
                            pendingSync = false,
                            deletedAt = null,
                            updatedAt = nowIso
                        )
                    )
                )
                if (orderItems.isNotEmpty()) {
                    db.orderDao().upsertOrderItems(orderItems)
                }
                infoMessage.value = "Order created (Demo)"
                return@launch
            }

            val items = if (entryMode == "ITEM_WISE" && itemsInput.isNotEmpty()) {
                itemsInput.map { (product, orderedQty, unitPrice) ->
                    CreateOrderItemRequest(
                        productId = product.id,
                        orderedQty = orderedQty,
                        unit = unitPrice.first.ifBlank { product.unit },
                        expectedPrice = unitPrice.second
                    )
                }
            } else null

            val summary = if (items != null) {
                itemsInput.joinToString(", ") { (product, orderedQty, unitPrice) ->
                    "${product.name} (0/$orderedQty ${unitPrice.first.ifBlank { product.unit }})"
                }
            } else {
                notes ?: "Photo / handwritten note"
            }

            val req = CreateOrderRequest(
                entryMode = entryMode,
                vendorId = vendor.id,
                orderDate = Instant.now().toString(),
                notes = notes?.takeIf { it.isNotBlank() },
                items = items,
                clientMutationId = UUID.randomUUID().toString()
            )
            syncManager.queueOrder(req, vendor.name, summary, photoUri)
            infoMessage.value = "Order created"
            refreshSync(silent = true)
        }
    }

    fun updateOrderNotes(orderId: String, notes: String?) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                db.orderDao().getById(orderId)?.let { ord ->
                    db.orderDao().upsertOrders(listOf(ord.copy(notes = notes, updatedAt = Instant.now().toString())))
                }
                infoMessage.value = "Order updated (Demo)"
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).updateOrder(orderId, UpdateOrderRequest(notes = notes))
                refreshSync(silent = true)
                infoMessage.value = "Order updated"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun receiveOrder(
        orderId: String,
        items: List<ReceiveOrderItemRequest>,
        notes: String?,
        markComplete: Boolean,
        photoUri: Uri? = null
    ) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                val order = db.orderDao().getById(orderId) ?: return@launch
                val nowIso = Instant.now().toString()
                for (rec in items) {
                    val oi = db.orderDao().getItemById(rec.orderItemId) ?: continue
                    val nextQty = oi.receivedQty + rec.quantityReceived
                    db.orderDao().upsertOrderItems(listOf(oi.copy(receivedQty = nextQty)))

                    val price = rec.unitPrice ?: oi.expectedPrice
                    if (price != null) {
                        db.purchaseDao().upsert(
                            PurchaseEntity(
                                id = "pur-${UUID.randomUUID()}",
                                entryMode = "ITEM_WISE",
                                vendorId = order.vendorId,
                                vendorName = order.vendorName,
                                productId = oi.productId,
                                productName = oi.productName,
                                brandName = null,
                                quantity = rec.quantityReceived,
                                unit = oi.unit,
                                unitPrice = price,
                                totalPrice = rec.quantityReceived * price,
                                purchaseDate = nowIso.take(10),
                                notes = notes?.takeIf { it.isNotBlank() } ?: "Received against ${order.orderNumber}",
                                createdByName = currentUser.value?.fullName,
                                attachmentCount = 0,
                                firstAttachmentId = null,
                                pendingSync = false,
                                deletedAt = null,
                                updatedAt = nowIso
                            )
                        )
                        db.productDao().updateLatestPrice(oi.productId, price, oi.unit, order.vendorId, order.vendorName)
                    }
                }
                val refreshed = db.orderDao().getItemsForOrder(orderId)
                val nextStatus = when {
                    markComplete -> "RECEIVED"
                    refreshed.isNotEmpty() && refreshed.all { it.receivedQty >= it.orderedQty } -> "RECEIVED"
                    refreshed.any { it.receivedQty > 0.0 } -> "PARTIALLY_RECEIVED"
                    else -> "PARTIALLY_RECEIVED"
                }
                val nextSummary = if (refreshed.isNotEmpty()) {
                    refreshed.joinToString(", ") { "${it.productName} (${it.receivedQty}/${it.orderedQty} ${it.unit})" }
                } else order.itemsSummary

                if (photoUri != null) {
                    saveDemoPhoto(photoUri, orderId = orderId)
                }

                db.orderDao().upsertOrders(
                    listOf(order.copy(status = nextStatus, itemsSummary = nextSummary, updatedAt = nowIso))
                )
                infoMessage.value = "Order receipt saved (Demo)"
                return@launch
            }

            val req = ReceiveOrderRequest(
                notes = notes?.takeIf { it.isNotBlank() },
                markComplete = markComplete,
                createPurchases = true,
                items = items,
                clientMutationId = UUID.randomUUID().toString()
            )
            syncManager.queueReceiveOrder(orderId, req, photoUri)
            infoMessage.value = "Order receipt saved"
            refreshSync(silent = true)
        }
    }

    fun uploadPhotoForOrder(orderId: String, uri: Uri) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                saveDemoPhoto(uri, orderId = orderId)
                db.orderDao().getById(orderId)?.let { ord ->
                    db.orderDao().upsertOrders(listOf(ord.copy(attachmentCount = ord.attachmentCount + 1)))
                }
                infoMessage.value = "Order photo attached (Demo)"
                return@launch
            }
            runCatching {
                syncManager.uploadPhotoNow(uri, orderId = orderId)
                refreshSync(silent = true)
                infoMessage.value = "Order photo uploaded"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun cancelOrder(orderId: String) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                db.orderDao().getById(orderId)?.let { ord ->
                    db.orderDao().upsertOrders(listOf(ord.copy(status = "CANCELLED", updatedAt = Instant.now().toString())))
                }
                infoMessage.value = "Order cancelled (Demo)"
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).cancelOrder(orderId)
                refreshSync(silent = true)
                infoMessage.value = "Order cancelled"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun deleteOrder(orderId: String, onDone: () -> Unit) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                db.orderDao().deleteById(orderId)
                infoMessage.value = "Order deleted (Demo)"
                onDone()
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).deleteOrder(orderId)
                db.orderDao().deleteById(orderId)
                refreshSync(silent = true)
                infoMessage.value = "Order deleted"
                onDone()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    // --- Vendors & Products ---

    suspend fun addVendorImmediate(name: String, phone: String? = null): VendorEntity? {
        if (isDemoMode.value) {
            val entity = VendorEntity(
                id = "v-${UUID.randomUUID()}",
                name = name.trim(),
                phone = phone?.trim(),
                email = null,
                address = null,
                gstNumber = null,
                notes = null,
                isActive = true,
                deletedAt = null,
                updatedAt = Instant.now().toString()
            )
            db.vendorDao().upsert(entity)
            infoMessage.value = "Vendor added (Demo)"
            return entity
        }
        return runCatching {
            val dto = VendorTrackApi.create(session).createVendor(
                CreateVendorRequest(name = name.trim(), phone = phone?.trim())
            )
            val entity = VendorEntity(
                id = dto.id,
                name = dto.name,
                phone = dto.phone,
                email = dto.email,
                address = dto.address,
                gstNumber = dto.gstNumber,
                notes = dto.notes,
                isActive = dto.isActive,
                deletedAt = dto.deletedAt,
                updatedAt = dto.updatedAt
            )
            db.vendorDao().upsert(entity)
            infoMessage.value = "Vendor added"
            entity
        }.onFailure { errorMessage.value = it.message }.getOrNull()
    }

    suspend fun addProductImmediate(
        name: String,
        unit: String = "pcs",
        brandName: String? = null
    ): ProductEntity? {
        if (isDemoMode.value) {
            val entity = ProductEntity(
                id = "p-${UUID.randomUUID()}",
                name = name.trim(),
                sku = null,
                unit = unit.ifBlank { "pcs" },
                brandName = brandName?.takeIf { it.isNotBlank() },
                latestPrice = null,
                latestUnit = null,
                latestPurchaseDate = null,
                latestVendorId = null,
                latestVendorName = null,
                notes = null,
                deletedAt = null,
                updatedAt = Instant.now().toString()
            )
            db.productDao().upsert(entity)
            infoMessage.value = "Product added (Demo)"
            return entity
        }
        return runCatching {
            val dto = VendorTrackApi.create(session).createProduct(
                CreateProductRequest(
                    name = name.trim(),
                    unit = unit.ifBlank { "pcs" },
                    brandName = brandName?.takeIf { it.isNotBlank() }
                )
            )
            val entity = ProductEntity(
                id = dto.id,
                name = dto.name,
                sku = dto.sku,
                unit = dto.unit,
                brandName = dto.brand?.name,
                latestPrice = dto.latestPrice,
                latestUnit = dto.latestUnit,
                latestPurchaseDate = dto.latestPurchaseDate,
                latestVendorId = dto.latestVendorId,
                latestVendorName = null,
                notes = dto.notes,
                deletedAt = dto.deletedAt,
                updatedAt = dto.updatedAt
            )
            db.productDao().upsert(entity)
            infoMessage.value = "Product added"
            entity
        }.onFailure { errorMessage.value = it.message }.getOrNull()
    }

    fun updateVendor(id: String, name: String, phone: String?, gst: String?, address: String?, notes: String?) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                db.vendorDao().getById(id)?.let { v ->
                    db.vendorDao().upsert(
                        v.copy(name = name, phone = phone, gstNumber = gst, address = address, notes = notes, updatedAt = Instant.now().toString())
                    )
                }
                infoMessage.value = "Vendor updated (Demo)"
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).updateVendor(
                    id,
                    UpdateVendorRequest(name = name, phone = phone, gstNumber = gst, address = address, notes = notes)
                )
                refreshSync(silent = true)
                infoMessage.value = "Vendor updated"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun updateProduct(id: String, name: String, unit: String, brandName: String?, sku: String?, notes: String?) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                db.productDao().getById(id)?.let { p ->
                    db.productDao().upsert(
                        p.copy(name = name, unit = unit, brandName = brandName, sku = sku, notes = notes, updatedAt = Instant.now().toString())
                    )
                }
                infoMessage.value = "Product updated (Demo)"
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).updateProduct(
                    id,
                    UpdateProductRequest(name = name, unit = unit, brandName = brandName, sku = sku, notes = notes)
                )
                refreshSync(silent = true)
                infoMessage.value = "Product updated"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    suspend fun fetchVendorComparison(productId: String): List<VendorPriceComparisonDto> {
        if (isDemoMode.value) {
            val list = db.purchaseDao().getByProduct(productId)
            val grouped = linkedMapOf<String, VendorPriceComparisonDto>()
            for (p in list) {
                val vId = p.vendorId ?: continue
                val price = p.unitPrice ?: continue
                val existing = grouped[vId]
                if (existing == null) {
                    grouped[vId] = VendorPriceComparisonDto(
                        vendorId = vId,
                        vendorName = p.vendorName ?: "Vendor",
                        latestPrice = price,
                        lowestPrice = price,
                        unit = p.unit,
                        lastDate = p.purchaseDate,
                        purchaseCount = 1
                    )
                } else {
                    grouped[vId] = existing.copy(
                        lowestPrice = minOf(existing.lowestPrice, price),
                        purchaseCount = existing.purchaseCount + 1
                    )
                }
            }
            return grouped.values.sortedBy { it.latestPrice }
        }
        return runCatching {
            VendorTrackApi.create(session).getVendorComparison(productId)
        }.getOrDefault(emptyList())
    }

    // --- Staff & Profile ---

    fun loadUsers() {
        if (isDemoMode.value) {
            syncDemoUsersList()
            return
        }
        viewModelScope.launch {
            runCatching {
                adminUsers.value = VendorTrackApi.create(session).listUsers()
            }
        }
    }

    suspend fun fetchStaffDetail(staffId: String): StaffDetailDto? {
        if (isDemoMode.value) {
            return demoStaffList.value.find { it.id == staffId }
        }
        return runCatching {
            VendorTrackApi.create(session).getStaffDetail(staffId)
        }.onFailure { errorMessage.value = it.message }.getOrNull()
    }

    fun createStaff(req: CreateUserRequest, onCreated: (UserDto) -> Unit = {}) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                val newStaff = StaffDetailDto(
                    id = "demo-user-${UUID.randomUUID().toString().take(6)}",
                    email = req.email,
                    fullName = req.fullName,
                    phone = req.phone,
                    employeeCode = req.employeeCode,
                    designation = req.designation,
                    department = req.department,
                    deviceName = req.deviceName,
                    isActive = true,
                    isAdmin = req.isAdmin,
                    canView = req.canView,
                    canCreatePurchase = req.canCreatePurchase,
                    canEditPurchase = req.canEditPurchase,
                    canDeletePurchase = req.canDeletePurchase,
                    canCreateOrder = req.canCreateOrder,
                    canReceiveOrder = req.canReceiveOrder,
                    canManageCatalog = req.canManageCatalog,
                    canExport = req.canExport,
                    canBulkImport = req.canBulkImport
                )
                demoStaffList.value = demoStaffList.value + newStaff
                syncDemoUsersList()
                infoMessage.value = "Staff created (Demo)"
                onCreated(adminUsers.value.last())
                return@launch
            }
            runCatching {
                val created = VendorTrackApi.create(session).createUser(req)
                loadUsers()
                infoMessage.value = "Staff created"
                onCreated(created)
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun updateStaff(staffId: String, req: UpdateUserRequest, onDone: () -> Unit = {}) {
        viewModelScope.launch {
            if (isDemoMode.value) {
                demoStaffList.value = demoStaffList.value.map { s ->
                    if (s.id != staffId) s
                    else s.copy(
                        email = req.email ?: s.email,
                        fullName = req.fullName ?: s.fullName,
                        phone = req.phone ?: s.phone,
                        employeeCode = req.employeeCode ?: s.employeeCode,
                        designation = req.designation ?: s.designation,
                        department = req.department ?: s.department,
                        deviceName = req.deviceName ?: s.deviceName,
                        address = req.address ?: s.address,
                        emergencyContact = req.emergencyContact ?: s.emergencyContact,
                        notes = req.notes ?: s.notes,
                        isActive = req.isActive ?: s.isActive,
                        isAdmin = req.isAdmin ?: s.isAdmin,
                        canView = req.canView ?: s.canView,
                        canCreatePurchase = req.canCreatePurchase ?: s.canCreatePurchase,
                        canEditPurchase = req.canEditPurchase ?: s.canEditPurchase,
                        canDeletePurchase = req.canDeletePurchase ?: s.canDeletePurchase,
                        canCreateOrder = req.canCreateOrder ?: s.canCreateOrder,
                        canReceiveOrder = req.canReceiveOrder ?: s.canReceiveOrder,
                        canManageCatalog = req.canManageCatalog ?: s.canManageCatalog,
                        canExport = req.canExport ?: s.canExport,
                        canBulkImport = req.canBulkImport ?: s.canBulkImport
                    )
                }
                syncDemoUsersList()
                infoMessage.value = "Staff updated (Demo)"
                onDone()
                return@launch
            }
            runCatching {
                VendorTrackApi.create(session).updateUser(staffId, req)
                loadUsers()
                infoMessage.value = "Staff updated"
                onDone()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun uploadStaffPhoto(staffId: String, uri: Uri, onDone: () -> Unit = {}) {
        if (isDemoMode.value) {
            infoMessage.value = "Photo previewed (Demo Mode uses initials without server upload)"
            onDone()
            return
        }
        viewModelScope.launch(Dispatchers.IO) {
            runCatching {
                val temp = File(context.cacheDir, "staff_${UUID.randomUUID()}.jpg")
                context.contentResolver.openInputStream(uri)?.use { input ->
                    temp.outputStream().use { output -> input.copyTo(output) }
                }
                val part = MultipartBody.Part.createFormData(
                    "file",
                    temp.name,
                    temp.asRequestBody("image/*".toMediaTypeOrNull())
                )
                VendorTrackApi.create(session).uploadUserPhoto(staffId, part)
                temp.delete()
                loadUsers()
                infoMessage.value = "Staff photo updated"
                withContext(Dispatchers.Main) { onDone() }
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun removeStaffPhoto(staffId: String, onDone: () -> Unit = {}) {
        if (isDemoMode.value) {
            onDone()
            return
        }
        viewModelScope.launch {
            runCatching {
                VendorTrackApi.create(session).removeUserPhoto(staffId)
                loadUsers()
                infoMessage.value = "Staff photo removed"
                onDone()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun resetStaffPassword(staffId: String, newPassword: String) {
        if (isDemoMode.value) {
            infoMessage.value = "Password reset (Demo)"
            return
        }
        viewModelScope.launch {
            runCatching {
                VendorTrackApi.create(session).resetUserPassword(staffId, ResetPasswordRequest(newPassword))
                infoMessage.value = "Password updated"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun revokeStaffSessions(staffId: String, onDone: () -> Unit = {}) {
        if (isDemoMode.value) {
            demoStaffList.value = demoStaffList.value.map {
                if (it.id == staffId) it.copy(refreshTokens = emptyList()) else it
            }
            infoMessage.value = "All sessions logged out (Demo)"
            onDone()
            return
        }
        viewModelScope.launch {
            runCatching {
                VendorTrackApi.create(session).revokeSessions(staffId)
                infoMessage.value = "All sessions logged out"
                onDone()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun deleteStaff(staffId: String, onDone: () -> Unit) {
        if (isDemoMode.value) {
            demoStaffList.value = demoStaffList.value.filterNot { it.id == staffId }
            syncDemoUsersList()
            infoMessage.value = "Staff removed (Demo)"
            onDone()
            return
        }
        viewModelScope.launch {
            runCatching {
                VendorTrackApi.create(session).deleteUser(staffId)
                loadUsers()
                infoMessage.value = "Staff deleted"
                onDone()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun updateMyProfile(phone: String?, address: String?, emergency: String?) {
        if (isDemoMode.value) {
            currentUser.value = currentUser.value?.copy(
                phone = phone,
                address = address,
                emergencyContact = emergency
            )
            session.currentUser = currentUser.value
            infoMessage.value = "Profile updated (Demo)"
            return
        }
        viewModelScope.launch {
            runCatching {
                val updated = VendorTrackApi.create(session).updateSelfProfile(
                    UpdateSelfProfileRequest(phone, address, emergency)
                )
                session.currentUser = updated
                currentUser.value = updated
                infoMessage.value = "Profile updated"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun changeMyPassword(current: String, next: String) {
        if (isDemoMode.value) {
            infoMessage.value = "Password updated (Demo)"
            return
        }
        viewModelScope.launch {
            runCatching {
                VendorTrackApi.create(session).changePassword(ChangePasswordRequest(current, next))
                infoMessage.value = "Password changed"
            }.onFailure { errorMessage.value = it.message }
        }
    }

    suspend fun globalSearch(rawQuery: String): GlobalSearchDto {
        val trimmed = rawQuery.trim()
        if (trimmed.isBlank()) return GlobalSearchDto()
        if (!isDemoMode.value) {
            val remote = runCatching { VendorTrackApi.create(session).globalSearch(trimmed) }.getOrNull()
            if (remote != null) return remote
        }
        val q = trimmed.removePrefix("#").trim()
        val browseAll = trimmed == "#"
        val prodHits = products.value.filter {
            browseAll || q.isBlank() || it.name.contains(q, true) || (it.brandName ?: "").contains(q, true) || (it.sku ?: "").contains(q, true)
        }.take(8).map { SearchProductHit(it.id, it.name, it.unit, it.latestPrice, it.latestUnit) }

        val vendHits = vendors.value.filter {
            browseAll || q.isBlank() || it.name.contains(q, true) || (it.phone ?: "").contains(q, true)
        }.take(8).map { SearchVendorHit(it.id, it.name, it.phone) }

        val purHits = purchases.value.filter {
            browseAll || q.isBlank() || listOfNotNull(it.productName, it.vendorName, it.billNumber, it.notes).any { f -> f.contains(q, true) }
        }.take(8).map {
            SearchPurchaseHit(
                id = it.id,
                recordType = it.recordType,
                billNumber = it.billNumber,
                unitPrice = it.unitPrice,
                purchaseDate = it.purchaseDate,
                product = it.productName?.let { n -> NamedRefDto(it.productId ?: "", name = n) },
                vendor = it.vendorName?.let { n -> NamedRefDto(it.vendorId ?: "", name = n) }
            )
        }

        val ordHits = orders.value.filter {
            browseAll || q.isBlank() || listOfNotNull(it.orderNumber, it.vendorName, it.itemsSummary).any { f -> f.contains(q, true) }
        }.take(8).map {
            SearchOrderHit(
                id = it.id,
                orderNumber = it.orderNumber,
                status = it.status,
                orderDate = it.orderDate,
                vendor = it.vendorName?.let { n -> NamedRefDto(it.vendorId, name = n) }
            )
        }
        return GlobalSearchDto(prodHits, vendHits, purHits, ordHits)
    }

    suspend fun checkRate(productId: String, unitPrice: Double): RateCheckDto? {
        if (!isDemoMode.value) {
            val remote = runCatching { VendorTrackApi.create(session).rateCheck(productId, unitPrice) }.getOrNull()
            if (remote != null) return remote
        }
        val prod = products.value.find { it.id == productId } ?: return null
        val prev = prod.latestPrice ?: return null
        val delta = unitPrice - prev
        val pct = if (prev > 0.0) (delta / prev) * 100.0 else 0.0
        val isHike = delta > 0.01
        return RateCheckDto(
            productId = prod.id,
            productName = prod.name,
            proposedPrice = unitPrice,
            previousPrice = prev,
            deltaAmount = delta,
            deltaPercent = pct,
            isHike = isHike,
            alertMessage = if (isHike) "₹%.2f (+%.1f%%) above latest ₹%.2f".format(delta, pct, prev) else null
        )
    }

    fun loadAuditAndTrash() {
        viewModelScope.launch {
            if (isDemoMode.value) {
                auditLogs.value = purchases.value.take(12).map { p ->
                    AuditLogDto(
                        id = "aud-${p.id}",
                        action = "CREATE",
                        entityType = "PURCHASE",
                        entityId = p.id,
                        summary = "${if (p.recordType == "ENQUIRY") "Enquiry" else "Purchase"}: ${p.productName ?: "Photo Slip"}${p.unitPrice?.let { " @ ₹$it" } ?: ""}",
                        createdAt = p.updatedAt,
                        actor = NamedRefDto("demo", fullName = p.createdByName ?: "Puneet Admin")
                    )
                }
                trashData.value = TrashResponseDto()
                return@launch
            }
            runCatching {
                val api = VendorTrackApi.create(session)
                auditLogs.value = api.listAuditLogs()
                trashData.value = api.listTrash()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    fun restoreTrashItem(entityType: String, id: String) {
        viewModelScope.launch {
            if (isDemoMode.value) return@launch
            runCatching {
                VendorTrackApi.create(session).restoreTrash(entityType, id)
                infoMessage.value = "Restored $entityType cleanly"
                refreshSync(silent = true)
                loadAuditAndTrash()
            }.onFailure { errorMessage.value = it.message }
        }
    }

    // --- Export & Share (works both Online and in Offline Demo Mode) ---

    fun exportReport(type: String, isPdf: Boolean) {
        viewModelScope.launch {
            runCatching {
                val file = withContext(Dispatchers.IO) {
                    if (isDemoMode.value) {
                        generateOfflineDemoReport(type, isPdf)
                    } else {
                        val api = VendorTrackApi.create(session)
                        val body = when {
                            type == "ORDERS" && isPdf -> api.downloadOrdersPdf()
                            type == "ORDERS" -> api.downloadOrdersExcel()
                            isPdf -> api.downloadPurchasesPdf()
                            else -> api.downloadPurchasesExcel()
                        }
                        val ext = if (isPdf) "pdf" else "xlsx"
                        val outFile = File(context.cacheDir, "vendortrack-${type.lowercase()}.$ext")
                        body.byteStream().use { input ->
                            outFile.outputStream().use { output -> input.copyTo(output) }
                        }
                        outFile
                    }
                }
                val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
                val mime = when {
                    isPdf -> "application/pdf"
                    isDemoMode.value -> "text/csv"
                    else -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                }
                val intent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(uri, mime)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                context.startActivity(intent)
            }.onFailure { errorMessage.value = "Export failed: ${it.message}" }
        }
    }

    private suspend fun generateOfflineDemoReport(type: String, isPdf: Boolean): File {
        val lines: List<String> = if (type == "ORDERS") {
            val rows = db.orderDao().getAllSync()
            listOf("Order #,Date,Vendor,Status,Items") + rows.map {
                "\"${it.orderNumber}\",\"${it.orderDate.take(10)}\",\"${it.vendorName ?: "-"}\",\"${it.status}\",\"${it.itemsSummary.replace("\"", "'")}\""
            }
        } else {
            val rows = db.purchaseDao().getAllSync()
            listOf("Date,Vendor,Product,Qty,Unit,UnitPrice,Notes") + rows.map {
                "\"${it.purchaseDate.take(10)}\",\"${it.vendorName ?: "-"}\",\"${it.productName ?: "Photo/Note"}\",\"${it.quantity ?: ""}\",\"${it.unit ?: ""}\",\"${it.unitPrice ?: ""}\",\"${(it.notes ?: "").replace("\"", "'")}\""
            }
        }

        if (!isPdf) {
            val csvFile = File(context.cacheDir, "vendortrack-${type.lowercase()}-demo.csv")
            csvFile.writeText(lines.joinToString("\n"))
            return csvFile
        }

        val pdfFile = File(context.cacheDir, "vendortrack-${type.lowercase()}-demo.pdf")
        val doc = PdfDocument()
        val pageInfo = PdfDocument.PageInfo.Builder(842, 595, 1).create()
        val page = doc.startPage(pageInfo)
        val canvas: Canvas = page.canvas
        val titlePaint = Paint().apply { textSize = 16f; isFakeBoldText = true }
        val textPaint = Paint().apply { textSize = 10f }

        canvas.drawText("VendorTrack (Demo) — $type Report", 32f, 36f, titlePaint)
        var y = 62f
        for (line in lines.take(28)) {
            canvas.drawText(line.take(115), 32f, y, textPaint)
            y += 18f
        }
        doc.finishPage(page)
        pdfFile.outputStream().use { doc.writeTo(it) }
        doc.close()
        return pdfFile
    }

    private suspend fun saveDemoPhoto(
        uri: Uri,
        purchaseId: String? = null,
        orderId: String? = null
    ) = withContext(Dispatchers.IO) {
        val dir = File(context.filesDir, "demo_photos").apply { mkdirs() }
        val target = File(dir, "demo_${UUID.randomUUID()}.jpg")
        runCatching {
            context.contentResolver.openInputStream(uri)?.use { input ->
                target.outputStream().use { output -> input.copyTo(output) }
            }
            db.attachmentDao().upsertAll(
                listOf(
                    AttachmentEntity(
                        id = "att-${UUID.randomUUID()}",
                        originalName = target.name,
                        mimeType = "image/jpeg",
                        sizeBytes = target.length().toInt(),
                        purchaseId = purchaseId,
                        orderId = orderId,
                        receiptId = null,
                        localPath = target.absolutePath
                    )
                )
            )
        }
    }
}
