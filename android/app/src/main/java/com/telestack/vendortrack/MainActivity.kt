package com.telestack.vendortrack

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material.icons.filled.Store
import androidx.compose.material3.Badge
import androidx.compose.material3.BadgedBox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import com.telestack.vendortrack.ui.CatalogScreen
import com.telestack.vendortrack.ui.LoginScreen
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
import com.telestack.vendortrack.ui.VendorTrackViewModel
import com.telestack.vendortrack.ui.theme.VendorTrackTheme
import com.telestack.vendortrack.ui.theme.VtColors

private sealed interface DetailRoute {
    data class Purchase(val id: String) : DetailRoute
    data class Order(val id: String) : DetailRoute
    data class Vendor(val id: String) : DetailRoute
    data class Product(val id: String) : DetailRoute
    data object StaffDirectory : DetailRoute
    data class StaffDetail(val id: String) : DetailRoute
}

class MainActivity : ComponentActivity() {
    @OptIn(ExperimentalMaterial3Api::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            VendorTrackTheme {
                val vm: VendorTrackViewModel = viewModel()
                val user by vm.currentUser.collectAsState()
                val isDemo by vm.isDemoMode.collectAsState()
                val pendingCount by vm.pendingSyncCount.collectAsState()
                val isLive by vm.isRealtimeConnected.collectAsState()
                val isSyncing by vm.isSyncing.collectAsState()
                val infoMsg by vm.infoMessage.collectAsState()
                val errMsg by vm.errorMessage.collectAsState()

                var selectedTab by remember { mutableIntStateOf(0) }
                var detailRoute by remember { mutableStateOf<DetailRoute?>(null) }
                var purchaseDraft by remember { mutableStateOf<PurchaseDraftUi?>(null) }
                var orderDraft by remember { mutableStateOf<OrderDraftUi?>(null) }

                val snackbarHostState = remember { SnackbarHostState() }
                LaunchedEffect(infoMsg, errMsg) {
                    val msg = errMsg ?: infoMsg
                    if (msg != null) {
                        snackbarHostState.showSnackbar(msg)
                        vm.clearMessages()
                    }
                }

                BackHandler(enabled = detailRoute != null) {
                    detailRoute = when (detailRoute) {
                        is DetailRoute.StaffDetail -> DetailRoute.StaffDirectory
                        else -> null
                    }
                }

                val activeUser = user
                if (activeUser == null) {
                    LoginScreen(vm)
                } else {
                    Scaffold(
                        snackbarHost = { SnackbarHost(snackbarHostState) },
                        topBar = {
                            TopAppBar(
                                colors = TopAppBarDefaults.topAppBarColors(
                                    containerColor = VtColors.Slate900,
                                    titleContentColor = Color.White,
                                    actionIconContentColor = Color.White
                                ),
                                title = {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Text("VendorTrack", fontWeight = FontWeight.Bold)
                                        Spacer(Modifier.width(10.dp))
                                        when {
                                            isDemo -> StatusPill("DEMO", Color(0xFFEEF2FF), VtColors.Indigo700, VtColors.Indigo700)
                                            isSyncing -> StatusPill("SYNCING", Color.White, VtColors.Indigo700, VtColors.Indigo700)
                                            isLive -> StatusPill("LIVE", VtColors.Emerald50, VtColors.Emerald700, VtColors.Emerald700)
                                            else -> StatusPill("OFFLINE", VtColors.Amber50, VtColors.Amber700, VtColors.Amber700)
                                        }
                                    }
                                },
                                actions = {
                                    IconButton(onClick = { vm.refreshSync(silent = false) }) {
                                        if (pendingCount > 0) {
                                            BadgedBox(badge = { Badge { Text("$pendingCount") } }) {
                                                Icon(Icons.Default.Refresh, contentDescription = "Sync")
                                            }
                                        } else {
                                            Icon(Icons.Default.Refresh, contentDescription = "Sync")
                                        }
                                    }
                                }
                            )
                        },
                        bottomBar = {
                            NavigationBar(containerColor = VtColors.Surface) {
                                NavigationBarItem(
                                    selected = selectedTab == 0 && detailRoute == null,
                                    onClick = { selectedTab = 0; detailRoute = null },
                                    icon = { Icon(Icons.Default.Home, contentDescription = null) },
                                    label = { Text("Overview") }
                                )
                                NavigationBarItem(
                                    selected = selectedTab == 1 && detailRoute == null,
                                    onClick = { selectedTab = 1; detailRoute = null },
                                    icon = { Icon(Icons.Default.ShoppingCart, contentDescription = null) },
                                    label = { Text("Purchases") }
                                )
                                NavigationBarItem(
                                    selected = selectedTab == 2 && detailRoute == null,
                                    onClick = { selectedTab = 2; detailRoute = null },
                                    icon = { Icon(Icons.Default.Inventory2, contentDescription = null) },
                                    label = { Text("Orders") }
                                )
                                NavigationBarItem(
                                    selected = selectedTab == 3 && detailRoute == null,
                                    onClick = { selectedTab = 3; detailRoute = null },
                                    icon = { Icon(Icons.Default.Store, contentDescription = null) },
                                    label = { Text("Items") }
                                )
                                NavigationBarItem(
                                    selected = selectedTab == 4 && detailRoute == null,
                                    onClick = { selectedTab = 4; detailRoute = null },
                                    icon = { Icon(Icons.Default.Person, contentDescription = null) },
                                    label = { Text("Account") }
                                )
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
                                    onOpenStaff = { detailRoute = DetailRoute.StaffDetail(it) }
                                )
                                is DetailRoute.StaffDetail -> StaffDetailScreen(
                                    staffId = route.id,
                                    currentUserId = activeUser.id,
                                    vm = vm,
                                    onBack = { detailRoute = DetailRoute.StaffDirectory }
                                )
                                null -> when (selectedTab) {
                                    0 -> OverviewScreen(
                                        vm = vm,
                                        user = activeUser,
                                        onQuickPurchase = {
                                            purchaseDraft = PurchaseDraftUi()
                                            selectedTab = 1
                                        },
                                        onQuickOrder = {
                                            orderDraft = OrderDraftUi()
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
                                        } else null
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
