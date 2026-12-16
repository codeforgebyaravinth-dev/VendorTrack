package com.telestack.vendortrack.data.remote

import android.content.Context
import coil.ImageLoader
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.RequestBody
import okhttp3.ResponseBody
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.DELETE
import retrofit2.http.GET
import retrofit2.http.Multipart
import retrofit2.http.PATCH
import retrofit2.http.POST
import retrofit2.http.Part
import retrofit2.http.Path
import retrofit2.http.Query
import retrofit2.http.Streaming
import java.util.concurrent.TimeUnit

interface VendorTrackApi {
    @GET("api/v1/health")
    suspend fun health(): HealthResponse

    @POST("api/v1/auth/login")
    suspend fun login(@Body body: LoginRequest): AuthResponse

    @POST("api/v1/auth/refresh")
    suspend fun refresh(@Body body: RefreshRequest): AuthResponse

    @POST("api/v1/auth/change-password")
    suspend fun changePassword(@Body body: ChangePasswordRequest): Map<String, Any>

    @GET("api/v1/auth/me")
    suspend fun me(): MeResponse

    @GET("api/v1/sync/pull")
    suspend fun syncPull(@Query("since") since: String?): SyncPullResponse

    @POST("api/v1/vendors")
    suspend fun createVendor(@Body body: CreateVendorRequest): VendorDto

    @PATCH("api/v1/vendors/{id}")
    suspend fun updateVendor(
        @Path("id") id: String,
        @Body body: UpdateVendorRequest
    ): VendorDto

    @DELETE("api/v1/vendors/{id}")
    suspend fun deleteVendor(@Path("id") id: String): Map<String, Any>

    @POST("api/v1/products")
    suspend fun createProduct(@Body body: CreateProductRequest): ProductDto

    @PATCH("api/v1/products/{id}")
    suspend fun updateProduct(
        @Path("id") id: String,
        @Body body: UpdateProductRequest
    ): ProductDto

    @DELETE("api/v1/products/{id}")
    suspend fun deleteProduct(@Path("id") id: String): Map<String, Any>

    @GET("api/v1/products/{id}/vendor-comparison")
    suspend fun getVendorComparison(@Path("id") id: String): List<VendorPriceComparisonDto>

    @GET("api/v1/products/{id}/rate-check")
    suspend fun rateCheck(
        @Path("id") id: String,
        @Query("unitPrice") unitPrice: Double
    ): RateCheckDto

    @GET("api/v1/search")
    suspend fun globalSearch(@Query("q") q: String): GlobalSearchDto

    @GET("api/v1/audit-logs")
    suspend fun listAuditLogs(
        @Query("entityType") entityType: String? = null,
        @Query("limit") limit: Int = 60
    ): List<AuditLogDto>

    @GET("api/v1/trash")
    suspend fun listTrash(): TrashResponseDto

    @POST("api/v1/trash/{entityType}/{id}/restore")
    suspend fun restoreTrash(
        @Path("entityType") entityType: String,
        @Path("id") id: String
    ): Map<String, Any>

    @POST("api/v1/purchases")
    suspend fun createPurchase(@Body body: CreatePurchaseRequest): PurchaseDto

    @PATCH("api/v1/purchases/{id}")
    suspend fun updatePurchase(
        @Path("id") id: String,
        @Body body: UpdatePurchaseRequest
    ): PurchaseDto

    @DELETE("api/v1/purchases/{id}")
    suspend fun deletePurchase(@Path("id") id: String): Map<String, Any>

    @POST("api/v1/orders")
    suspend fun createOrder(@Body body: CreateOrderRequest): OrderDto

    @PATCH("api/v1/orders/{id}")
    suspend fun updateOrder(
        @Path("id") id: String,
        @Body body: UpdateOrderRequest
    ): OrderDto

    @POST("api/v1/orders/{id}/receive")
    suspend fun receiveOrder(
        @Path("id") orderId: String,
        @Body body: ReceiveOrderRequest
    ): OrderDto

    @PATCH("api/v1/orders/{id}/cancel")
    suspend fun cancelOrder(@Path("id") id: String): OrderDto

    @DELETE("api/v1/orders/{id}")
    suspend fun deleteOrder(@Path("id") id: String): Map<String, Any>

    @Multipart
    @POST("api/v1/attachments/upload")
    suspend fun uploadAttachment(
        @Part file: MultipartBody.Part,
        @Part("purchaseId") purchaseId: RequestBody? = null,
        @Part("orderId") orderId: RequestBody? = null,
        @Part("receiptId") receiptId: RequestBody? = null
    ): AttachmentDto

    @DELETE("api/v1/attachments/{id}")
    suspend fun deleteAttachment(@Path("id") id: String): Map<String, Any>

    @GET("api/v1/users")
    suspend fun listUsers(): List<UserDto>

    @GET("api/v1/users/{id}")
    suspend fun getStaffDetail(@Path("id") id: String): StaffDetailDto

    @POST("api/v1/users")
    suspend fun createUser(@Body body: CreateUserRequest): UserDto

    @PATCH("api/v1/users/{id}")
    suspend fun updateUser(
        @Path("id") userId: String,
        @Body body: UpdateUserRequest
    ): UserDto

    @PATCH("api/v1/users/{id}/password")
    suspend fun resetUserPassword(
        @Path("id") userId: String,
        @Body body: ResetPasswordRequest
    ): Map<String, Any>

    @POST("api/v1/users/{id}/revoke-sessions")
    suspend fun revokeSessions(@Path("id") userId: String): Map<String, Any>

    @Multipart
    @POST("api/v1/users/{id}/photo")
    suspend fun uploadUserPhoto(
        @Path("id") userId: String,
        @Part file: MultipartBody.Part
    ): UserDto

    @DELETE("api/v1/users/{id}/photo")
    suspend fun removeUserPhoto(@Path("id") userId: String): UserDto

    @DELETE("api/v1/users/{id}")
    suspend fun deleteUser(@Path("id") userId: String): Map<String, Any>

    @PATCH("api/v1/users/me/profile")
    suspend fun updateSelfProfile(@Body body: UpdateSelfProfileRequest): UserDto

    @Streaming
    @GET("api/v1/reports/purchases/excel")
    suspend fun downloadPurchasesExcel(): ResponseBody

    @Streaming
    @GET("api/v1/reports/purchases/pdf")
    suspend fun downloadPurchasesPdf(): ResponseBody

    @Streaming
    @GET("api/v1/reports/orders/excel")
    suspend fun downloadOrdersExcel(): ResponseBody

    @Streaming
    @GET("api/v1/reports/orders/pdf")
    suspend fun downloadOrdersPdf(): ResponseBody

    companion object {
        fun buildOkHttpClient(sessionStore: SessionStore): OkHttpClient {
            val logging = HttpLoggingInterceptor().apply {
                level = HttpLoggingInterceptor.Level.BASIC
            }
            return OkHttpClient.Builder()
                .connectTimeout(20, TimeUnit.SECONDS)
                .readTimeout(30, TimeUnit.SECONDS)
                .authenticator(TokenAuthenticator(sessionStore))
                .addInterceptor { chain ->
                    val reqBuilder = chain.request().newBuilder()
                    sessionStore.accessToken?.let { token ->
                        reqBuilder.addHeader("Authorization", "Bearer $token")
                    }
                    chain.proceed(reqBuilder.build())
                }
                .addInterceptor(logging)
                .build()
        }

        fun create(sessionStore: SessionStore): VendorTrackApi {
            val baseUrl = sessionStore.serverUrl.trimEnd('/') + "/"
            return Retrofit.Builder()
                .baseUrl(baseUrl)
                .client(buildOkHttpClient(sessionStore))
                .addConverterFactory(GsonConverterFactory.create())
                .build()
                .create(VendorTrackApi::class.java)
        }

        fun createImageLoader(context: Context, sessionStore: SessionStore): ImageLoader {
            return ImageLoader.Builder(context)
                .okHttpClient { buildOkHttpClient(sessionStore) }
                .build()
        }
    }
}
