package com.telestack.vendortrack

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ReceiptLong
import androidx.compose.material.icons.automirrored.outlined.ReceiptLong
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Storefront
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Inventory2
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Storefront
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.telestack.vendortrack.ui.AuditAndTrashScreen
import com.telestack.vendortrack.ui.CatalogScreen
import com.telestack.vendortrack.ui.GlobalSearchBottomSheet
import com.telestack.vendortrack.ui.LoginScreen
import com.telestack.vendortrack.ui.LottieAssetView
import com.telestack.vendortrack.ui.MyProfileScreen
import com.telestack.vendortrack.ui.OrderDetailScreen
import com.telestack.vendortrack.ui.OrderDraftUi
import com.telestack.vendortrack.ui.OrdersScreen
import com.telestack.vendortrack.ui.OverviewScreen
import com.telestack.vendortrack.ui.ProductDetailScreen
import com.telestack.vendortrack.ui.PurchaseDetailScreen
import com.telestack.vendortrack.ui.PurchaseDraftUi
import com.telestack.vendortrack.ui.PurchasesScreen
import com.telestack.vendortrack.ui.StaffDetailScreen
import com.telestack.vendortrack.ui.StaffDirectoryScreen
import com.telestack.vendortrack.ui.StatusPill
import com.telestack.vendortrack.ui.VendorDetailScreen
import com.telestack.vendortrack.ui.VendorTrackSplashScreen
import com.telestack.vendortrack.ui.VendorTrackViewModel
import com.telestack.vendortrack.ui.theme.VendorTrackTheme
import com.telestack.vendortrack.ui.theme.VtColors
import kotlinx.coroutines.delay

private sealed interface DetailRoute {
    data class Purchase(val id: String) : DetailRoute
    data class Order(val id: String) : DetailRoute
    data class Vendor(val id: String) : DetailRoute
    data class Product(val id: String) : DetailRoute
    data object StaffDirectory : DetailRoute
    data class StaffDetail(val id: String) : DetailRoute
    data object AuditAndTrash : DetailRoute
}

class MainActivity : ComponentActivity() {
    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            val vm: VendorTrackViewModel = viewModel()
            val user by vm.currentUser.collectAsState()
            val isDemo by vm.isDemoMode.collectAsState()
            val pendingCount by vm.pendingSyncCount.collectAsState()
            val isLive by vm.isRealtimeConnected.collectAsState()
            val isSyncing by vm.isSyncing.collectAsState()
            val infoMsg by vm.infoMessage.collectAsState()
            val errMsg by vm.errorMessage.collectAsState()

            var showSplash by rememberSaveable { mutableStateOf(true) }

            VendorTrackTheme(darkSystemBars = showSplash) {
                var selectedTab by remember { mutableIntStateOf(0) }
                var detailRoute by remember { mutableStateOf<DetailRoute?>(null) }
                var purchaseDraft by remember { mutableStateOf<PurchaseDraftUi?>(null) }
                var orderDraft by remember { mutableStateOf<OrderDraftUi?>(null) }
                var showGlobalSearch by remember { mutableStateOf(false) }
                var celebrationMsg by remember { mutableStateOf<String?>(null) }

                val snackbarHostState = remember { SnackbarHostState() }
                LaunchedEffect(infoMsg, errMsg) {
                    if (errMsg != null) {
                        snackbarHostState.showSnackbar(errMsg!!)
                        vm.clearMessages()
                    } else if (infoMsg != null) {
                        celebrationMsg = infoMsg
                        vm.clearMessages()
                    }
                }
                LaunchedEffect(celebrationMsg) {
                    if (celebrationMsg != null) {
                        delay(2200)
                        celebrationMsg = null
                    }
                }

                BackHandler(enabled = !showSplash && detailRoute != null) {
                    detailRoute = when (detailRoute) {
                        is DetailRoute.StaffDetail -> DetailRoute.StaffDirectory
                        else -> null
                    }
                }

                val activeUser = user
                Box(Modifier.fillMaxSize()) {
                    if (activeUser == null) {
                        LoginScreen(vm)
                    } else {
                        Box(Modifier.fillMaxSize()) {
                        Scaffold(
                            containerColor = VtColors.Canvas,
                            snackbarHost = { SnackbarHost(snackbarHostState) },
                            topBar = {
                                Column {
                                    TopAppBar(
                                        colors = TopAppBarDefaults.topAppBarColors(
                                            containerColor = VtColors.Surface,
                                            titleContentColor = VtColors.Slate900,
                                            actionIconContentColor = VtColors.Slate700
                                        ),
                                        title = {
                                            Row(
                                                verticalAlignment = Alignment.CenterVertically,
                                                horizontalArrangement = Arrangement.spacedBy(10.dp)
                                            ) {
                                                Image(
                                                    painter = painterResource(id = R.drawable.vt_brand_mark),
                                                    contentDescription = "VendorTrack",
                                                    modifier = Modifier.size(30.dp)
                                                )
                                                Text(
                                                    "VendorTrack",
                                                    style = MaterialTheme.typography.titleLarge,
                                                    fontWeight = FontWeight.ExtraBold
                                                )
                                                when {
                                                    isDemo -> StatusPill("DEMO", VtColors.Indigo700, VtColors.Indigo50)
                                                    isSyncing -> StatusPill("SYNCING", VtColors.Indigo700, VtColors.Indigo50)
                                                    isLive -> StatusPill("LIVE", VtColors.Emerald700, VtColors.Emerald50)
                                                    else -> StatusPill("OFFLINE", VtColors.Amber700, VtColors.Amber50)
                                                }
                                            }
                                        },
                                        actions = {
                                            Surface(
                                                color = VtColors.SurfaceAlt,
                                                shape = CircleShape,
                                                modifier = Modifier.padding(end = 6.dp)
                                            ) {
                                                IconButton(
                                                    onClick = { showGlobalSearch = true },
                                                    modifier = Modifier.size(38.dp)
                                                ) {
                                                    Icon(Icons.Default.Search, contentDescription = "Global Search", modifier = Modifier.size(20.dp))
                                                }
                                            }
                                            Surface(
                                                color = VtColors.SurfaceAlt,
                                                shape = CircleShape,
                                                modifier = Modifier.padding(end = 8.dp)
                                            ) {
                                                IconButton(
                                                    onClick = { vm.refreshSync(silent = false) },
                                                    modifier = Modifier.size(38.dp)
                                                ) {
                                                    if (pendingCount > 0) {
                                                        BadgedBox(badge = { Badge { Text("$pendingCount") } }) {
                                                            Icon(Icons.Default.Refresh, contentDescription = "Sync", modifier = Modifier.size(20.dp))
                                                        }
                                                    } else {
                                                        Icon(Icons.Default.Refresh, contentDescription = "Sync", modifier = Modifier.size(20.dp))
                                                    }
                                                }
                                            }
                                        }
                                    )
                                    HorizontalDivider(color = VtColors.Border.copy(alpha = 0.7f))
                                }
                            },
                            bottomBar = {
                                if (detailRoute == null) {
                                    Column {
                                        HorizontalDivider(color = VtColors.Border.copy(alpha = 0.7f))
                                        NavigationBar(
                                            containerColor = VtColors.Surface,
                                            tonalElevation = 0.dp
                                        ) {
                                            val navColors = NavigationBarItemDefaults.colors(
                                                selectedIconColor = VtColors.Indigo700,
                                                selectedTextColor = VtColors.Indigo700,
                                                indicatorColor = VtColors.Indigo50,
                                                unselectedIconColor = VtColors.Slate500,
                                                unselectedTextColor = VtColors.Slate500
                                            )
                                            NavigationBarItem(
                                                selected = selectedTab == 0,
                                                onClick = { selectedTab = 0; detailRoute = null },
                                                colors = navColors,
                                                icon = {
                                                    Icon(
                                                        if (selectedTab == 0) Icons.Filled.Home else Icons.Outlined.Home,
                                                        contentDescription = null
                                                    )
                                                },
                                                label = { Text("Home", maxLines = 1) }
                                            )
                                            NavigationBarItem(
                                                selected = selectedTab == 1,
                                                onClick = { selectedTab = 1; detailRoute = null },
                                                colors = navColors,
                                                icon = {
                                                    Icon(
                                                        if (selectedTab == 1) Icons.AutoMirrored.Filled.ReceiptLong else Icons.AutoMirrored.Outlined.ReceiptLong,
                                                        contentDescription = null
                                                    )
                                                },
                                                label = { Text("Purchases", maxLines = 1) }
                                            )
                                            NavigationBarItem(
                                                selected = selectedTab == 2,
                                                onClick = { selectedTab = 2; detailRoute = null },
                                                colors = navColors,
                                                icon = {
                                                    Icon(
                                                        if (selectedTab == 2) Icons.Filled.Inventory2 else Icons.Outlined.Inventory2,
                                                        contentDescription = null
                                                    )
                                                },
                                                label = { Text("Orders", maxLines = 1) }
                                            )
                                            NavigationBarItem(
                                                selected = selectedTab == 3,
                                                onClick = { selectedTab = 3; detailRoute = null },
                                                colors = navColors,
                                                icon = {
                                                    Icon(
                                                        if (selectedTab == 3) Icons.Filled.Storefront else Icons.Outlined.Storefront,
                                                        contentDescription = null
                                                    )
                                                },
                                                label = { Text("Catalog", maxLines = 1) }
                                            )
                                            NavigationBarItem(
                                                selected = selectedTab == 4,
                                                onClick = { selectedTab = 4; detailRoute = null },
                                                colors = navColors,
                                                icon = {
                                                    Icon(
                                                        if (selectedTab == 4) Icons.Filled.Person else Icons.Outlined.Person,
                                                        contentDescription = null
                                                    )
                                                },
                                                label = { Text("Account", maxLines = 1) }
                                            )
                                        }
                                    }
                                }
                            }
                        ) { innerPadding ->
                            Box(Modifier.padding(innerPadding)) {
                                when (val route = detailRoute) {
                                    is DetailRoute.Purchase -> PurchaseDetailScreen(
                                        purchaseId = route.id,
                                        vm = vm,
                                        user = activeUser,
                                        onBack = { detailRoute = null },
                                        onOpenVendor = { detailRoute = DetailRoute.Vendor(it) },
                                        onOpenProduct = { detailRoute = DetailRoute.Product(it) },
                                        onRepeatPurchase = { draft ->
                                            purchaseDraft = draft
                                            detailRoute = null
                                            selectedTab = 1
                                        }
                                    )
                                    is DetailRoute.Order -> OrderDetailScreen(
                                        orderId = route.id,
                                        vm = vm,
                                        user = activeUser,
                                        onBack = { detailRoute = null },
                                        onOpenVendor = { detailRoute = DetailRoute.Vendor(it) },
                                        onOpenProduct = { detailRoute = DetailRoute.Product(it) },
                                        onRepeatOrder = { draft ->
                                            orderDraft = draft
                                            detailRoute = null
                                            selectedTab = 2
                                        }
                                    )
                                    is DetailRoute.Vendor -> VendorDetailScreen(
                                        vendorId = route.id,
                                        vm = vm,
                                        user = activeUser,
                                        onBack = { detailRoute = null },
                                        onOpenPurchase = { detailRoute = DetailRoute.Purchase(it) },
                                        onOpenOrder = { detailRoute = DetailRoute.Order(it) },
                                        onNewPurchase = { draft ->
                                            purchaseDraft = draft
                                            detailRoute = null
                                            selectedTab = 1
                                        },
                                        onNewOrder = { draft ->
                                            orderDraft = draft
                                            detailRoute = null
                                            selectedTab = 2
                                        }
                                    )
                                    is DetailRoute.Product -> ProductDetailScreen(
                                        productId = route.id,
                                        vm = vm,
                                        user = activeUser,
                                        onBack = { detailRoute = null },
                                        onOpenPurchase = { detailRoute = DetailRoute.Purchase(it) },
                                        onOpenVendor = { detailRoute = DetailRoute.Vendor(it) },
                                        onNewPurchase = { draft ->
                                            purchaseDraft = draft
                                            detailRoute = null
                                            selectedTab = 1
                                        },
                                        onNewOrder = { draft ->
                                            orderDraft = draft
                                            detailRoute = null
                                            selectedTab = 2
                                        }
                                    )
                                    is DetailRoute.StaffDirectory -> StaffDirectoryScreen(
                                        vm = vm,
                                        onBack = { detailRoute = null },
                                        onOpenStaff = { detailRoute = DetailRoute.StaffDetail(it) }
                                    )
                                    is DetailRoute.StaffDetail -> StaffDetailScreen(
                                        staffId = route.id,
                                        currentUserId = activeUser.id,
                                        vm = vm,
                                        onBack = { detailRoute = DetailRoute.StaffDirectory }
                                    )
                                    is DetailRoute.AuditAndTrash -> AuditAndTrashScreen(
                                        vm = vm,
                                        onBack = { detailRoute = null }
                                    )
                                    null -> when (selectedTab) {
                                        0 -> OverviewScreen(
                                            vm = vm,
                                            user = activeUser,
                                            onQuickPurchase = { draft ->
                                                purchaseDraft = draft
                                                selectedTab = 1
                                            },
                                            onQuickOrder = { draft ->
                                                orderDraft = draft
                                                selectedTab = 2
                                            },
                                            onOpenOrder = { detailRoute = DetailRoute.Order(it) },
                                            onOpenProduct = { detailRoute = DetailRoute.Product(it) }
                                        )
                                        1 -> PurchasesScreen(
                                            vm = vm,
                                            user = activeUser,
                                            initialDraft = purchaseDraft,
                                            onClearDraft = { purchaseDraft = null },
                                            onOpenPurchase = { detailRoute = DetailRoute.Purchase(it) }
                                        )
                                        2 -> OrdersScreen(
                                            vm = vm,
                                            user = activeUser,
                                            initialDraft = orderDraft,
                                            onClearDraft = { orderDraft = null },
                                            onOpenOrder = { detailRoute = DetailRoute.Order(it) }
                                        )
                                        3 -> CatalogScreen(
                                            vm = vm,
                                            user = activeUser,
                                            onOpenVendor = { detailRoute = DetailRoute.Vendor(it) },
                                            onOpenProduct = { detailRoute = DetailRoute.Product(it) }
                                        )
                                        4 -> MyProfileScreen(
                                            vm = vm,
                                            user = activeUser,
                                            onOpenStaffDirectory = if (activeUser.isAdmin) {
                                                { detailRoute = DetailRoute.StaffDirectory }
                                            } else null,
                                            onOpenAuditAndTrash = if (activeUser.isAdmin) {
                                                { detailRoute = DetailRoute.AuditAndTrash }
                                            } else null
                                        )
                                    }
                                }
                            }
                        }

                        // Floating Lottie success toast
                        if (showGlobalSearch) {
                            GlobalSearchBottomSheet(
                                vm = vm,
                                onDismiss = { showGlobalSearch = false },
                                onOpenProduct = { showGlobalSearch = false; detailRoute = DetailRoute.Product(it) },
                                onOpenVendor = { showGlobalSearch = false; detailRoute = DetailRoute.Vendor(it) },
                                onOpenPurchase = { showGlobalSearch = false; detailRoute = DetailRoute.Purchase(it) },
                                onOpenOrder = { showGlobalSearch = false; detailRoute = DetailRoute.Order(it) }
                            )
                        }

                        AnimatedVisibility(
                            visible = celebrationMsg != null,
                            enter = slideInVertically(initialOffsetY = { -it }) + fadeIn(),
                            exit = slideOutVertically(targetOffsetY = { -it }) + fadeOut(),
                            modifier = Modifier
                                .align(Alignment.TopCenter)
                                .padding(top = 68.dp, start = 20.dp, end = 20.dp)
                        ) {
                            Surface(
                                color = VtColors.Slate900,
                                shape = RoundedCornerShape(50),
                                shadowElevation = 8.dp,
                                border = BorderStroke(1.dp, VtColors.Indigo600.copy(alpha = 0.6f))
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 14.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    LottieAssetView(
                                        assetPath = "lottie/success_pulse.json",
                                        iterations = 1,
                                        modifier = Modifier.size(30.dp)
                                    )
                                    Spacer(Modifier.width(8.dp))
                                    Text(
                                        text = celebrationMsg ?: "",
                                        color = Color.White,
                                        style = MaterialTheme.typography.labelLarge,
                                        maxLines = 2
                                    )
                                }
                            }
                        }
                        }
                    }

                    AnimatedVisibility(
                        visible = showSplash,
                        exit = fadeOut(tween(300)) + scaleOut(targetScale = 1.03f, animationSpec = tween(300))
                    ) {
                        val statusText = when {
                            isDemo -> "Demo Ledger Ready · Offline Mode"
                            activeUser != null -> "Welcome back, ${activeUser.fullName.substringBefore(' ')}"
                            else -> "Offline Ledger · Real-Time Counter Sync"
                        }
                        VendorTrackSplashScreen(
                            statusLabel = statusText,
                            isLiveReady = activeUser != null || isLive,
                            onFinished = { showSplash = false }
                        )
                    }
                }
            }
        }
    }
}
