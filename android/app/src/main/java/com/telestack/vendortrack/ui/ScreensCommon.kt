package com.telestack.vendortrack.ui

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CameraAlt
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.PhotoLibrary
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExposedDropdownMenuBox
import androidx.compose.material3.ExposedDropdownMenuDefaults
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.MenuAnchorType
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import coil.request.ImageRequest
import com.airbnb.lottie.compose.LottieAnimation
import com.airbnb.lottie.compose.LottieCompositionSpec
import com.airbnb.lottie.compose.LottieConstants
import com.airbnb.lottie.compose.animateLottieCompositionAsState
import com.airbnb.lottie.compose.rememberLottieComposition
import com.telestack.vendortrack.ui.theme.VtColors
import kotlin.math.abs

@Composable
fun VtCard(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    containerColor: Color = VtColors.Surface,
    borderColor: Color = VtColors.Border.copy(alpha = 0.85f),
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(18.dp))
            .let { if (onClick != null) it.clickable { onClick() } else it },
        color = containerColor,
        shape = RoundedCornerShape(18.dp),
        border = BorderStroke(0.75.dp, borderColor),
        shadowElevation = 2.dp
    ) {
        Column(modifier = Modifier.padding(16.dp), content = content)
    }
}

@Composable
fun StatusPill(
    text: String,
    fg: Color,
    bg: Color,
    border: Color = fg.copy(alpha = 0.25f)
) {
    Surface(
        color = bg,
        shape = CircleShape,
        border = BorderStroke(0.75.dp, border)
    ) {
        Text(
            text = text.uppercase(),
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.Bold,
            color = fg,
            maxLines = 1,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp)
        )
    }
}

@Composable
fun OrderStatusPill(status: String) {
    when (status) {
        "RECEIVED" -> StatusPill("RECEIVED", VtColors.Emerald700, VtColors.Emerald50)
        "PARTIALLY_RECEIVED" -> StatusPill("PARTIAL", VtColors.Amber700, VtColors.Amber50)
        "CANCELLED" -> StatusPill("CANCELLED", VtColors.Slate500, VtColors.SurfaceAlt, VtColors.Border)
        else -> StatusPill("ORDERED", VtColors.Blue700, VtColors.Blue50)
    }
}

@Composable
fun LottieAssetView(
    assetPath: String,
    modifier: Modifier = Modifier,
    iterations: Int = LottieConstants.IterateForever
) {
    val composition by rememberLottieComposition(LottieCompositionSpec.Asset(assetPath))
    val progress by animateLottieCompositionAsState(
        composition = composition,
        iterations = iterations
    )
    LottieAnimation(
        composition = composition,
        progress = { progress },
        modifier = modifier
    )
}

@Composable
fun EmptyStateCard(
    title: String,
    subtitle: String,
    assetPath: String = "lottie/empty_search.json",
    modifier: Modifier = Modifier
) {
    VtCard(modifier = modifier) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(vertical = 8.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            LottieAssetView(
                assetPath = assetPath,
                modifier = Modifier.size(120.dp)
            )
            Spacer(Modifier.height(6.dp))
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium,
                color = VtColors.Slate900,
                textAlign = TextAlign.Center
            )
            Spacer(Modifier.height(2.dp))
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = VtColors.Slate500,
                textAlign = TextAlign.Center
            )
        }
    }
}

@Composable
fun MonogramBadge(
    label: String,
    size: Dp = 44.dp
) {
    val palette = listOf(
        VtColors.Emerald700 to VtColors.Emerald50,
        VtColors.Indigo700 to VtColors.Indigo50,
        VtColors.Blue700 to VtColors.Blue50,
        VtColors.Amber700 to VtColors.Amber50,
        VtColors.Violet700 to VtColors.Violet50
    )
    val pair = palette[abs(label.hashCode()) % palette.size]
    val initials = label.split(Regex("\\s+"))
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.first().uppercase() }
        .ifBlank { "VT" }

    Box(
        modifier = Modifier
            .size(size)
            .clip(RoundedCornerShape(14.dp))
            .background(pair.second)
            .border(1.dp, pair.first.copy(alpha = 0.2f), RoundedCornerShape(14.dp)),
        contentAlignment = Alignment.Center
    ) {
        Text(
            text = initials,
            color = pair.first,
            fontWeight = FontWeight.ExtraBold,
            style = MaterialTheme.typography.labelLarge
        )
    }
}

@Composable
fun AuthNetworkImage(
    model: Any,
    vm: VendorTrackViewModel,
    contentDescription: String?,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    AsyncImage(
        model = ImageRequest.Builder(context)
            .data(model)
            .crossfade(true)
            .build(),
        imageLoader = vm.imageLoader,
        contentDescription = contentDescription,
        contentScale = ContentScale.Crop,
        modifier = modifier
            .clip(RoundedCornerShape(14.dp))
            .border(0.75.dp, VtColors.Border, RoundedCornerShape(14.dp))
    )
}

@Composable
fun StaffAvatarBox(
    userId: String,
    fullName: String,
    hasPhoto: Boolean,
    vm: VendorTrackViewModel,
    size: Dp = 52.dp,
    photoVersion: Int = 0
) {
    val initials = fullName.split(Regex("\\s+"))
        .filter { it.isNotBlank() }
        .take(2)
        .joinToString("") { it.first().uppercase() }
        .ifBlank { "ST" }

    if (hasPhoto) {
        AuthNetworkImage(
            model = vm.staffPhotoUrl(userId, photoVersion),
            vm = vm,
            contentDescription = fullName,
            modifier = Modifier
                .size(size)
                .clip(CircleShape)
        )
    } else {
        Box(
            modifier = Modifier
                .size(size)
                .clip(CircleShape)
                .background(
                    Brush.linearGradient(
                        listOf(VtColors.HeroEnd, VtColors.HeroStart)
                    )
                ),
            contentAlignment = Alignment.Center
        ) {
            Text(
                text = initials,
                color = Color.White,
                fontWeight = FontWeight.Bold
            )
        }
    }
}

@Composable
fun CameraOrGalleryPicker(
    vm: VendorTrackViewModel,
    selectedUri: Uri?,
    onUriSelected: (Uri?) -> Unit
) {
    var pendingCameraUri by remember { mutableStateOf<Uri?>(null) }

    val galleryLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.GetContent()
    ) { uri -> if (uri != null) onUriSelected(uri) }

    val cameraLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.TakePicture()
    ) { success ->
        if (success && pendingCameraUri != null) {
            onUriSelected(pendingCameraUri)
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            FilledTonalButton(
                onClick = {
                    val uri = vm.createCameraTempUri()
                    pendingCameraUri = uri
                    cameraLauncher.launch(uri)
                },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.CameraAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Camera")
            }
            FilledTonalButton(
                onClick = { galleryLauncher.launch("image/*") },
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.weight(1f)
            ) {
                Icon(Icons.Default.PhotoLibrary, contentDescription = null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(6.dp))
                Text("Gallery")
            }
        }
        if (selectedUri != null) {
            Surface(
                color = VtColors.Emerald50,
                shape = RoundedCornerShape(14.dp),
                border = BorderStroke(1.dp, VtColors.Emerald700.copy(alpha = 0.25f))
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            Icons.Default.CheckCircle,
                            contentDescription = null,
                            tint = VtColors.Emerald700,
                            modifier = Modifier.size(18.dp)
                        )
                        Spacer(Modifier.width(8.dp))
                        Text(
                            text = "Slip / photo ready to save",
                            color = VtColors.Emerald900,
                            style = MaterialTheme.typography.labelLarge
                        )
                    }
                    IconButton(
                        onClick = { onUriSelected(null) },
                        modifier = Modifier.size(28.dp)
                    ) {
                        Icon(Icons.Default.Close, contentDescription = "Clear photo", tint = VtColors.Slate700, modifier = Modifier.size(16.dp))
                    }
                }
            }
        }
    }
}

@Composable
fun vtTextFieldColors() = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = VtColors.Indigo700,
    unfocusedBorderColor = VtColors.Border,
    focusedContainerColor = VtColors.Surface,
    unfocusedContainerColor = VtColors.SurfaceAlt.copy(alpha = 0.45f)
)

@Composable
fun VtSearchBar(
    query: String,
    onQueryChange: (String) -> Unit,
    placeholder: String,
    modifier: Modifier = Modifier
) {
    OutlinedTextField(
        value = query,
        onValueChange = onQueryChange,
        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null, tint = VtColors.Indigo700) },
        trailingIcon = if (query.isNotEmpty()) {
            {
                IconButton(onClick = { onQueryChange("") }) {
                    Icon(Icons.Default.Close, contentDescription = "Clear search", tint = VtColors.Slate500, modifier = Modifier.size(18.dp))
                }
            }
        } else null,
        placeholder = { Text(placeholder, color = VtColors.Slate500) },
        shape = RoundedCornerShape(50),
        colors = OutlinedTextFieldDefaults.colors(
            focusedBorderColor = VtColors.Indigo700,
            unfocusedBorderColor = VtColors.Border,
            focusedContainerColor = VtColors.Surface,
            unfocusedContainerColor = VtColors.Surface
        ),
        modifier = modifier.fillMaxWidth(),
        singleLine = true
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun <T> SimpleDropdown(
    label: String,
    items: List<T>,
    selectedLabel: String,
    itemLabel: (T) -> String,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier
) {
    var expanded by remember { mutableStateOf(false) }
    ExposedDropdownMenuBox(
        expanded = expanded,
        onExpandedChange = { expanded = !expanded },
        modifier = modifier
    ) {
        OutlinedTextField(
            value = selectedLabel,
            onValueChange = {},
            readOnly = true,
            label = { Text(label) },
            shape = RoundedCornerShape(14.dp),
            colors = vtTextFieldColors(),
            trailingIcon = { ExposedDropdownMenuDefaults.TrailingIcon(expanded = expanded) },
            modifier = Modifier
                .menuAnchor(MenuAnchorType.PrimaryNotEditable, enabled = true)
                .fillMaxWidth()
        )
        ExposedDropdownMenu(expanded = expanded, onDismissRequest = { expanded = false }) {
            items.forEach { item ->
                DropdownMenuItem(
                    text = { Text(itemLabel(item)) },
                    onClick = {
                        onSelect(item)
                        expanded = false
                    }
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GlobalSearchBottomSheet(
    vm: VendorTrackViewModel,
    onDismiss: () -> Unit,
    onOpenProduct: (String) -> Unit,
    onOpenVendor: (String) -> Unit,
    onOpenPurchase: (String) -> Unit,
    onOpenOrder: (String) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var query by remember { mutableStateOf("") }
    var results by remember { mutableStateOf(com.telestack.vendortrack.data.remote.GlobalSearchDto()) }

    LaunchedEffect(query) {
        if (query.isBlank()) {
            results = com.telestack.vendortrack.data.remote.GlobalSearchDto()
        } else {
            kotlinx.coroutines.delay(180)
            results = vm.globalSearch(query)
        }
    }

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        containerColor = VtColors.Surface,
        shape = RoundedCornerShape(topStart = 24.dp, topEnd = 24.dp)
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp)
                .padding(bottom = 24.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text("Quick Global Search", style = MaterialTheme.typography.titleLarge)
            VtSearchBar(
                query = query,
                onQueryChange = { query = it },
                placeholder = "Search items, vendors, #bill, #order..."
            )
            LazyColumn(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(360.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                if (results.products.isNotEmpty()) {
                    item { Text("ITEMS & LATEST RATES", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
                    items(results.products, key = { "p-${it.id}" }) { p ->
                        VtCard(onClick = { onOpenProduct(p.id) }) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(p.name, fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                Text(
                                    p.latestPrice?.let { "₹%.2f/%s".format(it, p.latestUnit ?: p.unit) } ?: "No rate",
                                    fontWeight = FontWeight.Bold,
                                    color = VtColors.Emerald700
                                )
                            }
                        }
                    }
                }
                if (results.vendors.isNotEmpty()) {
                    item { Text("VENDORS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
                    items(results.vendors, key = { "v-${it.id}" }) { v ->
                        VtCard(onClick = { onOpenVendor(v.id) }) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Text(v.name, fontWeight = FontWeight.SemiBold)
                                Text(v.phone ?: "Vendor", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                            }
                        }
                    }
                }
                if (results.purchases.isNotEmpty()) {
                    item { Text("PURCHASES & BILLS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
                    items(results.purchases, key = { "pu-${it.id}" }) { pu ->
                        VtCard(onClick = { onOpenPurchase(pu.id) }) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Column(Modifier.weight(1f)) {
                                    Text(pu.product?.name ?: "Photo Slip", fontWeight = FontWeight.SemiBold)
                                    Text("${pu.vendor?.name ?: "-"} ${pu.billNumber?.let { "· #$it" } ?: ""}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                                }
                                Text(pu.unitPrice?.let { "₹%.2f".format(it) } ?: pu.purchaseDate.take(10), fontWeight = FontWeight.Bold, color = VtColors.Indigo700)
                            }
                        }
                    }
                }
                if (results.orders.isNotEmpty()) {
                    item { Text("ORDERS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500) }
                    items(results.orders, key = { "o-${it.id}" }) { o ->
                        VtCard(onClick = { onOpenOrder(o.id) }) {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                Column(Modifier.weight(1f)) {
                                    Text(o.orderNumber, fontWeight = FontWeight.SemiBold)
                                    Text(o.vendor?.name ?: "-", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                                }
                                OrderStatusPill(o.status)
                            }
                        }
                    }
                }
                if (query.isNotBlank() && results.products.isEmpty() && results.vendors.isEmpty() && results.purchases.isEmpty() && results.orders.isEmpty()) {
                    item { EmptyStateCard("No Results", "Try another keyword or type # to browse.") }
                }
            }
        }
    }
}
