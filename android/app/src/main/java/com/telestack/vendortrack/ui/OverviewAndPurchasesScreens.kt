package com.telestack.vendortrack.ui

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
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
import androidx.compose.material.icons.filled.Inventory2
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.ShoppingCart
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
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

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .padding(20.dp),
        verticalArrangement = Arrangement.Center
    ) {
        VtCard {
            Text(
                "VendorTrack",
                style = MaterialTheme.typography.headlineMedium,
                color = VtColors.Slate900
            )
            Text(
                "PRIVATE VENDOR PRICE & ORDER TRACKER",
                style = MaterialTheme.typography.labelSmall,
                color = VtColors.Slate500
            )
            Spacer(Modifier.height(16.dp))

            error?.let {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .background(VtColors.Red50)
                        .border(1.dp, VtColors.Red700.copy(alpha = 0.4f))
                        .padding(10.dp)
                ) {
                    Text(it, color = VtColors.Red700, style = MaterialTheme.typography.bodySmall)
                }
                Spacer(Modifier.height(10.dp))
            }
            info?.let {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .background(VtColors.Emerald50)
                        .border(1.dp, VtColors.Emerald700.copy(alpha = 0.4f))
                        .padding(10.dp)
                ) {
                    Text(it, color = VtColors.Emerald700, style = MaterialTheme.typography.bodySmall)
                }
                Spacer(Modifier.height(10.dp))
            }

            OutlinedTextField(
                value = url,
                onValueChange = { url = it },
                label = { Text("Server URL") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )
            Spacer(Modifier.height(6.dp))
            TextButton(onClick = { vm.testServerConnection(url) }) {
                Text("Test Server Connection")
            }

            OutlinedTextField(
                value = email,
                onValueChange = { email = it },
                label = { Text("Email") },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )
            Spacer(Modifier.height(10.dp))
            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )
            Spacer(Modifier.height(16.dp))
            Button(
                onClick = { vm.login(url, email, password) },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("SIGN IN")
            }
            Spacer(Modifier.height(10.dp))
            OutlinedButton(
                onClick = { vm.enterDemoMode() },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("ENTER DEMO MODE (NO SERVER NEEDED)")
            }
            Spacer(Modifier.height(4.dp))
            Text(
                "Includes 14 vendors, 16 items, orders, purchases & 6 staff",
                style = MaterialTheme.typography.bodySmall,
                color = VtColors.Slate500
            )
        }
    }
}

@Composable
fun OverviewScreen(
    vm: VendorTrackViewModel,
    user: UserDto,
    onQuickPurchase: () -> Unit,
    onQuickOrder: () -> Unit,
    onOpenOrder: (String) -> Unit,
    onOpenProduct: (String) -> Unit
) {
    val query by vm.overviewQuery.collectAsState()
    val results by vm.overviewResults.collectAsState()
    val orders by vm.orders.collectAsState()
    val openOrders = orders.filter { it.status == "ORDERED" || it.status == "PARTIALLY_RECEIVED" }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        // Strict Puneet rule: Overview Search shows ONLY product name & latest price
        item {
            VtCard {
                Text(
                    "QUICK LATEST PRICE CHECK",
                    style = MaterialTheme.typography.titleMedium,
                    color = VtColors.Slate900
                )
                Text(
                    "Search an item to see its latest purchase price only.",
                    style = MaterialTheme.typography.bodySmall,
                    color = VtColors.Slate500
                )
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = query,
                    onValueChange = { vm.overviewQuery.value = it },
                    leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                    placeholder = { Text("Search item (e.g., Cement, Badam)...") },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true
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
                    Text(row.name, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                    Text(
                        text = row.latestPrice?.let { "₹%.2f / %s".format(it, row.unit) }
                            ?: "No price yet",
                        fontWeight = FontWeight.Bold,
                        color = VtColors.Indigo700
                    )
                }
            }
        }

        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                if (user.isAdmin || user.canCreatePurchase) {
                    VtCard(
                        modifier = Modifier.weight(1f),
                        onClick = onQuickPurchase
                    ) {
                        Icon(Icons.Default.ShoppingCart, contentDescription = null, tint = VtColors.Indigo700)
                        Spacer(Modifier.height(6.dp))
                        Text("New Purchase", fontWeight = FontWeight.Bold)
                        Text("Item or Photo/Note", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                }
                if (user.isAdmin || user.canCreateOrder) {
                    VtCard(
                        modifier = Modifier.weight(1f),
                        onClick = onQuickOrder
                    ) {
                        Icon(Icons.Default.Inventory2, contentDescription = null, tint = VtColors.Emerald700)
                        Spacer(Modifier.height(6.dp))
                        Text("New Order", fontWeight = FontWeight.Bold)
                        Text("Item or Paper Photo", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                }
            }
        }

        item {
            Text(
                "ACTIVE ORDERS (${openOrders.size})",
                style = MaterialTheme.typography.titleMedium,
                color = VtColors.Slate900
            )
        }

        if (openOrders.isEmpty()) {
            item {
                VtCard {
                    Text("No pending orders.", color = VtColors.Slate500)
                }
            }
        } else {
            items(openOrders, key = { it.id }) { order ->
                VtCard(onClick = { onOpenOrder(order.id) }) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(order.vendorName ?: "Vendor", fontWeight = FontWeight.Bold)
                            Text(order.orderNumber, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                        }
                        OrderStatusPill(order.status)
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(order.itemsSummary, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate700)
                }
            }
        }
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
    var showAdd by remember { mutableStateOf(initialDraft != null) }

    val filtered = purchases.filter { p ->
        val matchesVendor = selectedVendorFilter == null || p.vendorId == selectedVendorFilter?.id
        val matchesQuery = search.isBlank() || listOfNotNull(p.vendorName, p.productName, p.notes)
            .any { it.contains(search, ignoreCase = true) }
        matchesVendor && matchesQuery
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
            Text("PURCHASES (${filtered.size})", style = MaterialTheme.typography.titleMedium)
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                if (user.isAdmin || user.canExport) {
                    OutlinedButton(onClick = { vm.exportReport("PURCHASES", false) }) { Text("Excel") }
                    OutlinedButton(onClick = { vm.exportReport("PURCHASES", true) }) { Text("PDF") }
                }
                if (user.isAdmin || user.canCreatePurchase) {
                    Button(onClick = { showAdd = true }) { Text("+ Add") }
                }
            }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text("Search item, vendor, note...") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        Spacer(Modifier.height(6.dp))
        LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            item {
                FilterChip(
                    selected = selectedVendorFilter == null,
                    onClick = { selectedVendorFilter = null },
                    label = { Text("All Vendors") }
                )
            }
            items(vendors, key = { it.id }) { v ->
                FilterChip(
                    selected = selectedVendorFilter?.id == v.id,
                    onClick = { selectedVendorFilter = if (selectedVendorFilter?.id == v.id) null else v },
                    label = { Text(v.name) }
                )
            }
        }
        Spacer(Modifier.height(8.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(filtered, key = { it.id }) { p ->
                VtCard(onClick = { onOpenPurchase(p.id) }) {
                    Row(
                        Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column(Modifier.weight(1f)) {
                            Text(
                                p.productName ?: "[Photo / Note Purchase]",
                                fontWeight = FontWeight.Bold,
                                color = VtColors.Slate900
                            )
                            Text(
                                "${p.vendorName ?: "No Vendor"} · ${p.purchaseDate.take(10)}",
                                style = MaterialTheme.typography.bodySmall,
                                color = VtColors.Slate500
                            )
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Column(horizontalAlignment = Alignment.End) {
                                p.unitPrice?.let {
                                    Text(
                                        "₹%.2f".format(it),
                                        fontWeight = FontWeight.Bold,
                                        color = VtColors.Indigo700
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
                            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
                        }
                    }
                    p.notes?.let {
                        Spacer(Modifier.height(4.dp))
                        Text(it, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate700)
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        if (p.attachmentCount > 0) {
                            StatusPill("${p.attachmentCount} Photo", VtColors.Slate700, VtColors.SurfaceAlt, VtColors.Border)
                        }
                        if (p.pendingSync) {
                            StatusPill("Offline Queued", VtColors.Amber700, VtColors.Amber50, VtColors.Amber700.copy(alpha = 0.4f))
                        }
                    }
                }
            }
        }
    }

    if (showAdd) {
        NewPurchaseDialog(
            vm = vm,
            user = user,
            vendors = vendors,
            products = products,
            draft = initialDraft,
            onDismiss = {
                showAdd = false
                onClearDraft()
            },
            onSave = { mode, vendor, product, qty, unit, price, notes, uri ->
                vm.recordPurchase(mode, vendor, product, qty, unit, price, notes, uri)
                showAdd = false
                onClearDraft()
            }
        )
    }
}

@Composable
private fun NewPurchaseDialog(
    vm: VendorTrackViewModel,
    user: UserDto,
    vendors: List<VendorEntity>,
    products: List<ProductEntity>,
    draft: PurchaseDraftUi?,
    onDismiss: () -> Unit,
    onSave: (String, VendorEntity?, ProductEntity?, Double?, String?, Double?, String?, Uri?) -> Unit
) {
    val scope = rememberCoroutineScope()
    var mode by remember { mutableStateOf(draft?.entryMode ?: "ITEM_WISE") }
    var selectedVendor by remember { mutableStateOf(vendors.find { it.id == draft?.vendorId }) }
    var selectedProduct by remember { mutableStateOf(products.find { it.id == draft?.productId }) }
    var qty by remember { mutableStateOf(draft?.quantity ?: "") }
    var unit by remember { mutableStateOf(draft?.unit ?: "pcs") }
    var price by remember { mutableStateOf(draft?.unitPrice ?: "") }
    var notes by remember { mutableStateOf(draft?.notes ?: "") }
    var photoUri by remember { mutableStateOf<Uri?>(null) }

    var showQuickVendor by remember { mutableStateOf(false) }
    var quickVendorName by remember { mutableStateOf("") }
    var showQuickProduct by remember { mutableStateOf(false) }
    var quickProductName by remember { mutableStateOf("") }
    var quickProductUnit by remember { mutableStateOf("kg") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("New Purchase") },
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
                        label = { Text("Photo / Note") }
                    )
                }

                // Vendor + Quick Add
                if (showQuickVendor) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = quickVendorName,
                            onValueChange = { quickVendorName = it },
                            label = { Text("New Vendor") },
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
                        label = "Vendor (A-Z)",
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
                    if (showQuickProduct) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            OutlinedTextField(
                                value = quickProductName,
                                onValueChange = { quickProductName = it },
                                label = { Text("Item") },
                                modifier = Modifier.weight(1f),
                                singleLine = true
                            )
                            OutlinedTextField(
                                value = quickProductUnit,
                                onValueChange = { quickProductUnit = it },
                                label = { Text("Unit") },
                                modifier = Modifier.width(72.dp),
                                singleLine = true
                            )
                            Button(onClick = {
                                scope.launch {
                                    val created = vm.addProductImmediate(quickProductName, quickProductUnit)
                                    if (created != null) {
                                        selectedProduct = created
                                        unit = created.unit
                                        quickProductName = ""
                                        showQuickProduct = false
                                    }
                                }
                            }) { Text("Add") }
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
                            Text(
                                "Last price: ₹%.2f / %s".format(lp, selectedProduct?.latestUnit ?: selectedProduct?.unit ?: "pcs"),
                                color = VtColors.Indigo700,
                                style = MaterialTheme.typography.labelSmall
                            )
                        }
                        if (user.isAdmin || user.canManageCatalog) {
                            TextButton(onClick = { showQuickProduct = true }) { Text("+ Quick Item") }
                        }
                    }

                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        OutlinedTextField(
                            value = qty,
                            onValueChange = { qty = it },
                            label = { Text("Qty") },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        OutlinedTextField(
                            value = unit,
                            onValueChange = { unit = it },
                            label = { Text("Unit") },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
                        OutlinedTextField(
                            value = price,
                            onValueChange = { price = it },
                            label = { Text("Price ₹") },
                            modifier = Modifier.weight(1f),
                            singleLine = true
                        )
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
            Button(
                enabled = mode == "IMAGE_NOTE" || selectedProduct != null,
                onClick = {
                    onSave(
                        mode,
                        selectedVendor,
                        selectedProduct,
                        qty.toDoubleOrNull(),
                        unit,
                        price.toDoubleOrNull(),
                        notes,
                        photoUri
                    )
                }
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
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
            OutlinedButton(onClick = onBack) { Text("Back") }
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
                            Text(
                                purchase.productName ?: "Photo / Note Purchase",
                                fontWeight = FontWeight.Bold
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
                        VtColors.Slate700,
                        VtColors.SurfaceAlt,
                        VtColors.Border
                    )
                }

                Spacer(Modifier.height(10.dp))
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
                Text("SUMMARY", style = MaterialTheme.typography.titleMedium)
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
                Spacer(Modifier.height(8.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Unit Price", color = VtColors.Slate500)
                    Text(
                        purchase.unitPrice?.let { "₹%.2f / %s".format(it, purchase.unit ?: "") } ?: "-",
                        fontWeight = FontWeight.Bold,
                        color = VtColors.Indigo700
                    )
                }
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Text("Total", color = VtColors.Slate500)
                    Text(
                        purchase.totalPrice?.let { "₹%.2f".format(it) } ?: "-",
                        fontWeight = FontWeight.Bold
                    )
                }
            }
        }

        item {
            VtCard {
                Text("BILL / SLIP PHOTOS (${attachments.size})", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                attachments.forEach { att ->
                    Column(Modifier.fillMaxWidth().padding(bottom = 8.dp)) {
                        AuthNetworkImage(
                            model = vm.attachmentModel(att),
                            vm = vm,
                            contentDescription = att.originalName,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(200.dp)
                        )
                        Row(
                            Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(att.originalName, style = MaterialTheme.typography.bodySmall)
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
                    Text("EDIT PURCHASE", style = MaterialTheme.typography.titleMedium)
                    Spacer(Modifier.height(8.dp))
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
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            OutlinedTextField(qty, { qty = it }, label = { Text("Qty") }, modifier = Modifier.weight(1f))
                            OutlinedTextField(unit, { unit = it }, label = { Text("Unit") }, modifier = Modifier.weight(1f))
                            OutlinedTextField(price, { price = it }, label = { Text("Price ₹") }, modifier = Modifier.weight(1f))
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    OutlinedTextField(
                        value = notes,
                        onValueChange = { notes = it },
                        label = { Text("Notes") },
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(Modifier.height(10.dp))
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
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Save Changes") }
                }
            }
        }
    }
}
