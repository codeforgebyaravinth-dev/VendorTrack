package com.telestack.vendortrack.ui

import android.net.Uri
import androidx.compose.foundation.background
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Add
import androidx.compose.material.icons.filled.ChevronRight
import androidx.compose.material.icons.filled.Group
import androidx.compose.material.icons.filled.RestartAlt
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.ExtendedFloatingActionButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.telestack.vendortrack.data.remote.CreateUserRequest
import com.telestack.vendortrack.data.remote.StaffDetailDto
import com.telestack.vendortrack.data.remote.UpdateUserRequest
import com.telestack.vendortrack.data.remote.UserDto
import com.telestack.vendortrack.ui.theme.VtColors
import kotlinx.coroutines.launch

@Composable
fun StaffDirectoryScreen(
    vm: VendorTrackViewModel,
    onBack: () -> Unit,
    onOpenStaff: (String) -> Unit
) {
    val staffList by vm.adminUsers.collectAsState()
    var search by remember { mutableStateOf("") }
    var showAdd by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) { vm.loadUsers() }

    val filtered = staffList.filter { u ->
        search.isBlank() || listOfNotNull(u.fullName, u.email, u.phone, u.employeeCode, u.designation, u.deviceName)
            .any { it.contains(search, ignoreCase = true) }
    }

    Scaffold(
        containerColor = VtColors.Canvas,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        floatingActionButton = {
            ExtendedFloatingActionButton(
                onClick = { showAdd = true },
                containerColor = VtColors.Indigo700,
                contentColor = Color.White,
                shape = RoundedCornerShape(16.dp),
                icon = { Icon(Icons.Default.Add, contentDescription = null) },
                text = { Text("Add Staff", fontWeight = FontWeight.Bold) }
            )
        }
    ) { fabPad ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(fabPad)
                .padding(horizontal = 16.dp)
        ) {
            Spacer(Modifier.height(10.dp))
            Row(verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) {
                    Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                }
                Column {
                    Text("Team & Staff (${filtered.size})", style = MaterialTheme.typography.titleLarge)
                    Text("Control access across phones", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                }
            }
            Spacer(Modifier.height(8.dp))
            VtSearchBar(
                query = search,
                onQueryChange = { search = it },
                placeholder = "Search name, code, phone..."
            )
            Spacer(Modifier.height(10.dp))

            if (filtered.isEmpty()) {
                EmptyStateCard("No Staff Found", "Tap + Add Staff to invite a team member.")
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(10.dp),
                    contentPadding = PaddingValues(bottom = 84.dp)
                ) {
                    items(filtered, key = { it.id }) { member ->
                        VtCard(onClick = { onOpenStaff(member.id) }) {
                            Row(
                                Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    modifier = Modifier.weight(1f)
                                ) {
                                    StaffAvatarBox(
                                        userId = member.id,
                                        fullName = member.fullName,
                                        hasPhoto = member.hasPhoto,
                                        vm = vm
                                    )
                                    Spacer(Modifier.width(12.dp))
                                    Column {
                                        Text(member.fullName, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                        Text(
                                            member.designation ?: if (member.isAdmin) "Admin" else "Staff",
                                            style = MaterialTheme.typography.labelSmall,
                                            color = VtColors.Indigo700,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                        Text(
                                            "${member.employeeCode ?: member.email}${member.deviceName?.let { " · $it" } ?: ""}",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = VtColors.Slate500,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis
                                        )
                                    }
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    if (member.isActive) {
                                        StatusPill("Active", VtColors.Emerald700, VtColors.Emerald50)
                                    } else {
                                        StatusPill("Inactive", VtColors.Red700, VtColors.Red50)
                                    }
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

    if (showAdd) {
        AddStaffBottomSheet(
            onDismiss = { showAdd = false },
            onCreate = { req ->
                vm.createStaff(req) { created ->
                    showAdd = false
                    onOpenStaff(created.id)
                }
            }
        )
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun AddStaffBottomSheet(
    onDismiss: () -> Unit,
    onCreate: (CreateUserRequest) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var employeeCode by remember { mutableStateOf("") }
    var designation by remember { mutableStateOf("") }
    var deviceName by remember { mutableStateOf("") }
    var preset by remember { mutableStateOf("billing") }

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
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text("Add Team Member", style = MaterialTheme.typography.titleLarge)
            OutlinedTextField(fullName, { fullName = it }, label = { Text("Full Name *") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth(), singleLine = true)
            OutlinedTextField(email, { email = it }, label = { Text("Email *") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth(), singleLine = true)
            OutlinedTextField(password, { password = it }, label = { Text("Password (min 6) *") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth(), singleLine = true)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f), singleLine = true)
                OutlinedTextField(employeeCode, { employeeCode = it }, label = { Text("Emp Code") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.weight(1f), singleLine = true)
            }
            OutlinedTextField(designation, { designation = it }, label = { Text("Designation") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth(), singleLine = true)
            OutlinedTextField(deviceName, { deviceName = it }, label = { Text("Assigned Phone / Device") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth(), singleLine = true)

            Text("Role Preset", style = MaterialTheme.typography.labelLarge)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                FilterChip(selected = preset == "view", onClick = { preset = "view" }, shape = CircleShape, label = { Text("View Only") })
                FilterChip(selected = preset == "billing", onClick = { preset = "billing" }, shape = CircleShape, label = { Text("Billing") })
                FilterChip(selected = preset == "admin", onClick = { preset = "admin" }, shape = CircleShape, label = { Text("Admin") })
            }

            Spacer(Modifier.height(4.dp))
            Button(
                enabled = fullName.isNotBlank() && email.isNotBlank() && password.length >= 6,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().height(50.dp),
                onClick = {
                    val isAdmin = preset == "admin"
                    val isBilling = preset == "billing"
                    onCreate(
                        CreateUserRequest(
                            email = email.trim(),
                            fullName = fullName.trim(),
                            password = password,
                            phone = phone.takeIf { it.isNotBlank() },
                            employeeCode = employeeCode.takeIf { it.isNotBlank() },
                            designation = designation.takeIf { it.isNotBlank() },
                            deviceName = deviceName.takeIf { it.isNotBlank() },
                            isAdmin = isAdmin,
                            canView = true,
                            canCreatePurchase = isAdmin || isBilling,
                            canEditPurchase = isAdmin,
                            canDeletePurchase = isAdmin,
                            canCreateOrder = isAdmin || isBilling,
                            canReceiveOrder = isAdmin || isBilling,
                            canManageCatalog = isAdmin,
                            canExport = isAdmin || isBilling,
                            canBulkImport = isAdmin
                        )
                    )
                }
            ) { Text("Create Staff Member", fontWeight = FontWeight.Bold) }
        }
    }
}

@Composable
fun StaffDetailScreen(
    staffId: String,
    currentUserId: String,
    vm: VendorTrackViewModel,
    onBack: () -> Unit
) {
    val scope = rememberCoroutineScope()
    var detail by remember { mutableStateOf<StaffDetailDto?>(null) }
    var photoVersion by remember { mutableIntStateOf(0) }

    suspend fun reload() {
        detail = vm.fetchStaffDetail(staffId)
    }

    LaunchedEffect(staffId) { reload() }

    val staff = detail
    if (staff == null) {
        Column(Modifier.fillMaxSize().padding(16.dp)) {
            OutlinedButton(onClick = onBack, shape = RoundedCornerShape(14.dp)) { Text("Back") }
            Spacer(Modifier.height(12.dp))
            Text("Loading staff details...")
        }
        return
    }

    var fullName by remember(staff.id, staff.fullName) { mutableStateOf(staff.fullName) }
    var email by remember(staff.id, staff.email) { mutableStateOf(staff.email) }
    var phone by remember(staff.id, staff.phone) { mutableStateOf(staff.phone ?: "") }
    var code by remember(staff.id, staff.employeeCode) { mutableStateOf(staff.employeeCode ?: "") }
    var designation by remember(staff.id, staff.designation) { mutableStateOf(staff.designation ?: "") }
    var department by remember(staff.id, staff.department) { mutableStateOf(staff.department ?: "") }
    var deviceName by remember(staff.id, staff.deviceName) { mutableStateOf(staff.deviceName ?: "") }
    var newPwd by remember { mutableStateOf("") }
    var pickedPhoto by remember { mutableStateOf<Uri?>(null) }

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
                        IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back") }
                        StaffAvatarBox(staff.id, staff.fullName, staff.hasPhoto, vm, size = 60.dp, photoVersion = photoVersion)
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(staff.fullName, style = MaterialTheme.typography.titleMedium)
                            Text(staff.designation ?: "Staff", color = VtColors.Emerald700, style = MaterialTheme.typography.labelSmall)
                            Text(staff.email, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                        }
                    }
                    Switch(
                        checked = staff.isActive,
                        onCheckedChange = { next ->
                            vm.updateStaff(staff.id, UpdateUserRequest(isActive = next)) {
                                scope.launch { reload() }
                            }
                        }
                    )
                }

                Spacer(Modifier.height(12.dp))
                CameraOrGalleryPicker(
                    vm = vm,
                    selectedUri = pickedPhoto,
                    onUriSelected = { uri ->
                        if (uri != null) {
                            vm.uploadStaffPhoto(staff.id, uri) {
                                photoVersion++
                                scope.launch { reload() }
                            }
                        }
                    }
                )
                if (staff.hasPhoto) {
                    TextButton(onClick = {
                        vm.removeStaffPhoto(staff.id) {
                            photoVersion++
                            scope.launch { reload() }
                        }
                    }) { Text("Remove Photo", color = VtColors.Red700) }
                }
            }
        }

        item {
            VtCard {
                Text("PROFILE DETAILS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(fullName, { fullName = it }, label = { Text("Full Name") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(email, { email = it }, label = { Text("Email") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(code, { code = it }, label = { Text("Employee Code") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(designation, { designation = it }, label = { Text("Designation") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(department, { department = it }, label = { Text("Department") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(deviceName, { deviceName = it }, label = { Text("Assigned Device") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = {
                        vm.updateStaff(
                            staff.id,
                            UpdateUserRequest(
                                fullName = fullName,
                                email = email,
                                phone = phone,
                                employeeCode = code,
                                designation = designation,
                                department = department,
                                deviceName = deviceName
                            )
                        ) { scope.launch { reload() } }
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Save Profile") }
            }
        }

        item {
            VtCard {
                Text("APP PERMISSIONS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(6.dp))
                val toggles = listOf(
                    Triple("View Records", staff.canView) { v: Boolean -> UpdateUserRequest(canView = v) },
                    Triple("Add Purchase", staff.canCreatePurchase) { v: Boolean -> UpdateUserRequest(canCreatePurchase = v) },
                    Triple("Edit Purchase", staff.canEditPurchase) { v: Boolean -> UpdateUserRequest(canEditPurchase = v) },
                    Triple("Delete Purchase", staff.canDeletePurchase) { v: Boolean -> UpdateUserRequest(canDeletePurchase = v) },
                    Triple("Create Order", staff.canCreateOrder) { v: Boolean -> UpdateUserRequest(canCreateOrder = v) },
                    Triple("Receive Order", staff.canReceiveOrder) { v: Boolean -> UpdateUserRequest(canReceiveOrder = v) },
                    Triple("Vendors & Items", staff.canManageCatalog) { v: Boolean -> UpdateUserRequest(canManageCatalog = v) },
                    Triple("Export Reports", staff.canExport) { v: Boolean -> UpdateUserRequest(canExport = v) },
                    Triple("Admin Access", staff.isAdmin) { v: Boolean -> UpdateUserRequest(isAdmin = v) }
                )
                toggles.forEachIndexed { idx, (label, checked, builder) ->
                    Row(
                        Modifier.fillMaxWidth().padding(vertical = 2.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(label)
                        Switch(
                            checked = checked,
                            onCheckedChange = { next ->
                                vm.updateStaff(staff.id, builder(next)) { scope.launch { reload() } }
                            }
                        )
                    }
                    if (idx < toggles.lastIndex) {
                        HorizontalDivider(color = VtColors.Border.copy(alpha = 0.5f))
                    }
                }
            }
        }

        item {
            VtCard {
                Text("SECURITY & SESSIONS (${staff.refreshTokens.size} active)", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = newPwd,
                        onValueChange = { newPwd = it },
                        label = { Text("New Password") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.weight(1f),
                        singleLine = true
                    )
                    Button(
                        enabled = newPwd.length >= 6,
                        shape = RoundedCornerShape(14.dp),
                        onClick = {
                            vm.resetStaffPassword(staff.id, newPwd)
                            newPwd = ""
                        }
                    ) { Text("Reset") }
                }
                Spacer(Modifier.height(10.dp))
                OutlinedButton(
                    onClick = { vm.revokeStaffSessions(staff.id) { scope.launch { reload() } } },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Force Logout All Devices") }

                if (staff.id != currentUserId) {
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = { vm.deleteStaff(staff.id, onBack) },
                        shape = RoundedCornerShape(14.dp),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = VtColors.Red700),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Delete Staff Member") }
                }
            }
        }
    }
}

@Composable
fun MyProfileScreen(
    vm: VendorTrackViewModel,
    user: UserDto,
    onOpenStaffDirectory: (() -> Unit)?,
    onOpenAuditAndTrash: (() -> Unit)? = null
) {
    var phone by remember(user.id) { mutableStateOf(user.phone ?: "") }
    var address by remember(user.id) { mutableStateOf(user.address ?: "") }
    var emergency by remember(user.id) { mutableStateOf(user.emergencyContact ?: "") }
    var curPwd by remember { mutableStateOf("") }
    var nextPwd by remember { mutableStateOf("") }
    val isDemo by vm.isDemoMode.collectAsState()

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            VtCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    StaffAvatarBox(user.id, user.fullName, user.hasPhoto, vm, size = 64.dp)
                    Spacer(Modifier.width(14.dp))
                    Column {
                        Text(user.fullName, style = MaterialTheme.typography.titleLarge)
                        Text(user.designation ?: if (user.isAdmin) "Owner / Admin" else "Staff", color = VtColors.Indigo700, fontWeight = FontWeight.SemiBold)
                        Text(user.email, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                }
                user.deviceName?.let {
                    Spacer(Modifier.height(10.dp))
                    StatusPill("Device: $it", VtColors.Slate700, VtColors.SurfaceAlt, VtColors.Border)
                }
                if (onOpenStaffDirectory != null) {
                    Spacer(Modifier.height(12.dp))
                    Button(
                        onClick = onOpenStaffDirectory,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(48.dp)
                    ) {
                        Icon(Icons.Default.Group, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(8.dp))
                        Text("Manage Staff & Permissions", fontWeight = FontWeight.Bold)
                    }
                }
                if (onOpenAuditAndTrash != null) {
                    Spacer(Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = onOpenAuditAndTrash,
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Text("Activity Log & Recycle Bin", fontWeight = FontWeight.SemiBold)
                    }
                }
            }
        }

        item {
            VtCard {
                Text("MY CONTACT DETAILS", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(emergency, { emergency = it }, label = { Text("Emergency Contact") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(address, { address = it }, label = { Text("Address") }, shape = RoundedCornerShape(14.dp), colors = vtTextFieldColors(), modifier = Modifier.fillMaxWidth())
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    onClick = { vm.updateMyProfile(phone, address, emergency) },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Save Details") }
            }
        }

        item {
            VtCard {
                Text("CHANGE PASSWORD", style = MaterialTheme.typography.labelLarge, color = VtColors.Slate500)
                Spacer(Modifier.height(8.dp))
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        curPwd, { curPwd = it },
                        label = { Text("Current Password") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        nextPwd, { nextPwd = it },
                        label = { Text("New Password (min 6 chars)") },
                        shape = RoundedCornerShape(14.dp),
                        colors = vtTextFieldColors(),
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                Spacer(Modifier.height(10.dp))
                Button(
                    enabled = curPwd.isNotBlank() && nextPwd.length >= 6,
                    onClick = {
                        vm.changeMyPassword(curPwd, nextPwd)
                        curPwd = ""
                        nextPwd = ""
                    },
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Update Password") }
            }
        }

        item {
            VtCard {
                if (isDemo) {
                    OutlinedButton(
                        onClick = { vm.resetDemoData() },
                        shape = RoundedCornerShape(14.dp),
                        modifier = Modifier.fillMaxWidth().height(46.dp)
                    ) {
                        Icon(Icons.Default.RestartAlt, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("Reset Demo Data")
                    }
                    Spacer(Modifier.height(8.dp))
                }
                OutlinedButton(
                    onClick = { vm.logout() },
                    shape = RoundedCornerShape(14.dp),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = VtColors.Red700),
                    modifier = Modifier.fillMaxWidth().height(46.dp)
                ) { Text("Sign Out", fontWeight = FontWeight.Bold) }
            }
        }
    }
}

@Composable
fun AuditAndTrashScreen(
    vm: VendorTrackViewModel,
    onBack: () -> Unit
) {
    val auditLogs by vm.auditLogs.collectAsState()
    val trashData by vm.trashData.collectAsState()
    var tab by remember { mutableIntStateOf(0) } // 0 = Activity Log, 1 = Recycle Bin

    LaunchedEffect(Unit) { vm.loadAuditAndTrash() }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .padding(horizontal = 16.dp)
    ) {
        Spacer(Modifier.height(10.dp))
        Row(verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) {
                Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
            }
            Column {
                Text("Activity & Recycle Bin", style = MaterialTheme.typography.titleLarge)
                Text("Audit staff edits & restore deleted items", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
            }
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            FilterChip(
                selected = tab == 0,
                onClick = { tab = 0 },
                shape = CircleShape,
                label = { Text("Activity Log (${auditLogs.size})") }
            )
            FilterChip(
                selected = tab == 1,
                onClick = { tab = 1 },
                shape = CircleShape,
                label = { Text("Recycle Bin") }
            )
        }
        Spacer(Modifier.height(10.dp))

        if (tab == 0) {
            if (auditLogs.isEmpty()) {
                EmptyStateCard("No Activity Yet", "Staff & admin changes appear here automatically.")
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 24.dp)
                ) {
                    items(auditLogs, key = { it.id }) { log ->
                        VtCard {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                                StatusPill("${log.entityType} · ${log.action}", VtColors.Indigo700, VtColors.Indigo50)
                                Text(log.createdAt.take(10), style = MaterialTheme.typography.labelSmall, color = VtColors.Slate500)
                            }
                            Spacer(Modifier.height(6.dp))
                            Text(log.summary, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                            Text("By ${log.actor?.fullName ?: "System"}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                        }
                    }
                }
            }
        } else {
            val t = trashData
            val emptyTrash = t == null || (t.purchases.isEmpty() && t.orders.isEmpty() && t.vendors.isEmpty() && t.products.isEmpty())
            if (emptyTrash) {
                EmptyStateCard("Recycle Bin Empty", "Deleted bills, orders, vendors, or items can be restored here.")
            } else {
                LazyColumn(
                    verticalArrangement = Arrangement.spacedBy(8.dp),
                    contentPadding = PaddingValues(bottom = 24.dp)
                ) {
                    items(t!!.purchases, key = { "tp-${it.id}" }) { p ->
                        VtCard {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text("[Purchase] ${p.product?.name ?: "Photo Slip"}", fontWeight = FontWeight.SemiBold)
                                    Text("${p.vendor?.name ?: "-"} ${p.billNumber?.let { "· #$it" } ?: ""}", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                                }
                                TextButton(onClick = { vm.restoreTrashItem("PURCHASE", p.id) }) { Text("Restore") }
                            }
                        }
                    }
                    items(t.orders, key = { "to-${it.id}" }) { o ->
                        VtCard {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text("[Order] ${o.orderNumber}", fontWeight = FontWeight.SemiBold)
                                    Text(o.vendor?.name ?: "-", style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                                }
                                TextButton(onClick = { vm.restoreTrashItem("ORDER", o.id) }) { Text("Restore") }
                            }
                        }
                    }
                    items(t.vendors, key = { "tv-${it.id}" }) { v ->
                        VtCard {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("[Vendor] ${v.name}", fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                TextButton(onClick = { vm.restoreTrashItem("VENDOR", v.id) }) { Text("Restore") }
                            }
                        }
                    }
                    items(t.products, key = { "tpr-${it.id}" }) { pr ->
                        VtCard {
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                                Text("[Item] ${pr.name}", fontWeight = FontWeight.SemiBold, modifier = Modifier.weight(1f))
                                TextButton(onClick = { vm.restoreTrashItem("PRODUCT", pr.id) }) { Text("Restore") }
                            }
                        }
                    }
                }
            }
        }
    }
}
