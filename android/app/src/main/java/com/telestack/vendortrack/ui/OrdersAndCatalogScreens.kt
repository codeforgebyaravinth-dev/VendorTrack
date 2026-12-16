package com.telestack.vendortrack.ui

import android.net.Uri
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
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
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.PictureAsPdf
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.TableChart
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.telestack.vendortrack.data.local.ProductEntity
import com.telestack.vendortrack.data.local.VendorEntity
import com.telestack.vendortrack.data.remote.ReceiveOrderItemRequest
import com.telestack.vendortrack.data.remote.UserDto
import com.telestack.vendortrack.data.remote.VendorPriceComparisonDto
import com.telestack.vendortrack.ui.theme.VtColors
import kotlinx.coroutines.launch

data class OrderDraftUi(
    val entryMode: String = "ITEM_WISE",
    val vendorId: String? = null,
    val productId: String? = null,
    val orderedQty: String = "10",
    val unit: String = "pcs",
    val expectedPrice: String = "",
    val notes: String = ""
)

@Composable
fun OrdersScreen(
    vm: VendorTrackViewModel,
    user: UserDto,
    initialDraft: OrderDraftUi?,
    onClearDraft: () -> Unit,
    onOpenOrder: (String) -> Unit
) {
    val orders by vm.orders.collectAsState()
    val vendors by vm.vendors.collectAsState()
    val products by vm.products.collectAsState()
    var search by remember { mutableStateOf("") }
    var statusFilter by remember { mutableStateOf<String?>(null) }
    var showCreate by remember { mutableStateOf(initialDraft != null) }

    val filtered = orders.filter { o ->
        val q = search.trim().removePrefix("#").trim()
        val today = java.time.LocalDate.now().toString()
        val isOverdue = !o.expectedDate.isNullOrBlank() && o.status != "RECEIVED" && o.status != "CANCELLED" && o.expectedDate.take(10) < today
        val matchesStatus = when (statusFilter) {
            null -> true
            "OVERDUE" -> isOverdue
            else -> o.status == statusFilter
        }
        val matchesQuery = q.isBlank() || listOfNotNull(o.orderNumber, o.vendorName, o.itemsSummary, o.notes)
            .any { it.contains(q, ignoreCase = true) }
        matchesStatus && matchesQuery
    }

    Scaffold(
        containerColor = VtColors.Canvas,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        floatingActionButton = {
            if (user.isAdmin || user.canCreateOrder) {
                ExtendedFloatingActionButton(
                    onClick = { showCreate = true },
                    containerColor = VtColors.Indigo700,
                    contentColor = Color.White,
                    shape = RoundedCornerShape(16.dp),
                    icon = { Icon(Icons.Default.Add, contentDescription = null) },
                    text = { Text("New Order", fontWeight = FontWeight.Bold) }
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
                    Text("Orders", style = MaterialTheme.typography.titleLarge)
                    Text("${filtered.size} vendor orders", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                }
                if (user.isAdmin || user.canExport) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        FilledTonalButton(
                            onClick = { vm.exportReport("ORDERS", false) },
                            shape = RoundedCornerShape(12.dp),
                            contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Icon(Icons.Default.TableChart, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text("Excel")
                        }
                        FilledTonalButton(
                            onClick = { vm.exportReport("ORDERS", true) },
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
                placeholder = "Search #order, vendor, item..."
            )
            Spacer(Modifier.height(8.dp))
            LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(
                    null to "All",
                    "ORDERED" to "Ordered",
                    "PARTIALLY_RECEIVED" to "Partial",
                    "OVERDUE" to "Overdue",
                    "RECEIVED" to "Received"
                ).forEach { (statusVal, label) ->
                    item {
                        val isOverdueChip = statusVal == "OVERDUE"
                        FilterChip(
                            selected = statusFilter == statusVal,
                            onClick = { statusFilter = statusVal },
                            shape = CircleShape,
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = if (isOverdueChip) VtColors.Red50 else VtColors.Indigo50,
                                selectedLabelColor = if (isOverdueChip) VtColors.Red700 else VtColors.Indigo700
                            ),
                            label = { Text(label) }
                        )
                    }
                }
            }
            Spacer(Modifier.height(8.dp))

            if (filtered.isEmpty()) {
                EmptyStateCard(
                    title = "No Orders Match",
                    subtitle = "Tap + New Order to place an item-wise or handwritten paper order."
                )
            } else {
                val todayStr = remember { java.time.LocalDate.now().toString() }
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 84.dp)
                ) {
                    items(filtered, key = { it.id }) { o ->
                        val isOverdue = !o.expectedDate.isNullOrBlank() && o.status != "RECEIVED" && o.status != "CANCELLED" && o.expectedDate.take(10) < todayStr
                        VtCard(
                            onClick = { onOpenOrder(o.id) },
                            borderColor = if (isOverdue) VtColors.Red700.copy(alpha = 0.35f) else VtColors.Border
                        ) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    MonogramBadge(o.vendorName ?: "Vendor")
                                    Spacer(Modifier.width(12.dp))
                                    Column {
                                        Text(o.vendorName ?: "Vendor", style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        Text("${o.orderNumber} · ${o.orderDate.take(10)}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    OrderStatusPill(o.status)
                                    Spacer(Modifier.width(4.dp))
                                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
                                }
                            }
                            Spacer(Modifier.height(8.dp))
                            Text(o.itemsSummary, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate700, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            if (o.attachmentCount > 0 || o.pendingSync || isOverdue || (!o.expectedDate.isNullOrBlank() && o.status != "RECEIVED" && o.status != "CANCELLED")) {
                                Spacer(Modifier.height(8.dp))
                                LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    if (isOverdue) {
                                        item { StatusPill("Overdue (${o.expectedDate?.take(10)})", VtColors.Red700, VtColors.Red50) }
                                    } else if (!o.expectedDate.isNullOrBlank() && o.status != "RECEIVED" && o.status != "CANCELLED") {
                                        item { StatusPill("Due ${o.expectedDate.take(10)}", VtColors.Indigo700, VtColors.Indigo50) }
                                    }
                                    if (o.attachmentCount > 0) {
                                        item { StatusPill("${o.attachmentCount} Paper Photo", VtColors.Slate700, VtColors.SurfaceAlt, VtColors.Border) }
                                    }
                                    if (o.pendingSync) {
                                        item { StatusPill("Offline Queued", VtColors.Amber700, VtColors.Amber50) }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showCreate) {
        NewOrderBottomSheet(
            vm = vm,
            user = user,
            vendors = vendors,
            products = products,
            draft = initialDraft,
            onDismiss = {
                showCreate = false
                onClearDraft()
            },
            onSave = { mode, vendor, itemsInput, notes, uri ->
                vm.createOrder(mode, vendor, itemsInput, notes, uri)
                showCreate = false
                onClearDraft()
            }
        )
    }
}

private data class OrderRowDraft(
    val product: ProductEntity? = null,
    val qty: String = "10",
    val unit: String = "pcs",
    val price: String = ""
)

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun NewOrderBottomSheet(
    vm: VendorTrackViewModel,
    user: UserDto,
    vendors: List<VendorEntity>,
    products: List<ProductEntity>,
    draft: OrderDraftUi?,
    onDismiss: () -> Unit,
    onSave: (String, VendorEntity, List<Triple<ProductEntity, Double, Pair<String, Double?>>>, String?, Uri?) -> Unit
) {
    val scope = rememberCoroutineScope()
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var mode by remember { mutableStateOf(draft?.entryMode ?: "ITEM_WISE") }
    var selectedVendor by remember { mutableStateOf(vendors.find { it.id == draft?.vendorId }) }
    var rows by remember {
        val initProd = products.find { it.id == draft?.productId }
        mutableStateOf(
            listOf(
                OrderRowDraft(
                    product = initProd,
                    qty = draft?.orderedQty ?: "10",
                    unit = draft?.unit ?: initProd?.unit ?: "pcs",
                    price = draft?.expectedPrice ?: ""
                )
            )
        )
    }
    var notes by remember { mutableStateOf(draft?.notes ?: "") }
    var photoUri by remember { mutableStateOf<Uri?>(null) }

    var showQuickVendor by remember { mutableStateOf(false) }
    var quickVendorName by remember { mutableStateOf("") }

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
            Text("Create Vendor Order", style = MaterialTheme.typography.titleLarge)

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
                    label = { Text("Paper Photo / Note") }
                )
            }

            if (showQuickVendor) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = quickVendorName,
                        onValueChange = { quickVendorName = it },
                        label = { Text("Vendor Name") },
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
                    label = "Vendor * (A-Z)",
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
                Row(
                    Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Order Items (${rows.size})", style = MaterialTheme.typography.labelLarge)
                    TextButton(onClick = { rows = rows + OrderRowDraft() }) {
                        Text("+ Add Item Row")
                    }
                }

                rows.forEachIndexed { idx, row ->
                    Surface(
                        color = VtColors.SurfaceAlt,
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            Modifier.padding(12.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text("Item #${idx + 1}", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate700)
                                if (rows.size > 1) {
                                    IconButton(
                                        onClick = { rows = rows.filterIndexed { i, _ -> i != idx } },
                                        modifier = Modifier.size(28.dp)
                                    ) {
                                        Icon(Icons.Default.Close, contentDescription = "Remove row", modifier = Modifier.size(16.dp))
                                    }
                                }
                            }
                            SimpleDropdown(
                                label = "Product *",
                                items = products,
                                selectedLabel = row.product?.name ?: "",
                                itemLabel = { it.name },
                                onSelect = { prod ->
                                    rows = rows.toMutableList().also { list ->
                                        list[idx] = row.copy(
                                            product = prod,
                                            unit = prod.latestUnit ?: prod.unit,
                                            price = if (row.price.isBlank() && prod.latestPrice != null) {
                                                prod.latestPrice.toString()
                                            } else row.price
                                        )
                                    }
                                }
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                OutlinedTextField(
                                    row.qty,
                                    { q -> rows = rows.toMutableList().also { it[idx] = row.copy(qty = q) } },
                                    label = { Text("Qty") },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = vtTextFieldColors(),
                                    modifier = Modifier.weight(1f),
                                    singleLine = true
                                )
                                OutlinedTextField(
                                    row.unit,
                                    { u -> rows = rows.toMutableList().also { it[idx] = row.copy(unit = u) } },
                                    label = { Text("Unit") },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = vtTextFieldColors(),
                                    modifier = Modifier.weight(1f),
                                    singleLine = true
                                )
                                OutlinedTextField(
                                    row.price,
                                    { p -> rows = rows.toMutableList().also { it[idx] = row.copy(price = p) } },
                                    label = { Text("Est. ₹") },
                                    shape = RoundedCornerShape(14.dp),
                                    colors = vtTextFieldColors(),
                                    modifier = Modifier.weight(1f),
                                    singleLine = true
                                )
                            }
                        }
                    }
                }
            }

            OutlinedTextField(
                value = notes,
                onValueChange = { notes = it },
                label = { Text("Order Note") },
                shape = RoundedCornerShape(14.dp),
                colors = vtTextFieldColors(),
                modifier = Modifier.fillMaxWidth()
            )
            CameraOrGalleryPicker(
                vm = vm,
                selectedUri = photoUri,
                onUriSelected = { photoUri = it }
            )

            val validItems = rows.mapNotNull { r ->
                val p = r.product
                val q = r.qty.toDoubleOrNull()
                if (p != null && q != null && q > 0.0) {
                    Triple(p, q, r.unit to r.price.toDoubleOrNull())
                } else null
            }
            Button(
                enabled = selectedVendor != null && (mode == "IMAGE_NOTE" || validItems.isNotEmpty()),
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(50.dp),
                onClick = {
                    selectedVendor?.let { v ->
                        onSave(mode, v, validItems, notes, photoUri)
                    }
                }
            ) { Text("Create Order", fontWeight = FontWeight.Bold) }
        }
    }
}

@Composable
fun OrderDetailScreen(
    orderId: String,
    vm: VendorTrackViewModel,
    user: UserDto,
    onBack: () -> Unit,
    onOpenVendor: (String) -> Unit,
    onOpenProduct: (String) -> Unit,
    onRepeatOrder: (OrderDraftUi) -> Unit
) {
    val orders by vm.orders.collectAsState()
    val items by vm.observeOrderItems(orderId).collectAsState(initial = emptyList())
    val attachments by vm.observeOrderAttachments(orderId).collectAsState(initial = emptyList())

    val order = orders.find { it.id == orderId }
    if (order == null) {
        Column(Modifier.fillMaxSize().padding(16.dp)) {
            OutlinedButton(onClick = onBack, shape = RoundedCornerShape(14.dp)) { Text("Back") }
            Spacer(Modifier.height(12.dp))
            Text("Order not found.")
        }
        return
    }

    var notes by remember(order.id) { mutableStateOf(order.notes ?: "") }
    var qtyMap by remember(items) {
        mutableStateOf(
            items.associate { it.id to (it.orderedQty - it.receivedQty).coerceAtLeast(0.0).let { r -> if (r > 0) r.toString() else "" } }
        )
    }
    var priceMap by remember(items) {
        mutableStateOf(items.associate { it.id to (it.expectedPrice?.toString() ?: "") })
    }
    var receiveNotes by remember { mutableStateOf("") }
    var markComplete by remember(order.id) { mutableStateOf(order.entryMode == "IMAGE_NOTE") }
    var receiptPhotoUri by remember { mutableStateOf<Uri?>(null) }
    var newOrderPhotoUri by remember { mutableStateOf<Uri?>(null) }

    val canEditOrder = user.isAdmin || user.canCreateOrder
    val canReceive = (user.isAdmin || user.canReceiveOrder) && order.status != "RECEIVED" && order.status != "CANCELLED"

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
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        IconButton(onClick = onBack) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                        }
                        Column {
                            Text(order.orderNumber, style = MaterialTheme.typography.titleMedium)
                            Text(
                                "${order.orderDate.take(10)} · ${order.createdByName ?: "Staff"}",
                                style = MaterialTheme.typography.bodySmall,
                                color = VtColors.Slate500
                            )
                            if (!order.expectedDate.isNullOrBlank()) {
                                val isOverdue = order.status != "RECEIVED" && order.status != "CANCELLED" && order.expectedDate.take(10) < java.time.LocalDate.now().toString()
                                Text(
                                    if (isOverdue) "Overdue · Expected ${order.expectedDate.take(10)}" else "Expected ${order.expectedDate.take(10)}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = if (isOverdue) VtColors.Red700 else VtColors.Indigo700
                                )
                            }
                        }
                    }
                    OrderStatusPill(order.status)
                }

                TextButton(onClick = { onOpenVendor(order.vendorId) }) {
                    Text("Vendor: ${order.vendorName ?: "View Vendor"} →")
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (canEditOrder) {
                        Button(
                            onClick = {
                                val first = items.firstOrNull()
                                onRepeatOrder(
                                    OrderDraftUi(
                                        entryMode = order.entryMode,
                                        vendorId = order.vendorId,
                                        productId = first?.productId,
                                        orderedQty = first?.orderedQty?.toString() ?: "10",
                                        unit = first?.unit ?: "pcs",
                                        expectedPrice = first?.expectedPrice?.toString() ?: "",
                                        notes = order.notes ?: ""
                                    )
                                )
                            },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Repeat Order")
                        }
                    }
                    if (canEditOrder && order.status != "RECEIVED" && order.status != "CANCELLED") {
                        OutlinedButton(onClick = { vm.cancelOrder(order.id) }, shape = RoundedCornerShape(14.dp)) {
                            Text("Cancel")
                        }
                    }
                    if (canEditOrder) {
                        OutlinedButton(
                            onClick = { vm.deleteOrder(order.id, onBack) },
                            shape = RoundedCornerShape(14.dp),
                            colors = ButtonDefaults.outlinedButtonColors(contentColor = VtColors.Red700)
                        ) {
                            Icon(Icons.Default.Delete, contentDescription = null, modifier = Modifier.size(16.dp))
                        }
                    }
                }
            }
        }

        if (items.isNotEmpty()) {
            item {
                VtCard {
                    Text("ORDERED ITEMS (${items.size})", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                    Spacer(Modifier.height(8.dp))
                    items.forEach { item ->
                        val progress = if (item.orderedQty > 0) (item.receivedQty / item.orderedQty).toFloat().coerceIn(0f, 1f) else 0f
                        Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                TextButton(onClick = { onOpenProduct(item.productId) }) {
                                    Text(item.productName, fontWeight = FontWeight.Bold)
                                }
                                Text(
                                    "${item.receivedQty} / ${item.orderedQty} ${item.unit}",
                                    fontWeight = FontWeight.Bold,
                                    color = VtColors.Emerald700
                                )
                            }
                            LinearProgressIndicator(
                                progress = { progress },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(8.dp)
                                    .clip(CircleShape),
                                color = VtColors.Emerald700,
                                trackColor = VtColors.SurfaceAlt
                            )
                        }
                    }
                }
            }
        }

        if (canReceive) {
            item {
                VtCard(borderColor = VtColors.Emerald700.copy(alpha = 0.28f)) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("RECEIVE DELIVERY", style = MaterialTheme.typography.labelLarge, color = VtColors.Emerald700)
                        if (items.isNotEmpty()) {
                            TextButton(
                                onClick = {
                                    qtyMap = items.associate { item ->
                                        val rem = (item.orderedQty - item.receivedQty).coerceAtLeast(0.0)
                                        val txt = if (rem > 0.0) {
                                            if (rem % 1.0 == 0.0) rem.toInt().toString() else rem.toString()
                                        } else ""
                                        item.id to txt
                                    }
                                    markComplete = true
                                },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                            ) {
                                Text("Fill Remaining", color = VtColors.Indigo700, fontWeight = FontWeight.SemiBold)
                            }
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    items.forEach { item ->
                        Row(
                            Modifier.fillMaxWidth().padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedTextField(
                                value = qtyMap[item.id] ?: "",
                                onValueChange = { qtyMap = qtyMap + (item.id to it) },
                                label = { Text("${item.productName} Qty") },
                                shape = RoundedCornerShape(14.dp),
                                colors = vtTextFieldColors(),
                                modifier = Modifier.weight(1f),
                                singleLine = true
                            )
                            OutlinedTextField(
                                value = priceMap[item.id] ?: "",
                                onValueChange = { priceMap = priceMap + (item.id to it) },
                                label = { Text("Unit ₹") },
                                shape = RoundedCornerShape(14.dp),
                                colors = vtTextFieldColors(),
                                modifier = Modifier.width(105.dp),
                                singleLine = true
                            )
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = receiveNotes,
                        onValueChange = { receiveNotes = it },
                        label = { Text("Receiving Note") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Switch(checked = markComplete, onCheckedChange = { markComplete = it })
                        Text("Mark fully RECEIVED", modifier = Modifier.padding(start = 8.dp))
                    }
                    CameraOrGalleryPicker(
                        vm = vm,
                        selectedUri = receiptPhotoUri,
                        onUriSelected = { receiptPhotoUri = it }
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = {
                            val reqItems = items.mapNotNull { item ->
                                val q = qtyMap[item.id]?.toDoubleOrNull()
                                if (q != null && q > 0.0) {
                                    ReceiveOrderItemRequest(item.id, q, priceMap[item.id]?.toDoubleOrNull())
                                } else null
                            }
                            vm.receiveOrder(order.id, reqItems, receiveNotes, markComplete, receiptPhotoUri)
                            receiveNotes = ""
                            receiptPhotoUri = null
                        },
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.buttonColors(containerColor = VtColors.Emerald700),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) { Text("Confirm Receipt", fontWeight = FontWeight.Bold) }
                }
            }
        }

        item {
            VtCard {
                Text("HANDWRITTEN ORDER PHOTOS (${attachments.size})", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(10.dp))
                attachments.forEach { att ->
                    AuthNetworkImage(
                        model = vm.attachmentModel(att),
                        vm = vm,
                        contentDescription = att.originalName,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(210.dp)
                            .padding(bottom = 10.dp)
                    )
                }
                if (canEditOrder) {
                    CameraOrGalleryPicker(
                        vm = vm,
                        selectedUri = newOrderPhotoUri,
                        onUriSelected = { uri ->
                            newOrderPhotoUri = uri
                            if (uri != null) {
                                vm.uploadPhotoForOrder(order.id, uri)
                                newOrderPhotoUri = null
                            }
                        }
                    )
                }
            }
        }

        if (canEditOrder) {
            item {
                VtCard {
                    Text("ORDER NOTE", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { vm.updateOrderNotes(order.id, notes) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) { Text("Update Note") }
                }
            }
        }
    }
}

@Composable
fun CatalogScreen(
    vm: VendorTrackViewModel,
    user: UserDto,
    onOpenVendor: (String) -> Unit,
    onOpenProduct: (String) -> Unit
) {
    val vendors by vm.vendors.collectAsState()
    val products by vm.products.collectAsState()
    val scope = rememberCoroutineScope()

    var tab by remember { mutableStateOf(0) } // 0 = Vendors, 1 = Products
    var search by remember { mutableStateOf("") }
    var letterFilter by remember { mutableStateOf<Char?>(null) }
    var showQuickAdd by remember { mutableStateOf(false) }
    var newVendorName by remember { mutableStateOf("") }
    var newVendorPhone by remember { mutableStateOf("") }
    var newProductName by remember { mutableStateOf("") }
    var newProductUnit by remember { mutableStateOf("kg") }
    var newBrandName by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .padding(horizontal = 16.dp)
    ) {
        Spacer(Modifier.height(12.dp))
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(
                    selected = tab == 0,
                    onClick = { tab = 0; showQuickAdd = false },
                    shape = CircleShape,
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = VtColors.Indigo50,
                        selectedLabelColor = VtColors.Indigo700
                    ),
                    label = { Text("Vendors (${vendors.size})") }
                )
                FilterChip(
                    selected = tab == 1,
                    onClick = { tab = 1; showQuickAdd = false },
                    shape = CircleShape,
                    colors = FilterChipDefaults.filterChipColors(
                        selectedContainerColor = VtColors.Indigo50,
                        selectedLabelColor = VtColors.Indigo700
                    ),
                    label = { Text("Items (${products.size})") }
                )
            }
            if (user.isAdmin || user.canManageCatalog) {
                FilledTonalButton(
                    onClick = { showQuickAdd = !showQuickAdd },
                    shape = RoundedCornerShape(12.dp),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 6.dp)
                ) {
                    Icon(Icons.Default.Add, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(if (tab == 0) "Vendor" else "Item")
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        VtSearchBar(
            query = search,
            onQueryChange = { search = it },
            placeholder = if (tab == 0) "Search vendors A–Z..." else "Search items, brands, SKU..."
        )
        Spacer(Modifier.height(10.dp))

        if (tab == 0) {
            AnimatedVisibility(visible = showQuickAdd && (user.isAdmin || user.canManageCatalog)) {
                VtCard(modifier = Modifier.padding(bottom = 10.dp)) {
                    Text("Add New Vendor", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(newVendorName, { newVendorName = it }, label = { Text("Vendor Name *") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f), singleLine = true)
                        OutlinedTextField(newVendorPhone, { newVendorPhone = it }, label = { Text("Phone") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.width(120.dp), singleLine = true)
                    }
                    if (newVendorName.isNotBlank() && vendors.any { it.name.equals(newVendorName.trim(), ignoreCase = true) }) {
                        Spacer(Modifier.height(4.dp))
                        Text("Note: Vendor with same name already exists.", style = MaterialTheme.typography.bodySmall, color = VtColors.Amber700)
                    }
                    Spacer(Modifier.height(8.dp))
                    Button(
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                        onClick = {
                            if (newVendorName.isNotBlank()) {
                                scope.launch {
                                    vm.addVendorImmediate(newVendorName, newVendorPhone)
                                    newVendorName = ""
                                    newVendorPhone = ""
                                    showQuickAdd = false
                                }
                            }
                        }
                    ) { Text("Save Vendor") }
                }
            }
            val letters = remember(vendors) {
                vendors.mapNotNull { it.name.trim().firstOrNull()?.uppercaseChar() }
                    .distinct()
                    .sorted()
            }
            if (letters.size > 1) {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                    modifier = Modifier.padding(bottom = 8.dp)
                ) {
                    item {
                        FilterChip(
                            selected = letterFilter == null,
                            onClick = { letterFilter = null },
                            shape = CircleShape,
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = VtColors.Indigo700,
                                selectedLabelColor = Color.White
                            ),
                            label = { Text("All") }
                        )
                    }
                    items(letters) { ch ->
                        FilterChip(
                            selected = letterFilter == ch,
                            onClick = { letterFilter = if (letterFilter == ch) null else ch },
                            shape = CircleShape,
                            colors = FilterChipDefaults.filterChipColors(
                                selectedContainerColor = VtColors.Indigo700,
                                selectedLabelColor = Color.White
                            ),
                            label = { Text(ch.toString()) }
                        )
                    }
                }
            }
            val normalizedQuery = search.trim().removePrefix("#").trim()
            val filteredVendors = vendors.filter { v ->
                val matchesLetter = letterFilter == null || v.name.trim().firstOrNull()?.uppercaseChar() == letterFilter
                val matchesSearch = normalizedQuery.isBlank() ||
                    v.name.contains(normalizedQuery, ignoreCase = true) ||
                    (v.phone ?: "").contains(normalizedQuery, ignoreCase = true)
                matchesLetter && matchesSearch
            }
            if (filteredVendors.isEmpty()) {
                EmptyStateCard("No Vendors Found", "Add a new vendor using the button above.")
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 20.dp)
                ) {
                    items(filteredVendors, key = { it.id }) { v ->
                        VtCard(onClick = { onOpenVendor(v.id) }) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                    MonogramBadge(v.name)
                                    Spacer(Modifier.width(12.dp))
                                    Column {
                                        Text(v.name, style = MaterialTheme.typography.titleMedium)
                                        Text(
                                            v.phone ?: v.address ?: "Tap for vendor purchases & orders",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = VtColors.Slate500
                                        )
                                    }
                                }
                                Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
                            }
                        }
                    }
                }
            }
        } else {
            AnimatedVisibility(visible = showQuickAdd && (user.isAdmin || user.canManageCatalog)) {
                VtCard(modifier = Modifier.padding(bottom = 10.dp)) {
                    Text("Add New Item", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(newProductName, { newProductName = it }, label = { Text("Item Name *") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth(), singleLine = true)
                    if (newProductName.isNotBlank() && products.any { it.name.equals(newProductName.trim(), ignoreCase = true) }) {
                        Spacer(Modifier.height(4.dp))
                        Text("Note: Item with same name already exists.", style = MaterialTheme.typography.bodySmall, color = VtColors.Amber700)
                    }
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(newBrandName, { newBrandName = it }, label = { Text("Brand") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f), singleLine = true)
                        OutlinedTextField(newProductUnit, { newProductUnit = it }, label = { Text("Unit") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.width(96.dp), singleLine = true)
                    }
                    Spacer(Modifier.height(8.dp))
                    Button(
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth(),
                        onClick = {
                            if (newProductName.isNotBlank()) {
                                scope.launch {
                                    vm.addProductImmediate(newProductName, newProductUnit, newBrandName)
                                    newProductName = ""
                                    newBrandName = ""
                                    showQuickAdd = false
                                }
                            }
                        }
                    ) { Text("Save Item") }
                }
            }
            val normalizedProductQuery = search.trim().removePrefix("#").trim()
            val filteredProducts = products.filter {
                normalizedProductQuery.isBlank() ||
                    it.name.contains(normalizedProductQuery, ignoreCase = true) ||
                    (it.brandName ?: "").contains(normalizedProductQuery, ignoreCase = true) ||
                    (it.sku ?: "").contains(normalizedProductQuery, ignoreCase = true)
            }
            if (filteredProducts.isEmpty()) {
                EmptyStateCard("No Items Found", "Add a new item using the button above.")
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 20.dp)
                ) {
                    items(filteredProducts, key = { it.id }) { p ->
                        VtCard(onClick = { onOpenProduct(p.id) }) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                                    MonogramBadge(p.name)
                                    Spacer(Modifier.width(12.dp))
                                    Column {
                                        Text(p.name, style = MaterialTheme.typography.titleMedium)
                                        Text("${p.brandName ?: "Standard"} · ${p.unit}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        p.latestPrice?.let { "₹%.2f".format(it) } ?: "-",
                                        fontWeight = FontWeight.ExtraBold,
                                        color = VtColors.Emerald700
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
fun VendorDetailScreen(
    vendorId: String,
    vm: VendorTrackViewModel,
    user: UserDto,
    onBack: () -> Unit,
    onOpenPurchase: (String) -> Unit,
    onOpenOrder: (String) -> Unit,
    onNewPurchase: (PurchaseDraftUi) -> Unit,
    onNewOrder: (OrderDraftUi) -> Unit
) {
    val vendors by vm.vendors.collectAsState()
    val purchases by vm.observePurchasesByVendor(vendorId).collectAsState(initial = emptyList())
    val orders by vm.observeOrdersByVendor(vendorId).collectAsState(initial = emptyList())

    val vendor = vendors.find { it.id == vendorId } ?: return
    val canManage = user.isAdmin || user.canManageCatalog

    var name by remember(vendor.id) { mutableStateOf(vendor.name) }
    var phone by remember(vendor.id) { mutableStateOf(vendor.phone ?: "") }
    var gst by remember(vendor.id) { mutableStateOf(vendor.gstNumber ?: "") }
    var address by remember(vendor.id) { mutableStateOf(vendor.address ?: "") }
    var notes by remember(vendor.id) { mutableStateOf(vendor.notes ?: "") }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(VtColors.Canvas),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            VtCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
                    MonogramBadge(vendor.name, size = 48.dp)
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text(vendor.name, style = MaterialTheme.typography.titleLarge)
                        Text("${purchases.size} purchases · ${orders.size} orders", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (user.isAdmin || user.canCreatePurchase) {
                        Button(
                            onClick = { onNewPurchase(PurchaseDraftUi(vendorId = vendor.id)) },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f)
                        ) {
                            Text("+ Purchase")
                        }
                    }
                    if (user.isAdmin || user.canCreateOrder) {
                        FilledTonalButton(
                            onClick = { onNewOrder(OrderDraftUi(vendorId = vendor.id)) },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f)
                        ) { Text("+ Order") }
                    }
                }
            }
        }

        if (canManage) {
            item {
                VtCard {
                    Text("VENDOR DETAILS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                    Spacer(Modifier.height(8.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(name, { name = it }, label = { Text("Name") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(gst, { gst = it }, label = { Text("GST #") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(address, { address = it }, label = { Text("Address") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(notes, { notes = it }, label = { Text("Notes") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    }
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { vm.updateVendor(vendor.id, name, phone, gst, address, notes) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) { Text("Save Vendor") }
                }
            }
        }

        item { Text("RECENT PURCHASES (${purchases.size})", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
        items(purchases.take(15), key = { it.id }) { p ->
            VtCard(onClick = { onOpenPurchase(p.id) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(p.productName ?: "[Photo/Note]", fontWeight = FontWeight.SemiBold)
                    Text(p.unitPrice?.let { "₹%.2f".format(it) } ?: "-", fontWeight = FontWeight.Bold, color = VtColors.Emerald700)
                }
                Text(p.purchaseDate.take(10), style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
            }
        }

        item { Text("RECENT ORDERS (${orders.size})", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
        items(orders.take(15), key = { it.id }) { o ->
            VtCard(onClick = { onOpenOrder(o.id) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Text(o.orderNumber, fontWeight = FontWeight.SemiBold)
                    OrderStatusPill(o.status)
                }
                Text(o.itemsSummary, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
            }
        }
    }
}

@Composable
fun ProductDetailScreen(
    productId: String,
    vm: VendorTrackViewModel,
    user: UserDto,
    onBack: () -> Unit,
    onOpenPurchase: (String) -> Unit,
    onOpenVendor: (String) -> Unit,
    onNewPurchase: (PurchaseDraftUi) -> Unit,
    onNewOrder: (OrderDraftUi) -> Unit
) {
    val products by vm.products.collectAsState()
    val history by vm.observePurchasesByProduct(productId).collectAsState(initial = emptyList())
    val product = products.find { it.id == productId } ?: return
    val canManage = user.isAdmin || user.canManageCatalog

    var comparison by remember { mutableStateOf<List<VendorPriceComparisonDto>>(emptyList()) }
    LaunchedEffect(productId) {
        comparison = vm.fetchVendorComparison(productId)
    }

    var name by remember(product.id) { mutableStateOf(product.name) }
    var unit by remember(product.id) { mutableStateOf(product.unit) }
    var brandName by remember(product.id) { mutableStateOf(product.brandName ?: "") }
    var sku by remember(product.id) { mutableStateOf(product.sku ?: "") }
    var notes by remember(product.id) { mutableStateOf(product.notes ?: "") }

    LazyColumn(
        modifier = Modifier.fillMaxSize().background(VtColors.Canvas),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            VtCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
                    Column(Modifier.weight(1f)) {
                        Text(product.name, style = MaterialTheme.typography.titleLarge)
                        Text("${product.brandName ?: "Standard"} · Unit: ${product.unit}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                    Surface(color = VtColors.Emerald50, shape = RoundedCornerShape(14.dp)) {
                        Text(
                            product.latestPrice?.let { "₹%.2f".format(it) } ?: "-",
                            style = MaterialTheme.typography.titleLarge,
                            color = VtColors.Emerald700,
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp)
                        )
                    }
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (user.isAdmin || user.canCreatePurchase) {
                        Button(
                            onClick = {
                                onNewPurchase(
                                    PurchaseDraftUi(
                                        vendorId = product.latestVendorId,
                                        productId = product.id,
                                        unit = product.latestUnit ?: product.unit,
                                        unitPrice = product.latestPrice?.toString() ?: ""
                                    )
                                )
                            },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f)
                        ) { Text("+ Purchase") }
                    }
                    if (user.isAdmin || user.canCreateOrder) {
                        FilledTonalButton(
                            onClick = {
                                onNewOrder(
                                    OrderDraftUi(
                                        vendorId = product.latestVendorId,
                                        productId = product.id,
                                        unit = product.latestUnit ?: product.unit,
                                        expectedPrice = product.latestPrice?.toString() ?: ""
                                    )
                                )
                            },
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.weight(1f)
                        ) { Text("+ Order") }
                    }
                }
            }
        }

        if (comparison.isNotEmpty()) {
            item { Text("VENDOR PRICE COMPARISON", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
            items(comparison, key = { it.vendorId }) { c ->
                val isBest = comparison.firstOrNull()?.vendorId == c.vendorId
                VtCard(
                    onClick = { onOpenVendor(c.vendorId) },
                    containerColor = if (isBest) VtColors.Emerald50.copy(alpha = 0.45f) else VtColors.Surface,
                    borderColor = if (isBest) VtColors.Emerald700.copy(alpha = 0.35f) else VtColors.Border
                ) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column(Modifier.weight(1f)) {
                            Text(c.vendorName, style = MaterialTheme.typography.titleMedium)
                            Text("Lowest ever: ₹%.2f · ${c.purchaseCount} entries".format(c.lowestPrice), style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text("₹%.2f".format(c.latestPrice), fontWeight = FontWeight.ExtraBold, color = VtColors.Emerald700)
                            if (isBest) {
                                Spacer(Modifier.height(4.dp))
                                StatusPill("Best Rate", VtColors.Emerald700, VtColors.Emerald50)
                            }
                        }
                    }
                }
            }
        }

        if (canManage) {
            item {
                VtCard {
                    Text("ITEM DETAILS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                    Spacer(Modifier.height(8.dp))
                    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(name, { name = it }, label = { Text("Item Name") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(brandName, { brandName = it }, label = { Text("Brand") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f))
                            OutlinedTextField(unit, { unit = it }, label = { Text("Unit") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.width(96.dp))
                        }
                        OutlinedTextField(sku, { sku = it }, label = { Text("SKU") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                        OutlinedTextField(notes, { notes = it }, label = { Text("Notes") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    }
                    Spacer(Modifier.height(10.dp))
                    Button(
                        onClick = { vm.updateProduct(product.id, name, unit, brandName, sku, notes) },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) { Text("Save Item") }
                }
            }
        }

        val priceList = history.mapNotNull { it.unitPrice }.filter { it > 0.0 }
        if (priceList.isNotEmpty()) {
            val minRate = priceList.minOrNull() ?: 0.0
            val avgRate = priceList.average()
            val maxRate = priceList.maxOrNull() ?: 0.0
            item {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    VtCard(modifier = Modifier.weight(1f), containerColor = VtColors.Emerald50, borderColor = VtColors.Emerald700.copy(alpha = 0.25f)) {
                        Text("LOWEST", style = MaterialTheme.typography.labelSmall, color = VtColors.Emerald700)
                        Text("₹%.2f".format(minRate), style = MaterialTheme.typography.titleMedium, color = VtColors.Emerald700, fontWeight = FontWeight.ExtraBold)
                    }
                    VtCard(modifier = Modifier.weight(1f), containerColor = VtColors.Indigo50, borderColor = VtColors.Indigo700.copy(alpha = 0.25f)) {
                        Text("AVG RATE", style = MaterialTheme.typography.labelSmall, color = VtColors.Indigo700)
                        Text("₹%.2f".format(avgRate), style = MaterialTheme.typography.titleMedium, color = VtColors.Indigo700, fontWeight = FontWeight.ExtraBold)
                    }
                    VtCard(modifier = Modifier.weight(1f), containerColor = VtColors.Amber50, borderColor = VtColors.Amber700.copy(alpha = 0.25f)) {
                        Text("HIGHEST", style = MaterialTheme.typography.labelSmall, color = VtColors.Amber700)
                        Text("₹%.2f".format(maxRate), style = MaterialTheme.typography.titleMedium, color = VtColors.Amber700, fontWeight = FontWeight.ExtraBold)
                    }
                }
            }
        }

        item { Text("PRICE HISTORY (${history.size})", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
        items(history, key = { it.id }) { p ->
            val isEnquiry = p.recordType == "ENQUIRY"
            VtCard(onClick = { onOpenPurchase(p.id) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(p.vendorName ?: "Unknown Vendor", fontWeight = FontWeight.SemiBold)
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Text(p.purchaseDate.take(10), style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                            StatusPill(
                                text = if (isEnquiry) "Enquiry" else "Purchase",
                                fg = if (isEnquiry) VtColors.Amber700 else VtColors.Indigo700,
                                bg = if (isEnquiry) VtColors.Amber50 else VtColors.Indigo50
                            )
                            if (!p.billNumber.isNullOrBlank()) {
                                Text("#${p.billNumber}", style = MaterialTheme.typography.labelSmall, color = VtColors.Slate500)
                            }
                        }
                    }
                    Text(
                        p.unitPrice?.let { "₹%.2f / %s".format(it, p.unit ?: product.unit) } ?: "-",
                        fontWeight = FontWeight.Bold,
                        color = VtColors.Emerald700
                    )
                }
            }
        }
    }
}
