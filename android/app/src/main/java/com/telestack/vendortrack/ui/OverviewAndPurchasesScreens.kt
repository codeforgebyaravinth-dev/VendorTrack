package com.telestack.vendortrack.ui

import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Description
import androidx.compose.material.icons.filled.ExpandLess
import androidx.compose.material.icons.filled.ExpandMore
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.PlayArrow
import androidx.compose.material.icons.filled.ReceiptLong
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingBag
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.telestack.vendortrack.R
import com.telestack.vendortrack.data.local.ProductEntity
import com.telestack.vendortrack.data.local.PurchaseEntity
import com.telestack.vendortrack.data.local.VendorEntity
import com.telestack.vendortrack.data.remote.UserDto
import com.telestack.vendortrack.ui.theme.VtColors
import kotlinx.coroutines.launch

data class PurchaseDraftUi(
    val entryMode: String = "ITEM_WISE",
    val vendorId: String? = null,
    val productId: String? = null,
    val quantity: String = "",
    val unit: String = "pcs",
    val unitPrice: String = "",
    val notes: String = ""
)

@Composable
fun LoginScreen(vm: VendorTrackViewModel) {
    val savedUrl by vm.serverUrl.collectAsState()
    val error by vm.errorMessage.collectAsState()
    val info by vm.infoMessage.collectAsState()

    var url by remember { mutableStateOf(savedUrl) }
    var email by remember { mutableStateOf("admin@vendortrack.local") }
    var password by remember { mutableStateOf("") }
    var showServerLogin by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .verticalScroll(rememberScrollState())
            .imePadding()
    ) {
        // Branded mobile hero banner (clean emblem + capability pills, no misleading loader animation)
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(bottomStart = 28.dp, bottomEnd = 28.dp))
                .background(
                    Brush.verticalGradient(
                        listOf(VtColors.HeroStart, VtColors.HeroEnd)
                    )
                )
                .statusBarsPadding()
                .padding(horizontal = 24.dp, vertical = 26.dp)
        ) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Surface(
                    shape = RoundedCornerShape(18.dp),
                    color = Color.White,
                    shadowElevation = 8.dp,
                    border = BorderStroke(1.5.dp, Color(0xFF2DD4BF).copy(alpha = 0.65f)),
                    modifier = Modifier.size(64.dp)
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        Image(
                            painter = painterResource(id = R.drawable.vt_brand_mark),
                            contentDescription = "VendorTrack Logo",
                            modifier = Modifier.size(46.dp)
                        )
                    }
                }
                Spacer(Modifier.height(14.dp))
                Text(
                    "VendorTrack",
                    style = MaterialTheme.typography.headlineMedium,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    "Fast Vendor Rates, Orders & Slip Book",
                    style = MaterialTheme.typography.bodySmall,
                    color = Color.White.copy(alpha = 0.84f)
                )
                Spacer(Modifier.height(16.dp))
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    listOf("Latest Rates", "Paper Slips", "Offline Sync").forEach { tag ->
                        Surface(
                            color = Color.White.copy(alpha = 0.12f),
                            shape = CircleShape,
                            border = BorderStroke(0.75.dp, Color.White.copy(alpha = 0.22f))
                        ) {
                            Text(
                                text = tag,
                                style = MaterialTheme.typography.labelSmall,
                                fontWeight = FontWeight.SemiBold,
                                color = Color.White,
                                modifier = Modifier.padding(horizontal = 11.dp, vertical = 5.dp)
                            )
                        }
                    }
                }
            }
        }

        Column(
            modifier = Modifier.padding(20.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            error?.let {
                Surface(
                    color = VtColors.Red50,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, VtColors.Red700.copy(alpha = 0.25f))
                ) {
                    Text(
                        it,
                        color = VtColors.Red700,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.fillMaxWidth().padding(12.dp)
                    )
                }
            }
            info?.let {
                Surface(
                    color = VtColors.Emerald50,
                    shape = RoundedCornerShape(14.dp),
                    border = BorderStroke(1.dp, VtColors.Emerald700.copy(alpha = 0.25f))
                ) {
                    Text(
                        it,
                        color = VtColors.Emerald900,
                        style = MaterialTheme.typography.bodySmall,
                        modifier = Modifier.fillMaxWidth().padding(12.dp)
                    )
                }
            }

            // Primary Instant Offline Demo CTA
            VtCard(
                containerColor = VtColors.Surface,
                borderColor = VtColors.Indigo700.copy(alpha = 0.28f)
            ) {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("INSTANT PREVIEW", style = MaterialTheme.typography.labelLarge, color = VtColors.Indigo700)
                    StatusPill("NO SERVER", VtColors.Indigo700, VtColors.Indigo50)
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    "Preview every workflow on your phone with 14 vendors, 16 items, orders, purchases & 6 staff.",
                    style = MaterialTheme.typography.bodySmall,
                    color = VtColors.Slate700
                )
                Spacer(Modifier.height(14.dp))
                Button(
                    onClick = { vm.enterDemoMode() },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(50.dp)
                ) {
                    Icon(Icons.Default.PlayArrow, contentDescription = null, modifier = Modifier.size(20.dp))
                    Spacer(Modifier.width(8.dp))
                    Text("ENTER DEMO MODE", fontWeight = FontWeight.Bold)
                }
            }

            // Expandable Cloud Server Sign-In card
            VtCard {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showServerLogin = !showServerLogin },
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column {
                        Text("Connect to Live Server", style = MaterialTheme.typography.titleMedium)
                        Text("Sign in with your team account", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                    Icon(
                        if (showServerLogin) Icons.Default.ExpandLess else Icons.Default.ExpandMore,
                        contentDescription = null,
                        tint = VtColors.Slate500
                    )
                }

                AnimatedVisibility(visible = showServerLogin) {
                    Column {
                        Spacer(Modifier.height(14.dp))
                        OutlinedTextField(
                            value = url,
                            onValueChange = { url = it },
                            label = { Text("Server URL") },
                            shape = RoundedCornerShape(14.dp),
                            colors = vtTextFieldColors(),
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true
                        )
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.End) {
                            TextButton(onClick = { vm.testServerConnection(url) }) {
                                Text("Test Connection")
                            }
                        }
                        OutlinedTextField(
                            value = email,
                            onValueChange = { email = it },
                            label = { Text("Email") },
                            shape = RoundedCornerShape(14.dp),
                            colors = vtTextFieldColors(),
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true
                        )
                        Spacer(Modifier.height(10.dp))
                        OutlinedTextField(
                            value = password,
                            onValueChange = { password = it },
                            label = { Text("Password") },
                            shape = RoundedCornerShape(14.dp),
                            colors = vtTextFieldColors(),
                            visualTransformation = PasswordVisualTransformation(),
                            modifier = Modifier.fillMaxWidth(),
                            singleLine = true
                        )
                        Spacer(Modifier.height(14.dp))
                        FilledTonalButton(
                            onClick = { vm.login(url, email, password) },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth().height(48.dp)
                        ) {
                            Text("Sign In to Server", fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun OverviewScreen(
    vm: VendorTrackViewModel,
    user: UserDto,
    onQuickPurchase: (PurchaseDraftUi) -> Unit,
    onQuickOrder: (OrderDraftUi) -> Unit,
    onOpenOrder: (String) -> Unit,
    onOpenProduct: (String) -> Unit
) {
    val query by vm.overviewQuery.collectAsState()
    val results by vm.overviewResults.collectAsState()
    val orders by vm.orders.collectAsState()
    val purchases by vm.purchases.collectAsState()
    val today = java.time.LocalDate.now().toString()
    val openOrders = orders.filter { it.status == "ORDERED" || it.status == "PARTIALLY_RECEIVED" }
    val overdueCount = openOrders.count { !it.expectedDate.isNullOrBlank() && it.expectedDate.take(10) < today }
    val untaggedSlips = purchases.count { it.entryMode == "IMAGE_NOTE" && it.productId == null }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        // Strict Puneet rule: Overview Search shows ONLY product name & latest price
        item {
            Surface(
                shape = RoundedCornerShape(22.dp),
                shadowElevation = 4.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .background(
                            Brush.linearGradient(listOf(VtColors.HeroStart, VtColors.HeroEnd))
                        )
                        .padding(18.dp)
                ) {
                    Text(
                        "Quick Price Check",
                        style = MaterialTheme.typography.titleLarge,
                        color = Color.White
                    )
                    Text(
                        "Type any item to see its latest recorded rate",
                        style = MaterialTheme.typography.bodySmall,
                        color = Color.White.copy(alpha = 0.78f)
                    )
                    Spacer(Modifier.height(12.dp))
                    OutlinedTextField(
                        value = query,
                        onValueChange = { vm.overviewQuery.value = it },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = VtColors.Indigo700) },
                        trailingIcon = if (query.isNotEmpty()) {
                            {
                                IconButton(onClick = { vm.overviewQuery.value = "" }) {
                                    Icon(Icons.Default.Close, contentDescription = "Clear", tint = VtColors.Slate500, modifier = Modifier.size(18.dp))
                                }
                            }
                        } else null,
                        placeholder = { Text("Search Badam, Cement, or # for all...") },
                        shape = RoundedCornerShape(50),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = Color.White,
                            unfocusedContainerColor = Color.White,
                            focusedBorderColor = Color.Transparent,
                            unfocusedBorderColor = Color.Transparent
                        ),
                        modifier = Modifier.fillMaxWidth(),
                        singleLine = true
                    )
                }
            }
        }

        if (query.isNotBlank() && results.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "No matching item for \"$query\"",
                    subtitle = "Try another item name or add it in Catalog."
                )
            }
        }

        items(results, key = { it.id }) { row ->
            VtCard(onClick = { onOpenProduct(row.id) }) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        row.name,
                        style = MaterialTheme.typography.titleMedium,
                        color = VtColors.Slate900,
                        modifier = Modifier.weight(1f)
                    )
                    Spacer(Modifier.width(8.dp))
                    Surface(
                        color = if (row.latestPrice != null) VtColors.Emerald50 else VtColors.SurfaceAlt,
                        shape = CircleShape
                    ) {
                        Text(
                            text = row.latestPrice?.let { "₹%.2f / %s".format(it, row.unit) } ?: "No rate",
                            fontWeight = FontWeight.ExtraBold,
                            color = if (row.latestPrice != null) VtColors.Emerald700 else VtColors.Slate500,
                            style = MaterialTheme.typography.labelLarge,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                        )
                    }
                }
            }
        }

        // 2x2 Quick Entry Grid
        if (overdueCount > 0 || untaggedSlips > 0) {
            item {
                LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (overdueCount > 0) {
                        item {
                            StatusPill("$overdueCount Overdue Order${if (overdueCount > 1) "s" else ""}", VtColors.Red700, VtColors.Red50)
                        }
                    }
                    if (untaggedSlips > 0) {
                        item {
                            StatusPill("$untaggedSlips Pending Photo Slip${if (untaggedSlips > 1) "s" else ""}", VtColors.Amber700, VtColors.Amber50)
                        }
                    }
                }
            }
        }

        item {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text("QUICK ACTIONS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    if (user.isAdmin || user.canCreatePurchase) {
                        QuickActionTile(
                            title = "Item Purchase",
                            subtitle = "Bill #, vendor & rate",
                            icon = Icons.Default.ShoppingBag,
                            accent = VtColors.Indigo700,
                            accentBg = VtColors.Indigo50,
                            modifier = Modifier.weight(1f),
                            onClick = { onQuickPurchase(PurchaseDraftUi(entryMode = "ITEM_WISE")) }
                        )
                        QuickActionTile(
                            title = "Snap Slip / Note",
                            subtitle = "1-tap photo entry",
                            icon = Icons.Default.CameraAlt,
                            accent = VtColors.Amber700,
                            accentBg = VtColors.Amber50,
                            modifier = Modifier.weight(1f),
                            onClick = { onQuickPurchase(PurchaseDraftUi(entryMode = "IMAGE_NOTE")) }
                        )
                    }
                }
                if (user.isAdmin || user.canCreateOrder) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        QuickActionTile(
                            title = "New Order",
                            subtitle = "Multi-item order",
                            icon = Icons.Default.Inventory2,
                            accent = VtColors.Blue700,
                            accentBg = VtColors.Blue50,
                            modifier = Modifier.weight(1f),
                            onClick = { onQuickOrder(OrderDraftUi(entryMode = "ITEM_WISE")) }
                        )
                        QuickActionTile(
                            title = "Paper Order",
                            subtitle = "Handwritten slip",
                            icon = Icons.Default.Description,
                            accent = VtColors.Violet700,
                            accentBg = VtColors.Violet50,
                            modifier = Modifier.weight(1f),
                            onClick = { onQuickOrder(OrderDraftUi(entryMode = "IMAGE_NOTE")) }
                        )
                    }
                }
            }
        }

        item {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    "PENDING DELIVERIES",
                    style = MaterialTheme.typography.labelLarge,
                    color = VtColors.Slate500
                )
                StatusPill("${openOrders.size} Open", VtColors.Blue700, VtColors.Blue50)
            }
        }

        if (openOrders.isEmpty()) {
            item {
                EmptyStateCard(
                    title = "All Orders Received",
                    subtitle = "Tap New Order or Paper Order above whenever you place an order."
                )
            }
        } else {
            items(openOrders, key = { it.id }) { order ->
                VtCard(onClick = { onOpenOrder(order.id) }) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            modifier = Modifier.weight(1f)
                        ) {
                            MonogramBadge(order.vendorName ?: "Vendor")
                            Spacer(Modifier.width(12.dp))
                            Column {
                                Text(order.vendorName ?: "Vendor", style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(
                                    "${order.orderNumber} · ${order.orderDate.take(10)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = VtColors.Slate500,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                        OrderStatusPill(order.status)
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(order.itemsSummary, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate700, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }
    }
}

@Composable
private fun QuickActionTile(
    title: String,
    subtitle: String,
    icon: ImageVector,
    accent: Color,
    accentBg: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    VtCard(modifier = modifier, onClick = onClick) {
        Box(
            modifier = Modifier
                .size(40.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(accentBg),
            contentAlignment = Alignment.Center
        ) {
            Icon(icon, contentDescription = null, tint = accent, modifier = Modifier.size(22.dp))
        }
        Spacer(Modifier.height(10.dp))
        Text(title, style = MaterialTheme.typography.titleMedium, color = VtColors.Slate900, maxLines = 1, overflow = TextOverflow.Ellipsis)
        Text(subtitle, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
fun PurchasesScreen(
    vm: VendorTrackViewModel,
    user: UserDto,
    initialDraft: PurchaseDraftUi?,
    onClearDraft: () -> Unit,
    onOpenPurchase: (String) -> Unit
) {
    val purchases by vm.purchases.collectAsState()
    val vendors by vm.vendors.collectAsState()
    val products by vm.products.collectAsState()
    var search by remember { mutableStateOf("") }
    var selectedVendorFilter by remember { mutableStateOf<VendorEntity?>(null) }
    var typeFilter by remember { mutableStateOf<String?>(null) } // null | PURCHASE | ENQUIRY | SLIPS
    var showAdd by remember { mutableStateOf(initialDraft != null) }

    val filtered = purchases.filter { p ->
        val matchesVendor = selectedVendorFilter == null || p.vendorId == selectedVendorFilter?.id
        val matchesType = when (typeFilter) {
            "PURCHASE" -> p.recordType != "ENQUIRY"
            "ENQUIRY" -> p.recordType == "ENQUIRY"
            "SLIPS" -> p.entryMode == "IMAGE_NOTE" && p.productId == null
            else -> true
        }
        val cleanQ = search.trim().removePrefix("#").trim()
        val matchesQuery = cleanQ.isBlank() || listOfNotNull(
            p.vendorName, p.productName, p.billNumber, p.notes
        ).any { it.contains(cleanQ, ignoreCase = true) }
        matchesVendor && matchesType && matchesQuery
    }

    Scaffold(
        containerColor = VtColors.Canvas,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        floatingActionButton = {
            if (user.isAdmin || user.canCreatePurchase) {
                ExtendedFloatingActionButton(
                    onClick = { showAdd = true },
                    containerColor = VtColors.Indigo700,
                    contentColor = Color.White,
                    shape = RoundedCornerShape(16.dp),
                    icon = { Icon(Icons.Default.Add, contentDescription = null) },
                    text = { Text("Add Purchase", fontWeight = FontWeight.Bold) }
                )
            }
        }
    ) { fabPad ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(fabPad)
                .padding(horizontal = 16.dp)
        ) {
            Spacer(Modifier.height(12.dp))
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("Purchases", style = MaterialTheme.typography.titleLarge)
                    Text("${filtered.size} recorded entries", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                }
                if (user.isAdmin || user.canExport) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilledTonalButton(
                            onClick = { vm.exportReport("PURCHASES", false) },
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.TableChart, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Excel")
                        }
                        FilledTonalButton(
                            onClick = { vm.exportReport("PURCHASES", true) },
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.PictureAsPdf, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("PDF")
                        }
                    }
                }
            }
            Spacer(Modifier.height(10.dp))
            VtSearchBar(
                query = search,
                onQueryChange = { search = it },
                placeholder = "Search item, vendor, #bill, note..."
            )
            Spacer(Modifier.height(8.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(
                    null to "All",
                    "PURCHASE" to "Purchases",
                    "ENQUIRY" to "Rate Enquiries",
                    "SLIPS" to "Photo Slips"
                ).forEach { (tf, label) ->
                    item {
                        FilterChip(
                            selected = typeFilter == tf,
                            onClick = { typeFilter = tf },
                            shape = CircleShape,
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = VtColors.Indigo50,
                                selectedLabelColor = VtColors.Indigo700
                            ),
                            label = { Text(label) }
                        )
                    }
                }
            }
            Spacer(Modifier.height(6.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                item {
                    FilterChip(
                        selected = selectedVendorFilter == null,
                        onClick = { selectedVendorFilter = null },
                        shape = CircleShape,
                        label = { Text("All Vendors") }
                    )
                }
                items(vendors, key = { it.id }) { v ->
                    FilterChip(
                        selected = selectedVendorFilter?.id == v.id,
                        onClick = { selectedVendorFilter = if (selectedVendorFilter?.id == v.id) null else v },
                        shape = CircleShape,
                        colors = FilterChipDefaults.filterChipColors(
                            selectedContainerColor = VtColors.Emerald50,
                            selectedLabelColor = VtColors.Emerald700
                        ),
                        label = { Text(v.name) }
                    )
                }
            }
            Spacer(Modifier.height(8.dp))

            if (filtered.isEmpty()) {
                EmptyStateCard(
                    title = "No Purchases Found",
                    subtitle = "Tap + Add Purchase to log an item rate or snap a bill photo."
                )
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 84.dp)
                ) {
                    items(filtered, key = { it.id }) { p ->
                        PurchaseListCard(p = p, onClick = { onOpenPurchase(p.id) })
                    }
                }
            }
        }
    }

    if (showAdd) {
        NewPurchaseBottomSheet(
            vm = vm,
            user = user,
            vendors = vendors,
            products = products,
            draft = initialDraft,
            onDismiss = {
                showAdd = false
                onClearDraft()
            },
            onSave = { mode, recType, billNo, gst, discount, vendor, product, qty, unit, price, notes, uri ->
                vm.recordPurchase(mode, vendor, product, qty, unit, price, notes, uri, recType, billNo, gst, discount)
                showAdd = false
                onClearDraft()
            }
        )
    }
}

@Composable
private fun PurchaseListCard(p: PurchaseEntity, onClick: () -> Unit) {
    VtCard(onClick = onClick) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier.weight(1f)
            ) {
                if (p.entryMode == "IMAGE_NOTE") {
                    Box(
                        modifier = Modifier
                            .size(44.dp)
                            .clip(RoundedCornerShape(14.dp))
                            .background(VtColors.Amber50),
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Default.CameraAlt, contentDescription = null, tint = VtColors.Amber700)
                    }
                } else {
                    MonogramBadge(p.productName ?: p.vendorName ?: "Purchase")
                }
                Spacer(Modifier.width(12.dp))
                Column {
                    Text(
                        p.productName ?: "Photo / Slip Entry",
                        style = MaterialTheme.typography.titleMedium,
                        color = VtColors.Slate900,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        "${p.vendorName ?: "No Vendor"} · ${p.purchaseDate.take(10)}",
                        style = MaterialTheme.typography.bodySmall,
                        color = VtColors.Slate500,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Column(horizontalAlignment = Alignment.End) {
                    p.unitPrice?.let {
                        Text(
                            "₹%.2f".format(it),
                            fontWeight = FontWeight.ExtraBold,
                            color = VtColors.Emerald700
                        )
                    }
                    p.quantity?.let { q ->
                        Text(
                            "$q ${p.unit ?: ""}",
                            style = MaterialTheme.typography.labelSmall,
                            color = VtColors.Slate500
                        )
                    }
                }
                Spacer(Modifier.width(4.dp))
                Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
            }
        }
        p.notes?.let {
            Spacer(Modifier.height(6.dp))
            Text(it, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate700, maxLines = 2, overflow = TextOverflow.Ellipsis)
        }
        Spacer(Modifier.height(8.dp))
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            item {
                StatusPill(
                    if (p.recordType == "ENQUIRY") "Enquiry" else "Purchase",
                    if (p.recordType == "ENQUIRY") VtColors.Indigo700 else VtColors.Emerald700,
                    if (p.recordType == "ENQUIRY") VtColors.Indigo50 else VtColors.Emerald50
                )
            }
            p.billNumber?.let { bill ->
                item { StatusPill("#$bill", VtColors.Slate700, VtColors.SurfaceAlt, VtColors.Border) }
            }
            p.gstPercent?.let { g ->
                item { StatusPill("GST ${g.toInt()}%", VtColors.Indigo700, VtColors.Indigo50) }
            }
            p.discountNote?.let { dn ->
                item { StatusPill(dn, VtColors.Amber700, VtColors.Amber50) }
            }
            if (p.attachmentCount > 0) {
                item { StatusPill("${p.attachmentCount} Photo", VtColors.Slate700, VtColors.SurfaceAlt, VtColors.Border) }
            }
            if (p.pendingSync) {
                item { StatusPill("Queued", VtColors.Amber700, VtColors.Amber50) }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NewPurchaseBottomSheet(
    vm: VendorTrackViewModel,
    user: UserDto,
    vendors: List<VendorEntity>,
    products: List<ProductEntity>,
    draft: PurchaseDraftUi?,
    onDismiss: () -> Unit,
    onSave: (String, String, String?, Double?, String?, VendorEntity?, ProductEntity?, Double?, String?, Double?, String?, Uri?) -> Unit
) {
    val scope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var mode by remember { mutableStateOf(draft?.entryMode ?: "ITEM_WISE") }
    var recordType by remember { mutableStateOf("PURCHASE") }
    var billNumber by remember { mutableStateOf("") }
    var gstPercent by remember { mutableStateOf("") }
    var discountNote by remember { mutableStateOf("") }
    var selectedVendor by remember { mutableStateOf(vendors.find { it.id == draft?.vendorId }) }
    var selectedProduct by remember { mutableStateOf(products.find { it.id == draft?.productId }) }
    var qty by remember { mutableStateOf(draft?.quantity ?: "") }
    var unit by remember { mutableStateOf(draft?.unit ?: "pcs") }
    var price by remember { mutableStateOf(draft?.unitPrice ?: "") }
    var notes by remember { mutableStateOf(draft?.notes ?: "") }
    var photoUri by remember { mutableStateOf<Uri?>(null) }
    var rateCheck by remember { mutableStateOf<com.telestack.vendortrack.data.remote.RateCheckDto?>(null) }

    LaunchedEffect(selectedProduct?.id, price) {
        val pid = selectedProduct?.id
        val pr = price.toDoubleOrNull()
        rateCheck = if (pid != null && pr != null && pr > 0) {
            kotlinx.coroutines.delay(250)
            vm.checkRate(pid, pr)
        } else null
    }

    var showQuickVendor by remember { mutableStateOf(false) }
    var quickVendorName by remember { mutableStateOf("") }
    var showQuickProduct by remember { mutableStateOf(false) }
    var quickProductName by remember { mutableStateOf("") }
    var quickProductUnit by remember { mutableStateOf("kg") }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = VtColors.Surface,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp)
                .padding(bottom = 28.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Text("Record Purchase", style = MaterialTheme.typography.titleLarge)

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = mode == "ITEM_WISE",
                    onClick = { mode = "ITEM_WISE" },
                    shape = CircleShape,
                    label = { Text("Item-Wise") }
                )
                FilterChip(
                    selected = mode == "IMAGE_NOTE",
                    onClick = { mode = "IMAGE_NOTE" },
                    shape = CircleShape,
                    label = { Text("Photo / Note Only") }
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = recordType == "PURCHASE",
                    onClick = { recordType = "PURCHASE" },
                    shape = CircleShape,
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = VtColors.Emerald50,
                        selectedLabelColor = VtColors.Emerald700
                    ),
                    label = { Text("Actual Purchase") }
                )
                FilterChip(
                    selected = recordType == "ENQUIRY",
                    onClick = { recordType = "ENQUIRY" },
                    shape = CircleShape,
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = VtColors.Indigo50,
                        selectedLabelColor = VtColors.Indigo700
                    ),
                    label = { Text("Rate Enquiry") }
                )
            }

            if (showQuickVendor) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = quickVendorName,
                        onValueChange = { quickVendorName = it },
                        label = { Text("New Vendor Name") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        modifier = Modifier.weight(1f),
                        singleLine = true
                    )
                    Button(
                        shape = RoundedCornerShape(14.dp),
                        onClick = {
                            scope.launch {
                                val created = vm.addVendorImmediate(quickVendorName)
                                if (created != null) {
                                    selectedVendor = created
                                    quickVendorName = ""
                                    showQuickVendor = false
                                }
                            }
                        }
                    ) { Text("Add") }
                }
            } else {
                SimpleDropdown(
                    label = "Vendor (A-Z)",
                    items = vendors,
                    selectedLabel = selectedVendor?.name ?: "",
                    itemLabel = { it.name },
                    onSelect = { selectedVendor = it }
                )
                if (user.isAdmin || user.canManageCatalog) {
                    TextButton(onClick = { showQuickVendor = true }) { Text("+ Quick Add Vendor") }
                }
            }

            if (mode == "ITEM_WISE") {
                if (showQuickProduct) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = quickProductName,
                            onValueChange = { quickProductName = it },
                            label = { Text("Item") },
                            shape = RoundedCornerShape(14.dp),
                            colors = vtTextFieldColors(),
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        OutlinedTextField(
                            value = quickProductUnit,
                            onValueChange = { quickProductUnit = it },
                            label = { Text("Unit") },
                            shape = RoundedCornerShape(14.dp),
                            colors = vtTextFieldColors(),
                            modifier = Modifier.width(74.dp),
                            singleLine = true
                        )
                        Button(
                            shape = RoundedCornerShape(14.dp),
                            onClick = {
                                scope.launch {
                                    val created = vm.addProductImmediate(quickProductName, quickProductUnit)
                                    if (created != null) {
                                        selectedProduct = created
                                        unit = created.unit
                                        quickProductName = ""
                                        showQuickProduct = false
                                    }
                                }
                            }
                        ) { Text("Add") }
                    }
                } else {
                    SimpleDropdown(
                        label = "Product *",
                        items = products,
                        selectedLabel = selectedProduct?.name ?: "",
                        itemLabel = { it.name },
                        onSelect = { prod ->
                            selectedProduct = prod
                            unit = prod.latestUnit ?: prod.unit
                            if (price.isBlank() && prod.latestPrice != null) {
                                price = prod.latestPrice.toString()
                            }
                            if (selectedVendor == null && prod.latestVendorId != null) {
                                selectedVendor = vendors.find { it.id == prod.latestVendorId }
                            }
                        }
                    )
                    selectedProduct?.latestPrice?.let { lp ->
                        val typed = price.toDoubleOrNull()
                        val diff = if (typed != null && typed > 0) typed - lp else null
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            StatusPill(
                                "Last: ₹%.2f / %s".format(lp, selectedProduct?.latestUnit ?: selectedProduct?.unit ?: "pcs"),
                                VtColors.Emerald700,
                                VtColors.Emerald50
                            )
                            if (diff != null && diff != 0.0) {
                                StatusPill(
                                    if (diff > 0) "↑ +₹%.2f".format(diff) else "↓ -₹%.2f Best".format(-diff),
                                    if (diff > 0) VtColors.Amber700 else VtColors.Emerald700,
                                    if (diff > 0) VtColors.Amber50 else VtColors.Emerald50
                                )
                            }
                        }
                    }
                    if (user.isAdmin || user.canManageCatalog) {
                        TextButton(onClick = { showQuickProduct = true }) { Text("+ Quick Add Item") }
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = qty,
                        onValueChange = { qty = it },
                        label = { Text("Qty") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        modifier = Modifier.weight(1f),
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = unit,
                        onValueChange = { unit = it },
                        label = { Text("Unit") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        modifier = Modifier.weight(1f),
                        singleLine = true
                    )
                    OutlinedTextField(
                        value = price,
                        onValueChange = { price = it },
                        label = { Text("Price ₹") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        modifier = Modifier.weight(1f),
                        singleLine = true
                    )
                }
            }

            OutlinedTextField(
                value = billNumber,
                onValueChange = { billNumber = it },
                label = { Text("Bill / Chalan # (Optional)") },
                shape = RoundedCornerShape(14.dp),
                colors = vtTextFieldColors(),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )

            rateCheck?.alertMessage?.let { alert ->
                Surface(
                    color = if (rateCheck?.isHike == true) VtColors.Amber50 else VtColors.Emerald50,
                    shape = RoundedCornerShape(12.dp),
                    border = BorderStroke(1.dp, (if (rateCheck?.isHike == true) VtColors.Amber700 else VtColors.Emerald700).copy(alpha = 0.3f))
                ) {
                    Text(
                        text = alert,
                        color = if (rateCheck?.isHike == true) VtColors.Amber700 else VtColors.Emerald700,
                        style = MaterialTheme.typography.bodySmall,
                        fontWeight = FontWeight.SemiBold,
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp)
                    )
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(
                    value = gstPercent,
                    onValueChange = { gstPercent = it },
                    label = { Text("GST %") },
                    shape = RoundedCornerShape(14.dp),
                    colors = vtTextFieldColors(),
                    modifier = Modifier.weight(1f),
                    singleLine = true
                )
                OutlinedTextField(
                    value = discountNote,
                    onValueChange = { discountNote = it },
                    label = { Text("Discount / CD") },
                    shape = RoundedCornerShape(14.dp),
                    colors = vtTextFieldColors(),
                    modifier = Modifier.weight(1.4f),
                    singleLine = true
                )
            }

            OutlinedTextField(
                value = notes,
                onValueChange = { notes = it },
                label = { Text("Note / Slip Description") },
                shape = RoundedCornerShape(14.dp),
                colors = vtTextFieldColors(),
                modifier = Modifier.fillMaxWidth()
            )

            CameraOrGalleryPicker(
                vm = vm,
                selectedUri = photoUri,
                onUriSelected = { photoUri = it }
            )

            Spacer(Modifier.height(4.dp))
            Button(
                enabled = mode == "IMAGE_NOTE" || selectedProduct != null,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(50.dp),
                onClick = {
                    onSave(
                        mode,
                        recordType,
                        billNumber.takeIf { it.isNotBlank() },
                        gstPercent.toDoubleOrNull(),
                        discountNote.takeIf { it.isNotBlank() },
                        selectedVendor,
                        selectedProduct,
                        qty.toDoubleOrNull(),
                        unit,
                        price.toDoubleOrNull(),
                        notes,
                        photoUri
                    )
                }
            ) { Text("Save Entry", fontWeight = FontWeight.Bold) }
        }
    }
}

@Composable
fun PurchaseDetailScreen(
    purchaseId: String,
    vm: VendorTrackViewModel,
    user: UserDto,
    onBack: () -> Unit,
    onOpenVendor: (String) -> Unit,
    onOpenProduct: (String) -> Unit,
    onRepeatPurchase: (PurchaseDraftUi) -> Unit
) {
    val purchases by vm.purchases.collectAsState()
    val vendors by vm.vendors.collectAsState()
    val products by vm.products.collectAsState()
    val attachments by vm.observePurchaseAttachments(purchaseId).collectAsState(initial = emptyList())

    val purchase = purchases.find { it.id == purchaseId }
    if (purchase == null) {
        Column(Modifier.fillMaxSize().padding(16.dp)) {
            OutlinedButton(onClick = onBack, shape = RoundedCornerShape(14.dp)) { Text("Back") }
            Spacer(Modifier.height(12.dp))
            Text("Purchase not found.")
        }
        return
    }

    val canEdit = user.isAdmin || user.canEditPurchase
    val canDelete = user.isAdmin || user.canDeletePurchase

    var selectedVendor by remember(purchase.id) { mutableStateOf(vendors.find { it.id == purchase.vendorId }) }
    var selectedProduct by remember(purchase.id) { mutableStateOf(products.find { it.id == purchase.productId }) }
    var qty by remember(purchase.id) { mutableStateOf(purchase.quantity?.toString() ?: "") }
    var unit by remember(purchase.id) { mutableStateOf(purchase.unit ?: "") }
    var price by remember(purchase.id) { mutableStateOf(purchase.unitPrice?.toString() ?: "") }
    var notes by remember(purchase.id) { mutableStateOf(purchase.notes ?: "") }
    var newPhotoUri by remember { mutableStateOf<Uri?>(null) }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            VtCard {
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                        }
                        Column {
                            Text(
                                purchase.productName ?: "Photo / Note Purchase",
                                style = MaterialTheme.typography.titleMedium
                            )
                            Text(
                                "${purchase.purchaseDate.take(10)} · ${purchase.createdByName ?: "Staff"}",
                                style = MaterialTheme.typography.bodySmall,
                                color = VtColors.Slate500
                            )
                        }
                    }
                    StatusPill(
                        if (purchase.entryMode == "IMAGE_NOTE") "Photo/Note" else "Item-Wise",
                        VtColors.Emerald700,
                        VtColors.Emerald50
                    )
                }

                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (user.isAdmin || user.canCreatePurchase) {
                        Button(
                            onClick = {
                                onRepeatPurchase(
                                    PurchaseDraftUi(
                                        entryMode = purchase.entryMode,
                                        vendorId = purchase.vendorId,
                                        productId = purchase.productId,
                                        quantity = purchase.quantity?.toString() ?: "",
                                        unit = purchase.unit ?: "pcs",
                                        unitPrice = purchase.unitPrice?.toString() ?: "",
                                        notes = purchase.notes ?: ""
                                    )
                                )
                            },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Repeat")
                        }
                    }
                    if (canDelete) {
                        OutlinedButton(
                            onClick = { vm.deletePurchase(purchase.id, onBack) },
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = VtColors.Red700)
                        ) {
                            Icon(Icons.Default.Delete, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Delete")
                        }
                    }
                }
            }
        }

        item {
            VtCard {
                Text("RATE SUMMARY", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(8.dp))
                purchase.vendorId?.let { vId ->
                    TextButton(onClick = { onOpenVendor(vId) }) {
                        Text("Vendor: ${purchase.vendorName ?: "View Vendor"} →")
                    }
                }
                purchase.productId?.let { pId ->
                    TextButton(onClick = { onOpenProduct(pId) }) {
                        Text("Product: ${purchase.productName ?: "View Item"} →")
                    }
                }
                HorizontalDivider(color = VtColors.Border)
                Spacer(Modifier.height(10.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Surface(
                        color = VtColors.Emerald50,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(Modifier.padding(12.dp)) {
                            Text("Unit Price", style = MaterialTheme.typography.labelSmall, color = VtColors.Emerald700)
                            Text(
                                purchase.unitPrice?.let { "₹%.2f / %s".format(it, purchase.unit ?: "") } ?: "-",
                                style = MaterialTheme.typography.titleMedium,
                                color = VtColors.Emerald900
                            )
                        }
                    }
                    Surface(
                        color = VtColors.SurfaceAlt,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Column(Modifier.padding(12.dp)) {
                            Text("Total Value", style = MaterialTheme.typography.labelSmall, color = VtColors.Slate500)
                            Text(
                                purchase.totalPrice?.let { "₹%.2f".format(it) } ?: "-",
                                style = MaterialTheme.typography.titleMedium,
                                color = VtColors.Slate900
                            )
                        }
                    }
                }
                if (purchase.gstPercent != null || !purchase.discountNote.isNullOrBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        purchase.gstPercent?.let { g ->
                            StatusPill("GST ${g}%", VtColors.Indigo700, VtColors.Indigo50)
                        }
                        purchase.discountNote?.let { dn ->
                            StatusPill(dn, VtColors.Amber700, VtColors.Amber50)
                        }
                    }
                }
            }
        }

        item {
            VtCard {
                Text("BILL / SLIP PHOTOS (${attachments.size})", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(10.dp))
                attachments.forEach { att ->
                    Column(Modifier.fillMaxWidth().padding(bottom = 10.dp)) {
                        AuthNetworkImage(
                            model = vm.attachmentModel(att),
                            vm = vm,
                            contentDescription = att.originalName,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(210.dp)
                        )
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(att.originalName, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                            if (canEdit) {
                                TextButton(onClick = { vm.deleteAttachment(att.id) }) {
                                    Text("Remove", color = VtColors.Red700)
                                }
                            }
                        }
                    }
                }
                if (user.isAdmin || user.canCreatePurchase || canEdit) {
                    CameraOrGalleryPicker(
                        vm = vm,
                        selectedUri = newPhotoUri,
                        onUriSelected = { uri ->
                            newPhotoUri = uri
                            if (uri != null) {
                                vm.uploadPhotoForPurchase(purchase.id, uri)
                                newPhotoUri = null
                            }
                        }
                    )
                }
            }
        }

        if (canEdit) {
            item {
                VtCard {
                    Text("EDIT PURCHASE", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                    Spacer(Modifier.height(10.dp))
                    SimpleDropdown(
                        label = "Vendor (A-Z)",
                        items = vendors,
                        selectedLabel = selectedVendor?.name ?: "",
                        itemLabel = { it.name },
                        onSelect = { selectedVendor = it }
                    )
                    if (purchase.entryMode == "ITEM_WISE") {
                        Spacer(Modifier.height(8.dp))
                        SimpleDropdown(
                            label = "Product",
                            items = products,
                            selectedLabel = selectedProduct?.name ?: "",
                            itemLabel = { it.name },
                            onSelect = { selectedProduct = it }
                        )
                        Spacer(Modifier.height(8.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(qty, { qty = it }, label = { Text("Qty") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f))
                            OutlinedTextField(unit, { unit = it }, label = { Text("Unit") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f))
                            OutlinedTextField(price, { price = it }, label = { Text("Price ₹") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f))
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        label = { Text("Notes") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = {
                            vm.updatePurchase(
                                purchaseId = purchase.id,
                                vendorId = selectedVendor?.id,
                                productId = selectedProduct?.id,
                                quantity = qty.toDoubleOrNull(),
                                unit = unit,
                                unitPrice = price.toDoubleOrNull(),
                                notes = notes
                            )
                        },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) { Text("Save Changes", fontWeight = FontWeight.Bold) }
                }
            }
        }
    }
}
