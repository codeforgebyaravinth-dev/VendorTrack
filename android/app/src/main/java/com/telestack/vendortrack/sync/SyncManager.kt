package com.telestack.vendortrack.sync

import android.content.Context
import android.net.Uri
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.google.gson.Gson
import com.telestack.vendortrack.data.local.AttachmentEntity
import com.telestack.vendortrack.data.local.OrderEntity
import com.telestack.vendortrack.data.local.OrderItemEntity
import com.telestack.vendortrack.data.local.PendingMutationEntity
import com.telestack.vendortrack.data.local.ProductEntity
import com.telestack.vendortrack.data.local.PurchaseEntity
import com.telestack.vendortrack.data.local.VendorEntity
import com.telestack.vendortrack.data.local.VendorTrackDatabase
import com.telestack.vendortrack.data.remote.CreateOrderRequest
import com.telestack.vendortrack.data.remote.CreatePurchaseRequest
import com.telestack.vendortrack.data.remote.ReceiveOrderRequest
import com.telestack.vendortrack.data.remote.SessionStore
import com.telestack.vendortrack.data.remote.VendorTrackApi
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.MediaType.Companion.toMediaTypeOrNull
import okhttp3.MultipartBody
import okhttp3.RequestBody.Companion.asRequestBody
import okhttp3.RequestBody.Companion.toRequestBody
import java.io.File
import java.time.Instant
import java.util.UUID

class SyncManager(private val context: Context) {
    private val db = VendorTrackDatabase.getInstance(context)
    private val session = SessionStore(context)
    private val gson = Gson()

    private fun api(): VendorTrackApi = VendorTrackApi.create(session)

    suspend fun queuePurchase(
        request: CreatePurchaseRequest,
        vendorName: String?,
        productName: String?,
        brandName: String?,
        photoUri: Uri?
    ) = withContext(Dispatchers.IO) {
        val localPhotoPath = photoUri?.let { copyUriToInternalFile(it, "pur_${request.clientMutationId}") }
        val nowIso = Instant.now().toString()
        val gstFactor = 1.0 + ((request.gstPercent ?: 0.0) / 100.0)
        val total = if (request.quantity != null && request.unitPrice != null) {
            request.quantity * request.unitPrice * gstFactor
        } else null

        db.purchaseDao().upsert(
            PurchaseEntity(
                id = "local_${request.clientMutationId}",
                entryMode = request.entryMode,
                recordType = request.recordType,
                billNumber = request.billNumber,
                vendorId = request.vendorId,
                vendorName = vendorName,
                productId = request.productId,
                productName = productName,
                brandName = brandName,
                quantity = request.quantity,
                unit = request.unit,
                unitPrice = request.unitPrice,
                totalPrice = total,
                rawRateText = request.rawRateText,
                discountNote = request.discountNote,
                gstPercent = request.gstPercent,
                purchaseDate = request.purchaseDate ?: nowIso,
                notes = request.notes,
                createdByName = session.currentUser?.fullName,
                attachmentCount = if (localPhotoPath != null) 1 else 0,
                firstAttachmentId = null,
                pendingSync = true,
                deletedAt = null,
                updatedAt = nowIso
            )
        )

        if (request.productId != null && request.unitPrice != null) {
            db.productDao().updateLatestPrice(
                productId = request.productId,
                price = request.unitPrice,
                unit = request.unit ?: "pcs",
                vendorId = request.vendorId,
                vendorName = vendorName
            )
        }

        db.pendingMutationDao().insert(
            PendingMutationEntity(
                clientMutationId = request.clientMutationId,
                type = "PURCHASE",
                targetOrderId = null,
                payloadJson = gson.toJson(request),
                localPhotoPath = localPhotoPath,
                createdAt = System.currentTimeMillis()
            )
        )

        scheduleBackgroundSync()
    }

    suspend fun queueOrder(
        request: CreateOrderRequest,
        vendorName: String,
        itemsSummary: String,
        photoUri: Uri?
    ) = withContext(Dispatchers.IO) {
        val localPhotoPath = photoUri?.let { copyUriToInternalFile(it, "ord_${request.clientMutationId}") }
        val nowIso = Instant.now().toString()

        db.orderDao().upsertOrders(
            listOf(
                OrderEntity(
                    id = "local_${request.clientMutationId}",
                    orderNumber = "PENDING-SYNC",
                    entryMode = request.entryMode,
                    vendorId = request.vendorId,
                    vendorName = vendorName,
                    orderDate = request.orderDate ?: nowIso,
                    status = "ORDERED",
                    notes = request.notes,
                    createdByName = session.currentUser?.fullName,
                    itemsSummary = itemsSummary,
                    attachmentCount = if (localPhotoPath != null) 1 else 0,
                    pendingSync = true,
                    deletedAt = null,
                    updatedAt = nowIso
                )
            )
        )

        db.pendingMutationDao().insert(
            PendingMutationEntity(
                clientMutationId = request.clientMutationId,
                type = "ORDER",
                targetOrderId = null,
                payloadJson = gson.toJson(request),
                localPhotoPath = localPhotoPath,
                createdAt = System.currentTimeMillis()
            )
        )

        scheduleBackgroundSync()
    }

    suspend fun queueReceiveOrder(
        orderId: String,
        request: ReceiveOrderRequest,
        photoUri: Uri? = null
    ) = withContext(Dispatchers.IO) {
        val localPhotoPath = photoUri?.let { copyUriToInternalFile(it, "rec_${request.clientMutationId}") }
        db.pendingMutationDao().insert(
            PendingMutationEntity(
                clientMutationId = request.clientMutationId,
                type = "RECEIVE_ORDER",
                targetOrderId = orderId,
                payloadJson = gson.toJson(request),
                localPhotoPath = localPhotoPath,
                createdAt = System.currentTimeMillis()
            )
        )
        scheduleBackgroundSync()
    }

    fun scheduleBackgroundSync() {
        val constraints = Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build()
        val req = OneTimeWorkRequestBuilder<SyncWorker>()
            .setConstraints(constraints)
            .build()
        WorkManager.getInstance(context)
            .enqueueUniqueWork("vendortrack_sync", ExistingWorkPolicy.REPLACE, req)
    }

    suspend fun syncNow(): Result<Unit> = withContext(Dispatchers.IO) {
        if (session.accessToken == null) return@withContext Result.success(Unit)
        val client = api()

        return@withContext runCatching {
            val pending = db.pendingMutationDao().getAll()
            for (mutation in pending) {
                when (mutation.type) {
                    "PURCHASE" -> {
                        val req = gson.fromJson(mutation.payloadJson, CreatePurchaseRequest::class.java)
                        val created = client.createPurchase(req)
                        mutation.localPhotoPath?.let { path ->
                            uploadLocalPhoto(client, path, purchaseId = created.id)
                        }
                        db.purchaseDao().deleteById("local_${mutation.clientMutationId}")
                    }
                    "ORDER" -> {
                        val req = gson.fromJson(mutation.payloadJson, CreateOrderRequest::class.java)
                        val created = client.createOrder(req)
                        mutation.localPhotoPath?.let { path ->
                            uploadLocalPhoto(client, path, orderId = created.id)
                        }
                        db.orderDao().deleteById("local_${mutation.clientMutationId}")
                    }
                    "RECEIVE_ORDER" -> {
                        val orderId = mutation.targetOrderId
                        if (orderId != null) {
                            val req = gson.fromJson(mutation.payloadJson, ReceiveOrderRequest::class.java)
                            val updated = client.receiveOrder(orderId, req)
                            val latestReceiptId = updated.receipts.firstOrNull()?.id
                            if (latestReceiptId != null && mutation.localPhotoPath != null) {
                                uploadLocalPhoto(client, mutation.localPhotoPath, receiptId = latestReceiptId)
                            }
                        }
                    }
                }
                db.pendingMutationDao().deleteById(mutation.clientMutationId)
            }

            val pull = client.syncPull(session.lastSyncAt)
            val vendorNameMap = pull.vendors.associate { it.id to it.name }.toMutableMap()
            val productMap = pull.products.associateBy { it.id }

            db.vendorDao().upsertAll(
                pull.vendors.map {
                    VendorEntity(
                        id = it.id,
                        name = it.name,
                        phone = it.phone,
                        email = it.email,
                        address = it.address,
                        gstNumber = it.gstNumber,
                        notes = it.notes,
                        isActive = it.isActive,
                        deletedAt = it.deletedAt,
                        updatedAt = it.updatedAt
                    )
                }
            )

            db.productDao().upsertAll(
                pull.products.map {
                    val lvName = it.latestVendorId?.let { vId ->
                        vendorNameMap[vId] ?: db.vendorDao().getNameById(vId)
                    }
                    ProductEntity(
                        id = it.id,
                        name = it.name,
                        sku = it.sku,
                        unit = it.unit,
                        brandName = it.brand?.name,
                        latestPrice = it.latestPrice,
                        latestUnit = it.latestUnit,
                        latestPurchaseDate = it.latestPurchaseDate,
                        latestVendorId = it.latestVendorId,
                        latestVendorName = lvName,
                        notes = it.notes,
                        deletedAt = it.deletedAt,
                        updatedAt = it.updatedAt
                    )
                }
            )

            val attachmentEntities = mutableListOf<AttachmentEntity>()

            val purchases = pull.purchases.map { p ->
                val vName = p.vendorId?.let { id -> vendorNameMap[id] ?: db.vendorDao().getNameById(id) }
                val prod = p.productId?.let { productMap[it] }
                p.attachments.forEach { att ->
                    attachmentEntities.add(
                        AttachmentEntity(
                            id = att.id,
                            originalName = att.originalName,
                            mimeType = att.mimeType,
                            sizeBytes = att.sizeBytes,
                            purchaseId = p.id,
                            orderId = null,
                            receiptId = null
                        )
                    )
                }
                PurchaseEntity(
                    id = p.id,
                    entryMode = p.entryMode,
                    recordType = p.recordType,
                    billNumber = p.billNumber,
                    vendorId = p.vendorId,
                    vendorName = vName,
                    productId = p.productId,
                    productName = prod?.name,
                    brandName = prod?.brand?.name,
                    quantity = p.quantity,
                    unit = p.unit,
                    unitPrice = p.unitPrice,
                    totalPrice = p.totalPrice,
                    rawRateText = p.rawRateText,
                    discountNote = p.discountNote,
                    gstPercent = p.gstPercent,
                    purchaseDate = p.purchaseDate,
                    notes = p.notes,
                    createdByName = p.createdBy?.fullName,
                    attachmentCount = p.attachments.size,
                    firstAttachmentId = p.attachments.firstOrNull()?.id,
                    pendingSync = false,
                    deletedAt = p.deletedAt,
                    updatedAt = p.updatedAt
                )
            }
            db.purchaseDao().upsertAll(purchases)

            val orderEntities = pull.orders.map { o ->
                val vName = vendorNameMap[o.vendorId] ?: db.vendorDao().getNameById(o.vendorId)
                o.attachments.forEach { att ->
                    attachmentEntities.add(
                        AttachmentEntity(
                            id = att.id,
                            originalName = att.originalName,
                            mimeType = att.mimeType,
                            sizeBytes = att.sizeBytes,
                            purchaseId = null,
                            orderId = o.id,
                            receiptId = null
                        )
                    )
                }
                val summary = if (o.items.isNotEmpty()) {
                    o.items.joinToString(", ") { item ->
                        val pName = productMap[item.productId]?.name ?: "Item"
                        "$pName (${item.receivedQty}/${item.orderedQty} ${item.unit})"
                    }
                } else {
                    o.notes ?: "Photo / handwritten note"
                }
                OrderEntity(
                    id = o.id,
                    orderNumber = o.orderNumber,
                    entryMode = o.entryMode,
                    vendorId = o.vendorId,
                    vendorName = vName,
                    orderDate = o.orderDate,
                    expectedDate = o.expectedDate,
                    status = o.status,
                    notes = o.notes,
                    createdByName = o.createdBy?.fullName,
                    itemsSummary = summary,
                    attachmentCount = o.attachments.size,
                    pendingSync = false,
                    deletedAt = o.deletedAt,
                    updatedAt = o.updatedAt
                )
            }
            db.orderDao().upsertOrders(orderEntities)

            val allOrderItems = pull.orders.flatMap { o ->
                o.items.map { item ->
                    OrderItemEntity(
                        id = item.id,
                        orderId = item.orderId,
                        productId = item.productId,
                        productName = productMap[item.productId]?.name ?: "Item",
                        orderedQty = item.orderedQty,
                        receivedQty = item.receivedQty,
                        unit = item.unit,
                        expectedPrice = item.expectedPrice
                    )
                }
            }
            db.orderDao().upsertOrderItems(allOrderItems)
            if (attachmentEntities.isNotEmpty()) {
                db.attachmentDao().upsertAll(attachmentEntities)
            }

            session.lastSyncAt = pull.serverTime
        }
    }

    suspend fun uploadPhotoNow(
        uri: Uri,
        purchaseId: String? = null,
        orderId: String? = null
    ) = withContext(Dispatchers.IO) {
        val path = copyUriToInternalFile(uri, "att_${UUID.randomUUID()}") ?: return@withContext
        uploadLocalPhoto(api(), path, purchaseId = purchaseId, orderId = orderId)
    }

    private suspend fun uploadLocalPhoto(
        client: VendorTrackApi,
        path: String,
        purchaseId: String? = null,
        orderId: String? = null,
        receiptId: String? = null
    ) {
        val file = File(path)
        if (!file.exists()) return
        val reqBody = file.asRequestBody("image/*".toMediaTypeOrNull())
        val part = MultipartBody.Part.createFormData("file", file.name, reqBody)
        client.uploadAttachment(
            file = part,
            purchaseId = purchaseId?.toRequestBody("text/plain".toMediaTypeOrNull()),
            orderId = orderId?.toRequestBody("text/plain".toMediaTypeOrNull()),
            receiptId = receiptId?.toRequestBody("text/plain".toMediaTypeOrNull())
        )
        file.delete()
    }

    private fun copyUriToInternalFile(uri: Uri, prefix: String): String? {
        val dir = File(context.filesDir, "pending_photos").apply { mkdirs() }
        val target = File(dir, "${prefix}_${UUID.randomUUID()}.jpg")
        return runCatching {
            context.contentResolver.openInputStream(uri)?.use { input ->
                target.outputStream().use { output -> input.copyTo(output) }
            }
            target.absolutePath
        }.getOrNull()
    }
}
