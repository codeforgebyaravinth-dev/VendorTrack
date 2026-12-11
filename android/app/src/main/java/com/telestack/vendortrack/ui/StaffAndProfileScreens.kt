package com.telestack.vendortrack.ui

import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.ArrowBack
import androidx.compose.material.icons.filled.ChevronRight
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
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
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
            Text("STAFF DIRECTORY (${filtered.size})", style = MaterialTheme.typography.titleMedium)
            Button(onClick = { showAdd = true }) { Text("+ Add Staff") }
        }
        Spacer(Modifier.height(8.dp))
        OutlinedTextField(
            value = search,
            onValueChange = { search = it },
            placeholder = { Text("Search staff by name, code, device...") },
            modifier = Modifier.fillMaxWidth(),
            singleLine = true
        )
        Spacer(Modifier.height(8.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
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
                                Text(member.fullName, fontWeight = FontWeight.Bold)
                                Text(
                                    member.designation ?: if (member.isAdmin) "Admin" else "Staff",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = VtColors.Indigo700
                                )
                                Text(
                                    "${member.employeeCode ?: member.email}${member.deviceName?.let { " · $it" } ?: ""}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = VtColors.Slate500
                                )
                            }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (member.isActive) {
                                StatusPill("Active", VtColors.Emerald700, VtColors.Emerald50, VtColors.Emerald700.copy(alpha = 0.4f))
                            } else {
                                StatusPill("Inactive", VtColors.Red700, VtColors.Red50, VtColors.Red700.copy(alpha = 0.4f))
                            }
                            Icon(Icons.Default.ChevronRight, contentDescription = null, tint = VtColors.Slate500)
                        }
                    }
                }
            }
        }
    }

    if (showAdd) {
        AddStaffDialog(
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

@Composable
private fun AddStaffDialog(
    onDismiss: () -> Unit,
    onCreate: (CreateUserRequest) -> Unit
) {
    var fullName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var phone by remember { mutableStateOf("") }
    var employeeCode by remember { mutableStateOf("") }
    var designation by remember { mutableStateOf("") }
    var deviceName by remember { mutableStateOf("") }
    var preset by remember { mutableStateOf("billing") }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Add Staff Member") },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedTextField(fullName, { fullName = it }, label = { Text("Full Name *") }, singleLine = true)
                OutlinedTextField(email, { email = it }, label = { Text("Email *") }, singleLine = true)
                OutlinedTextField(password, { password = it }, label = { Text("Password (min 6) *") }, singleLine = true)
                OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, singleLine = true)
                OutlinedTextField(employeeCode, { employeeCode = it }, label = { Text("Employee Code") }, singleLine = true)
                OutlinedTextField(designation, { designation = it }, label = { Text("Designation") }, singleLine = true)
                OutlinedTextField(deviceName, { deviceName = it }, label = { Text("Assigned Phone / Device") }, singleLine = true)

                Text("Role Preset", style = MaterialTheme.typography.labelMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    FilterChip(selected = preset == "view", onClick = { preset = "view" }, label = { Text("View Only") })
                    FilterChip(selected = preset == "billing", onClick = { preset = "billing" }, label = { Text("Billing") })
                    FilterChip(selected = preset == "admin", onClick = { preset = "admin" }, label = { Text("Admin") })
                }
            }
        },
        confirmButton = {
            Button(
                enabled = fullName.isNotBlank() && email.isNotBlank() && password.length >= 6,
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
            ) { Text("Create") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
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
            OutlinedButton(onClick = onBack) { Text("Back") }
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
                        IconButton(onClick = onBack) { Icon(Icons.Default.ArrowBack, contentDescription = "Back") }
                        StaffAvatarBox(staff.id, staff.fullName, staff.hasPhoto, vm, size = 64.dp, photoVersion = photoVersion)
                        Spacer(Modifier.width(12.dp))
                        Column {
                            Text(staff.fullName, fontWeight = FontWeight.Bold)
                            Text(staff.designation ?: "Staff", color = VtColors.Indigo700, style = MaterialTheme.typography.labelSmall)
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

                Spacer(Modifier.height(10.dp))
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
                Text("PROFILE DETAILS", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(fullName, { fullName = it }, label = { Text("Full Name") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(email, { email = it }, label = { Text("Email") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(code, { code = it }, label = { Text("Employee Code") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(designation, { designation = it }, label = { Text("Designation") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(department, { department = it }, label = { Text("Department") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(deviceName, { deviceName = it }, label = { Text("Assigned Device") }, modifier = Modifier.fillMaxWidth())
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
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Save Profile") }
            }
        }

        item {
            VtCard {
                Text("APP PERMISSIONS", style = MaterialTheme.typography.titleMedium)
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
                toggles.forEach { (label, checked, builder) ->
                    Row(
                        Modifier.fillMaxWidth(),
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
                }
            }
        }

        item {
            VtCard {
                Text("SECURITY & SESSIONS (${staff.refreshTokens.size} active)", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(
                        value = newPwd,
                        onValueChange = { newPwd = it },
                        label = { Text("New Password") },
                        visualTransformation = PasswordVisualTransformation(),
                        modifier = Modifier.weight(1f),
                        singleLine = true
                    )
                    Button(
                        enabled = newPwd.length >= 6,
                        onClick = {
                            vm.resetStaffPassword(staff.id, newPwd)
                            newPwd = ""
                        }
                    ) { Text("Reset") }
                }
                Spacer(Modifier.height(8.dp))
                OutlinedButton(
                    onClick = { vm.revokeStaffSessions(staff.id) { scope.launch { reload() } } },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Force Logout All Devices") }

                if (staff.id != currentUserId) {
                    Spacer(Modifier.height(6.dp))
                    OutlinedButton(
                        onClick = { vm.deleteStaff(staff.id, onBack) },
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = VtColors.Red700),
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("Delete Unused Staff") }
                }
            }
        }
    }
}

@Composable
fun MyProfileScreen(
    vm: VendorTrackViewModel,
    user: UserDto,
    onOpenStaffDirectory: (() -> Unit)?
) {
    var phone by remember(user.id) { mutableStateOf(user.phone ?: "") }
    var address by remember(user.id) { mutableStateOf(user.address ?: "") }
    var emergency by remember(user.id) { mutableStateOf(user.emergencyContact ?: "") }
    var curPwd by remember { mutableStateOf("") }
    var nextPwd by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(VtColors.Canvas)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp)
    ) {
        item {
            VtCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    StaffAvatarBox(user.id, user.fullName, user.hasPhoto, vm, size = 64.dp)
                    Spacer(Modifier.width(12.dp))
                    Column {
                        Text(user.fullName, fontWeight = FontWeight.Bold)
                        Text(user.designation ?: if (user.isAdmin) "Owner / Admin" else "Staff", color = VtColors.Indigo700)
                        Text(user.email, style = MaterialTheme.typography.bodySmall, color = VtColors.Slate500)
                    }
                }
                user.deviceName?.let {
                    Spacer(Modifier.height(8.dp))
                    Text("Assigned Device: $it", style = MaterialTheme.typography.bodySmall)
                }
                if (onOpenStaffDirectory != null) {
                    Spacer(Modifier.height(10.dp))
                    Button(onClick = onOpenStaffDirectory, modifier = Modifier.fillMaxWidth()) {
                        Text("Manage Staff & Permissions")
                    }
                }
            }
        }

        item {
            VtCard {
                Text("MY CONTACT DETAILS", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(phone, { phone = it }, label = { Text("Phone") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(emergency, { emergency = it }, label = { Text("Emergency Contact") }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(address, { address = it }, label = { Text("Address") }, modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = { vm.updateMyProfile(phone, address, emergency) },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Save Details") }
            }
        }

        item {
            VtCard {
                Text("CHANGE PASSWORD", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    curPwd, { curPwd = it },
                    label = { Text("Current Password") },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth()
                )
                OutlinedTextField(
                    nextPwd, { nextPwd = it },
                    label = { Text("New Password (min 6 chars)") },
                    visualTransformation = PasswordVisualTransformation(),
                    modifier = Modifier.fillMaxWidth()
                )
                Spacer(Modifier.height(8.dp))
                Button(
                    enabled = curPwd.isNotBlank() && nextPwd.length >= 6,
                    onClick = {
                        vm.changeMyPassword(curPwd, nextPwd)
                        curPwd = ""
                        nextPwd = ""
                    },
                    modifier = Modifier.fillMaxWidth()
                ) { Text("Update Password") }
            }
        }

        item {
            val isDemo by vm.isDemoMode.collectAsState()
            VtCard {
                if (isDemo) {
                    OutlinedButton(
                        onClick = { vm.resetDemoData() },
                        modifier = Modifier.fillMaxWidth()
                    ) { Text("RESET DEMO DATA") }
                    Spacer(Modifier.height(8.dp))
                }
                OutlinedButton(
                    onClick = { vm.logout() },
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = VtColors.Red700),
                    modifier = Modifier.fillMaxWidth()
                ) { Text("SIGN OUT") }
            }
        }
    }
}
