package com.telestack.vendortrack.ui

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.text.font.FontWeight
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
        val matchesStatus = statusFilter == null || o.status == statusFilter
        val matchesQuery = search.isBlank() || listOfNotNull(o.orderNumber, o.vendorName, o.itemsSummary, o.notes)
            .any { it.contains(search, ignoreCase = true) }
        matchesStatus && matchesQuery
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .padding(14.dp)
    ) {
        Row(
            Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text("ORDERS (${filtered.size})", style = MaterialTheme.typography.titleMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (user.isAdmin || user.canExport) {
                    OutlinedButton(onClick = { vm.exportReport("ORDERS", false) }) { Text("Excel") }
                    OutlinedButton(onClick = { vm.exportReport("ORDERS", true) }) { Text("PDF") }
                }
                if (user.isAdmin || user.canCreateOrder) {
                    Button(onClick = { showCreate = true }) { Text("+ New") }
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text("Search order #, vendor, item...") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        Spacer(Modifier.height(6.dp))
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            listOf(
                null to "All",
                "ORDERED" to "Ordered",
                "PARTIALLY_RECEIVED" to "Partial",
                "RECEIVED" to "Received"
            ).forEach { (statusVal, label) ->
                item {
                    FilterChip(
                        selected = statusFilter == statusVal,
                        onClick = { statusFilter = statusVal },
                        label = { Text(label) }
                    )
                }
            }
        }
        Spacer(Modifier.height(8.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(filtered, key = { it.id }) { o ->
                VtCard(onClick = { onOpenOrder(o.id) }) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(o.vendorName ?: "Vendor", fontWeight = FontWeight.Bold)
                            Text("${o.orderNumber} · ${o.orderDate.take(10)}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            OrderStatusPill(o.status)
                            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
                        }
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(o.itemsSummary, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate700)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (o.attachmentCount > 0) {
                            StatusPill("${o.attachmentCount} Paper Photo", VtColors.Slate700, VtColors.SurfaceAlt, VtColors.Border)
                        }
                        if (o.pendingSync) {
                            StatusPill("Offline Queued", VtColors.Amber700, VtColors.Amber50, VtColors.Amber700.copy(alpha = 0.4f))
                        }
                    }
                }
            }
        }
    }

    if (showCreate) {
        NewOrderDialog(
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

@Composable
private fun NewOrderDialog(
    vm: VendorTrackViewModel,
    user: UserDto,
    vendors: List<VendorEntity>,
    products: List<ProductEntity>,
    draft: OrderDraftUi?,
    onDismiss: () -> Unit,
    onSave: (String, VendorEntity, List<Triple<ProductEntity, Double, Pair<String, Double?>>>, String?, Uri?) -> Unit
) {
    val scope = rememberCoroutineScope()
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

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Create Order") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = mode == "ITEM_WISE",
                        onClick = { mode = "ITEM_WISE" },
                        label = { Text("Item-Wise") }
                    )
                    FilterChip(
                        selected = mode == "IMAGE_NOTE",
                        onClick = { mode = "IMAGE_NOTE" },
                        label = { Text("Paper Photo / Note") }
                    )
                }

                if (showQuickVendor) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = quickVendorName,
                            onValueChange = { quickVendorName = it },
                            label = { Text("Vendor Name") },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        Button(onClick = {
                            scope.launch {
                                val created = vm.addVendorImmediate(quickVendorName)
                                if (created != null) {
                                    selectedVendor = created
                                    quickVendorName = ""
                                    showQuickVendor = false
                                }
                            }
                        }) { Text("Add") }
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
                        TextButton(onClick = { showQuickVendor = true }) { Text("+ Quick Vendor") }
                    }
                }

                if (mode == "ITEM_WISE") {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("Items (${rows.size})", style = MaterialTheme.typography.labelLarge)
                        TextButton(onClick = { rows = rows + OrderRowDraft() }) {
                            Text("+ Add Item")
                        }
                    }

                    rows.forEachIndexed { idx, row ->
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .border(1.dp, VtColors.Border)
                                .padding(8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            SimpleDropdown(
                                label = "Product #${idx + 1} *",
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
                            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                OutlinedTextField(
                                    row.qty,
                                    { q -> rows = rows.toMutableList().also { it[idx] = row.copy(qty = q) } },
                                    label = { Text("Qty") },
                                    modifier = Modifier.weight(1f),
                                    singleLine = true
                                )
                                OutlinedTextField(
                                    row.unit,
                                    { u -> rows = rows.toMutableList().also { it[idx] = row.copy(unit = u) } },
                                    label = { Text("Unit") },
                                    modifier = Modifier.weight(1f),
                                    singleLine = true
                                )
                                OutlinedTextField(
                                    row.price,
                                    { p -> rows = rows.toMutableList().also { it[idx] = row.copy(price = p) } },
                                    label = { Text("Est. ₹") },
                                    modifier = Modifier.weight(1f),
                                    singleLine = true
                                )
                            }
                        }
                    }
                }

                OutlinedTextField(
                    value = notes,
                    onValueChange = { notes = it },
                    label = { Text("Note") },
                    modifier = Modifier.fillMaxWidth()
                )
                CameraOrGalleryPicker(
                    vm = vm,
                    selectedUri = photoUri,
                    onUriSelected = { photoUri = it }
                )
            }
        },
        confirmButton = {
            val validItems = rows.mapNotNull { r ->
                val p = r.product
                val q = r.qty.toDoubleOrNull()
                if (p != null && q != null && q > 0.0) {
                    Triple(p, q, r.unit to r.price.toDoubleOrNull())
                } else null
            }
            Button(
                enabled = selectedVendor != null && (mode == "IMAGE_NOTE" || validItems.isNotEmpty()),
                onClick = {
                    selectedVendor?.let { v ->
                        onSave(mode, v, validItems, notes, photoUri)
                    }
                }
            ) { Text("Create") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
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
            OutlinedButton(onClick = onBack) { Text("Back") }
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
            .background(VtColors.Canvas)
            .padding(14.dp),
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
                            Icon(Icons.Default.ArrowBack, contentDescription = "Back")
                        }
                        Column {
                            Text(order.orderNumber, fontWeight = FontWeight.Bold)
                            Text(
                                "${order.orderDate.take(10)} · ${order.createdByName ?: "Staff"}",
                                style = MaterialTheme.typography.bodySmall,
                                color = VtColors.Slate500
                            )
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
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(6.dp))
                            Text("Repeat Order")
                        }
                    }
                    if (canEditOrder && order.status != "RECEIVED" && order.status != "CANCELLED") {
                        OutlinedButton(onClick = { vm.cancelOrder(order.id) }) { Text("Cancel") }
                    }
                    if (canEditOrder) {
                        OutlinedButton(
                            onClick = { vm.deleteOrder(order.id, onBack) },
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
                    Text("ORDERED ITEMS (${items.size})", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    items.forEach { item ->
                        val progress = if (item.orderedQty > 0) (item.receivedQty / item.orderedQty).toFloat().coerceIn(0f, 1f) else 0f
                        Column(Modifier.fillMaxWidth().padding(vertical = 6.dp)) {
                            Row(
                                Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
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
                                modifier = Modifier.fillMaxWidth().height(6.dp),
                                color = VtColors.Emerald700,
                                trackColor = VtColors.Canvas
                            )
                        }
                    }
                }
            }
        }

        if (canReceive) {
            item {
                VtCard {
                    Text("RECEIVE DELIVERY", style = MaterialTheme.typography.titleMedium, color = VtColors.Emerald700)
                    Spacer(Modifier.height(8.dp))
                    items.forEach { item ->
                        Row(
                            Modifier.fillMaxWidth().padding(vertical = 4.dp),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            OutlinedTextField(
                                value = qtyMap[item.id] ?: "",
                                onValueChange = { qtyMap = qtyMap + (item.id to it) },
                                label = { Text("${item.productName} Qty") },
                                modifier = Modifier.weight(1f),
                                singleLine = true
                            )
                            OutlinedTextField(
                                value = priceMap[item.id] ?: "",
                                onValueChange = { priceMap = priceMap + (item.id to it) },
                                label = { Text("Unit ₹") },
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
                    Spacer(Modifier.height(8.dp))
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
                        colors = ButtonDefaults.buttonColors(containerColor = VtColors.Emerald700),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("CONFIRM RECEIPT") }
                }
            }
        }

        item {
            VtCard {
                Text("HANDWRITTEN ORDER PHOTOS (${attachments.size})", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                attachments.forEach { att ->
                    AuthNetworkImage(
                        model = vm.attachmentModel(att),
                        vm = vm,
                        contentDescription = att.originalName,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(200.dp)
                            .padding(bottom = 8.dp)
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
                    Text("ORDER NOTE", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(6.dp))
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(8.dp))
                    Button(
                        onClick = { vm.updateOrderNotes(order.id, notes) },
                        modifier = Modifier.fillMaxWidth()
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
    var newVendorName by remember { mutableStateOf("") }
    var newVendorPhone by remember { mutableStateOf("") }
    var newProductName by remember { mutableStateOf("") }
    var newProductUnit by remember { mutableStateOf("kg") }
    var newBrandName by remember { mutableStateOf("") }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .padding(14.dp)
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(selected = tab == 0, onClick = { tab = 0 }, label = { Text("Vendors (${vendors.size})") })
            FilterChip(selected = tab == 1, onClick = { tab = 1 }, label = { Text("Products (${products.size})") })
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text(if (tab == 0) "Search vendors..." else "Search products or brands...") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        Spacer(Modifier.height(8.dp))

        if (tab == 0) {
            if (user.isAdmin || user.canManageCatalog) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(newVendorName, { newVendorName = it }, label = { Text("Vendor") }, modifier = Modifier.weight(1f), singleLine = true)
                    OutlinedTextField(newVendorPhone, { newVendorPhone = it }, label = { Text("Phone") }, modifier = Modifier.width(110.dp), singleLine = true)
                    Button(onClick = {
                        if (newVendorName.isNotBlank()) {
                            scope.launch {
                                vm.addVendorImmediate(newVendorName, newVendorPhone)
                                newVendorName = ""
                                newVendorPhone = ""
                            }
                        }
                    }) { Text("Add") }
                }
                Spacer(Modifier.height(8.dp))
            }
            val filteredVendors = vendors.filter { search.isBlank() || it.name.contains(search, ignoreCase = true) }
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(filteredVendors, key = { it.id }) { v ->
                    VtCard(onClick = { onOpenVendor(v.id) }) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(v.name, fontWeight = FontWeight.Bold)
                                v.phone?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500) }
                            }
                            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
                        }
                    }
                }
            }
        } else {
            if (user.isAdmin || user.canManageCatalog) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(newProductName, { newProductName = it }, label = { Text("Product") }, modifier = Modifier.weight(1f), singleLine = true)
                    OutlinedTextField(newBrandName, { newBrandName = it }, label = { Text("Brand") }, modifier = Modifier.width(95.dp), singleLine = true)
                    OutlinedTextField(newProductUnit, { newProductUnit = it }, label = { Text("Unit") }, modifier = Modifier.width(68.dp), singleLine = true)
                    Button(onClick = {
                        if (newProductName.isNotBlank()) {
                            scope.launch {
                                vm.addProductImmediate(newProductName, newProductUnit, newBrandName)
                                newProductName = ""
                                newBrandName = ""
                            }
                        }
                    }) { Text("Add") }
                }
                Spacer(Modifier.height(8.dp))
            }
            val filteredProducts = products.filter {
                search.isBlank() || it.name.contains(search, ignoreCase = true) || (it.brandName ?: "").contains(search, ignoreCase = true)
            }
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                items(filteredProducts, key = { it.id }) { p ->
                    VtCard(onClick = { onOpenProduct(p.id) }) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(p.name, fontWeight = FontWeight.Bold)
                                Text("${p.brandName ?: "No Brand"} · Unit: ${p.unit}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                            }
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Text(
                                    p.latestPrice?.let { "₹%.2f".format(it) } ?: "-",
                                    fontWeight = FontWeight.Bold,
                                    color = VtColors.Indigo700
                                )
                                Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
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
        modifier = Modifier.fillMaxSize().background(VtColors.Canvas).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            VtCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back") }
                    Column {
                        Text(vendor.name, fontWeight = FontWeight.Bold)
                        Text("${purchases.size} purchases · ${orders.size} orders", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (user.isAdmin || user.canCreatePurchase) {
                        Button(onClick = { onNewPurchase(PurchaseDraftUi(vendorId = vendor.id)) }, modifier = Modifier.weight(1f)) {
                            Text("+ Purchase")
                        }
                    }
                    if (user.isAdmin || user.canCreateOrder) {
                        Button(
                            onClick = { onNewOrder(OrderDraftUi(vendorId = vendor.id)) },
                            colors = ButtonDefaults.buttonColors(containerColor = VtColors.Emerald700),
                            modifier = Modifier.weight(1f)
                        ) { Text("+ Order") }
                    }
                }
            }
        }

        if (canManage) {
            item {
                VtCard {
                    Text("VENDOR DETAILS", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(name, { name = it }, label = { Text("Name") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(gst, { gst = it }, label = { Text("GST #") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(address, { address = it }, label = { Text("Address") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(notes, { notes = it }, label = { Text("Notes") }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(8.dp))
                    Button(
                        onClick = { vm.updateVendor(vendor.id, name, phone, gst, address, notes) },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Save Vendor") }
                }
            }
        }

        item { Text("RECENT PURCHASES (${purchases.size})", style = MaterialTheme.typography.titleMedium) }
        items(purchases.take(15), key = { it.id }) { p ->
            VtCard(onClick = { onOpenPurchase(p.id) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text(p.productName ?: "[Photo/Note]", fontWeight = FontWeight.SemiBold)
                    Text(p.unitPrice?.let { "₹%.2f".format(it) } ?: "-", fontWeight = FontWeight.Bold, color = VtColors.Indigo700)
                }
                Text(p.purchaseDate.take(10), style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
            }
        }

        item { Text("RECENT ORDERS (${orders.size})", style = MaterialTheme.typography.titleMedium) }
        items(orders.take(15), key = { it.id }) { o ->
            VtCard(onClick = { onOpenOrder(o.id) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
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
        modifier = Modifier.fillMaxSize().background(VtColors.Canvas).padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            VtCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back") }
                    Column(Modifier.weight(1f)) {
                        Text(product.name, fontWeight = FontWeight.Bold)
                        Text("${product.brandName ?: "No Brand"} · Unit: ${product.unit}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                    Text(
                        product.latestPrice?.let { "₹%.2f".format(it) } ?: "-",
                        style = MaterialTheme.typography.titleLarge,
                        color = VtColors.Indigo700
                    )
                }
                Spacer(Modifier.height(8.dp))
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
                            modifier = Modifier.weight(1f)
                        ) { Text("+ Purchase") }
                    }
                    if (user.isAdmin || user.canCreateOrder) {
                        Button(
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
                            colors = ButtonDefaults.buttonColors(containerColor = VtColors.Emerald700),
                            modifier = Modifier.weight(1f)
                        ) { Text("+ Order") }
                    }
                }
            }
        }

        if (comparison.isNotEmpty()) {
            item { Text("VENDOR PRICE COMPARISON", style = MaterialTheme.typography.titleMedium) }
            items(comparison, key = { it.vendorId }) { c ->
                VtCard(onClick = { onOpenVendor(c.vendorId) }) {
                    Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                        Column {
                            Text(c.vendorName, fontWeight = FontWeight.Bold)
                            Text("Lowest ever: ₹%.2f · ${c.purchaseCount} entries".format(c.lowestPrice), style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text("₹%.2f".format(c.latestPrice), fontWeight = FontWeight.Bold, color = VtColors.Indigo700)
                            if (comparison.firstOrNull()?.vendorId == c.vendorId) {
                                StatusPill("Best Rate", VtColors.Emerald700, VtColors.Emerald50, VtColors.Emerald700.copy(alpha = 0.4f))
                            }
                        }
                    }
                }
            }
        }

        if (canManage) {
            item {
                VtCard {
                    Text("ITEM DETAILS", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(name, { name = it }, label = { Text("Item Name") }, modifier = Modifier.fillMaxWidth())
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedTextField(brandName, { brandName = it }, label = { Text("Brand") }, modifier = Modifier.weight(1f))
                        OutlinedTextField(unit, { unit = it }, label = { Text("Unit") }, modifier = Modifier.width(90.dp))
                    }
                    OutlinedTextField(sku, { sku = it }, label = { Text("SKU") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(notes, { notes = it }, label = { Text("Notes") }, modifier = Modifier.fillMaxWidth())
                    Spacer(Modifier.height(8.dp))
                    Button(
                        onClick = { vm.updateProduct(product.id, name, unit, brandName, sku, notes) },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Save Item") }
                }
            }
        }

        item { Text("PRICE HISTORY (${history.size})", style = MaterialTheme.typography.titleMedium) }
        items(history, key = { it.id }) { p ->
            VtCard(onClick = { onOpenPurchase(p.id) }) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        Text(p.vendorName ?: "Unknown Vendor", fontWeight = FontWeight.SemiBold)
                        Text(p.purchaseDate.take(10), style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                    Text(
                        p.unitPrice?.let { "₹%.2f / %s".format(it, p.unit ?: product.unit) } ?: "-",
                        fontWeight = FontWeight.Bold,
                        color = VtColors.Indigo700
                    )
                }
            }
        }
    }
}
