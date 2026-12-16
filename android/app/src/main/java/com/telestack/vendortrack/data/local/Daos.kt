package com.telestack.vendortrack.data.local

import androidx.room.Dao
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.Query
import kotlinx.coroutines.flow.Flow

data class OverviewPriceRow(
    val id: String,
    val name: String,
    val latestPrice: Double?,
    val unit: String
)

@Dao
interface VendorDao {
    @Query("SELECT * FROM vendors WHERE deletedAt IS NULL AND isActive = 1 ORDER BY name COLLATE NOCASE ASC")
    fun observeAllAlphabetical(): Flow<List<VendorEntity>>

    @Query("SELECT * FROM vendors WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): VendorEntity?

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<VendorEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: VendorEntity)

    @Query("SELECT name FROM vendors WHERE id = :id LIMIT 1")
    suspend fun getNameById(id: String): String?
}

@Dao
interface ProductDao {
    @Query("SELECT * FROM products WHERE deletedAt IS NULL ORDER BY name COLLATE NOCASE ASC")
    fun observeAll(): Flow<List<ProductEntity>>

    @Query("SELECT * FROM products WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): ProductEntity?

    @Query(
        """
        SELECT id, name, latestPrice, COALESCE(latestUnit, unit) AS unit
        FROM products
        WHERE deletedAt IS NULL
          AND (:query = '' OR name LIKE '%' || :query || '%' OR COALESCE(brandName, '') LIKE '%' || :query || '%' OR COALESCE(sku, '') LIKE '%' || :query || '%')
        ORDER BY name COLLATE NOCASE ASC
        LIMIT 25
        """
    )
    fun searchOverviewPrices(query: String): Flow<List<OverviewPriceRow>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<ProductEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: ProductEntity)

    @Query("UPDATE products SET latestPrice = :price, latestUnit = :unit, latestVendorId = :vendorId, latestVendorName = :vendorName WHERE id = :productId")
    suspend fun updateLatestPrice(
        productId: String,
        price: Double,
        unit: String,
        vendorId: String?,
        vendorName: String?
    )
}

@Dao
interface PurchaseDao {
    @Query("SELECT * FROM purchases WHERE deletedAt IS NULL ORDER BY purchaseDate DESC, updatedAt DESC")
    fun observeAll(): Flow<List<PurchaseEntity>>

    @Query("SELECT * FROM purchases WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): PurchaseEntity?

    @Query("SELECT * FROM purchases WHERE deletedAt IS NULL AND vendorId = :vendorId ORDER BY purchaseDate DESC")
    fun observeByVendor(vendorId: String): Flow<List<PurchaseEntity>>

    @Query("SELECT * FROM purchases WHERE deletedAt IS NULL AND productId = :productId ORDER BY purchaseDate DESC")
    fun observeByProduct(productId: String): Flow<List<PurchaseEntity>>

    @Query("SELECT * FROM purchases WHERE deletedAt IS NULL AND productId = :productId ORDER BY purchaseDate DESC")
    suspend fun getByProduct(productId: String): List<PurchaseEntity>

    @Query("SELECT * FROM purchases WHERE deletedAt IS NULL ORDER BY purchaseDate DESC")
    suspend fun getAllSync(): List<PurchaseEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<PurchaseEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(item: PurchaseEntity)

    @Query("DELETE FROM purchases WHERE id = :id")
    suspend fun deleteById(id: String)
}

@Dao
interface OrderDao {
    @Query("SELECT * FROM orders WHERE deletedAt IS NULL ORDER BY orderDate DESC, updatedAt DESC")
    fun observeAll(): Flow<List<OrderEntity>>

    @Query("SELECT * FROM orders WHERE deletedAt IS NULL ORDER BY orderDate DESC")
    suspend fun getAllSync(): List<OrderEntity>

    @Query("SELECT * FROM orders WHERE id = :id LIMIT 1")
    suspend fun getById(id: String): OrderEntity?

    @Query("SELECT * FROM orders WHERE deletedAt IS NULL AND vendorId = :vendorId ORDER BY orderDate DESC")
    fun observeByVendor(vendorId: String): Flow<List<OrderEntity>>

    @Query("SELECT * FROM order_items WHERE orderId = :orderId")
    suspend fun getItemsForOrder(orderId: String): List<OrderItemEntity>

    @Query("SELECT * FROM order_items WHERE orderId = :orderId")
    fun observeItemsForOrder(orderId: String): Flow<List<OrderItemEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertOrders(items: List<OrderEntity>)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertOrderItems(items: List<OrderItemEntity>)

    @Query("SELECT * FROM order_items WHERE id = :id LIMIT 1")
    suspend fun getItemById(id: String): OrderItemEntity?

    @Query("DELETE FROM orders WHERE id = :id")
    suspend fun deleteById(id: String)
}

@Dao
interface AttachmentDao {
    @Query("SELECT * FROM attachments WHERE purchaseId = :purchaseId")
    fun observeForPurchase(purchaseId: String): Flow<List<AttachmentEntity>>

    @Query("SELECT * FROM attachments WHERE orderId = :orderId")
    fun observeForOrder(orderId: String): Flow<List<AttachmentEntity>>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsertAll(items: List<AttachmentEntity>)

    @Query("DELETE FROM attachments WHERE id = :id")
    suspend fun deleteById(id: String)
}

@Dao
interface PendingMutationDao {
    @Query("SELECT * FROM pending_mutations ORDER BY createdAt ASC")
    suspend fun getAll(): List<PendingMutationEntity>

    @Query("SELECT COUNT(*) FROM pending_mutations")
    fun observeCount(): Flow<Int>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(item: PendingMutationEntity)

    @Query("DELETE FROM pending_mutations WHERE clientMutationId = :id")
    suspend fun deleteById(id: String)
}
