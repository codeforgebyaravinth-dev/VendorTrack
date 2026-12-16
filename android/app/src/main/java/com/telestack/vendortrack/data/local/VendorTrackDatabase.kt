package com.telestack.vendortrack.data.local

import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase

@Database(
    entities = [
        VendorEntity::class,
        ProductEntity::class,
        PurchaseEntity::class,
        OrderEntity::class,
        OrderItemEntity::class,
        AttachmentEntity::class,
        PendingMutationEntity::class
    ],
    version = 5,
    exportSchema = false
)
abstract class VendorTrackDatabase : RoomDatabase() {
    abstract fun vendorDao(): VendorDao
    abstract fun productDao(): ProductDao
    abstract fun purchaseDao(): PurchaseDao
    abstract fun orderDao(): OrderDao
    abstract fun attachmentDao(): AttachmentDao
    abstract fun pendingMutationDao(): PendingMutationDao

    companion object {
        @Volatile
        private var INSTANCE: VendorTrackDatabase? = null

        fun getInstance(context: Context): VendorTrackDatabase {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: Room.databaseBuilder(
                    context.applicationContext,
                    VendorTrackDatabase::class.java,
                    "vendortrack.db"
                )
                    .fallbackToDestructiveMigration()
                    .build()
                    .also { INSTANCE = it }
            }
        }
    }
}
