package com.telestack.vendortrack.data.local

import com.telestack.vendortrack.data.remote.RefreshSessionDto
import com.telestack.vendortrack.data.remote.StaffDetailDto
import com.telestack.vendortrack.data.remote.UserCountsDto
import com.telestack.vendortrack.data.remote.UserDto
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

object DemoSeeder {
    val demoAdminUser = UserDto(
        id = "demo-user-1",
        email = "puneet@vendortrack.demo",
        fullName = "Puneet Admin (Demo)",
        phone = "9876543210",
        employeeCode = "EMP-001",
        designation = "Owner / Administrator",
        department = "Management",
        deviceName = "Owner Phone",
        address = "Main Market Billing Counter",
        isActive = true,
        isAdmin = true,
        canView = true,
        canCreatePurchase = true,
        canEditPurchase = true,
        canDeletePurchase = true,
        canCreateOrder = true,
        canReceiveOrder = true,
        canManageCatalog = true,
        canExport = true,
        canBulkImport = true,
        _count = UserCountsDto(purchasesCreated = 14, ordersCreated = 4, receiptsCreated = 2)
    )

    fun initialDemoStaff(): List<StaffDetailDto> = listOf(
        StaffDetailDto(
            id = "demo-user-1",
            email = "puneet@vendortrack.demo",
            fullName = "Puneet Admin (Demo)",
            phone = "9876543210",
            employeeCode = "EMP-001",
            designation = "Owner / Administrator",
            department = "Management",
            deviceName = "Owner Phone",
            isActive = true,
            isAdmin = true,
            _count = UserCountsDto(14, 4, 2),
            refreshTokens = listOf(RefreshSessionDto("s1", "Owner Android", "2026-12-10", "2027-01-10"))
        ),
        StaffDetailDto(
            id = "demo-user-2",
            email = "rahul@vendortrack.demo",
            fullName = "Rahul Sharma",
            phone = "9876500011",
            employeeCode = "EMP-002",
            designation = "Billing Counter Executive",
            department = "Billing",
            deviceName = "Redmi Note 13 (Counter 1)",
            isActive = true,
            isAdmin = false,
            canEditPurchase = false,
            canDeletePurchase = false,
            canManageCatalog = false,
            _count = UserCountsDto(8, 2, 3),
            refreshTokens = listOf(RefreshSessionDto("s2", "Redmi Note 13", "2026-12-09", "2027-01-09"))
        ),
        StaffDetailDto(
            id = "demo-user-3",
            email = "amit@vendortrack.demo",
            fullName = "Amit Verma",
            phone = "9876500022",
            employeeCode = "EMP-003",
            designation = "Store Supervisor",
            department = "Warehouse",
            deviceName = "Samsung A54 (Godown)",
            isActive = true,
            isAdmin = false,
            canEditPurchase = true,
            canManageCatalog = true,
            _count = UserCountsDto(5, 3, 4),
            refreshTokens = listOf(RefreshSessionDto("s3", "Samsung A54", "2026-12-08", "2027-01-08"))
        ),
        StaffDetailDto(
            id = "demo-user-4",
            email = "suresh@vendortrack.demo",
            fullName = "Suresh Kumar",
            phone = "9876500033",
            employeeCode = "EMP-004",
            designation = "Delivery Receiver",
            department = "Warehouse",
            deviceName = "Vivo Y200 (Gate)",
            isActive = true,
            isAdmin = false,
            canCreatePurchase = false,
            canCreateOrder = false,
            canManageCatalog = false,
            canExport = false,
            _count = UserCountsDto(0, 0, 7)
        ),
        StaffDetailDto(
            id = "demo-user-5",
            email = "deepak@vendortrack.demo",
            fullName = "Deepak Gupta",
            phone = "9876500044",
            employeeCode = "EMP-005",
            designation = "Field Buyer",
            department = "Procurement",
            deviceName = "OnePlus Nord",
            isActive = true,
            isAdmin = false,
            _count = UserCountsDto(11, 2, 1)
        ),
        StaffDetailDto(
            id = "demo-user-6",
            email = "vikas@vendortrack.demo",
            fullName = "Vikas Patel",
            phone = "9876500055",
            employeeCode = "EMP-006",
            designation = "Trainee Staff",
            department = "Billing",
            deviceName = "Realme 12",
            isActive = false,
            isAdmin = false,
            canCreatePurchase = false,
            canCreateOrder = false,
            canReceiveOrder = false,
            canManageCatalog = false,
            canExport = false
        )
    )

    suspend fun seedAll(db: VendorTrackDatabase, resetExisting: Boolean = false) =
        withContext(Dispatchers.IO) {
            if (resetExisting) {
                db.clearAllTables()
            }

            val ts = "2026-12-10T10:00:00Z"

            val vendors = listOf(
                VendorEntity("v-01", "Agarwal Gurwali Traders", "9811001101", "agarwal@demo.in", "Grain Market Lane 4", "07AAACA1111A1Z1", "Gur & Sugar specialist", true, null, ts),
                VendorEntity("v-02", "Alpha Building Supplies", "9811001102", "alpha@demo.in", "Main Market Road", "07AAACB2222B1Z2", "Steel & hardware", true, null, ts),
                VendorEntity("v-03", "Bharat Cement & Hardware", "9811001103", "bharat@demo.in", "Industrial Area Phase 1", "07AAACC3333C1Z3", "Bulk cement dealer", true, null, ts),
                VendorEntity("v-04", "Delhi Dry Fruits Co.", "9811001104", "delhidry@demo.in", "Khari Baoli", "07AAACD4444D1Z4", "Almonds, cashews, walnuts", true, null, ts),
                VendorEntity("v-05", "Ganesh Spices & Masala", "9811001105", "ganesh@demo.in", "Spice Mandi Shop 12", "07AAACE5555E1Z5", "Whole spices", true, null, ts),
                VendorEntity("v-06", "Jain Packaging & Boxes", "9811001106", null, "Station Road", null, "Boxes & pouches", true, null, ts),
                VendorEntity("v-07", "Kisan Grain Wholesale", "9811001107", null, "New Mandi Yard", null, "Poha, makki, sabudana", true, null, ts),
                VendorEntity("v-08", "M R Tandon & Sons", "9811001108", "tandon@demo.in", "Old Bazaar", null, "Pure kesar & premium items (+2% CD)", true, null, ts),
                VendorEntity("v-09", "Manish Kirana Mart", "9811001109", null, "Subzi Mandi Chowk", null, "Anardana, makhana, sarso", true, null, ts),
                VendorEntity("v-10", "Manu Sareen Distributors", "9811001110", null, "Clock Tower Road", null, "Ajanta food colours", true, null, ts),
                VendorEntity("v-11", "Metro Wholesale Traders", "9811001111", null, "Ring Road", null, "General kirana wholesale", true, null, ts),
                VendorEntity("v-12", "Rama Trading Company", "9811001112", null, "Gandhi Nagar", null, "Methre & popcorn makki", true, null, ts),
                VendorEntity("v-13", "Shree Ram Enterprises", "9811001113", "shreeram@demo.in", "Sadar Bazaar", "07AAACR1313R1Z9", "Primary karyana supplier", true, null, ts),
                VendorEntity("v-14", "Sonu Dry Fruits & Spices", "9811001114", "sonu@demo.in", "Central Mandi", "07AAACS1414S1Z0", "Dry fruits & jeera", true, null, ts)
            )
            db.vendorDao().upsertAll(vendors)

            val products = listOf(
                ProductEntity("p-01", "Ajanta Colour 10 gms", "AJ-10", "box", "Ajanta", 100.0, "box", "2026-12-05", "v-10", "Manu Sareen Distributors", "100/- per box", null, ts),
                ProductEntity("p-02", "Ajwain", "AJW-01", "kg", null, 210.0, "kg", "2026-06-30", "v-14", "Sonu Dry Fruits & Spices", null, null, ts),
                ProductEntity("p-03", "Akhrot Giri", "AKH-01", "kg", "Chille", 1380.0, "kg", "2026-06-30", "v-14", "Sonu Dry Fruits & Spices", null, null, ts),
                ProductEntity("p-04", "Badam Giri Moti", "BAD-M", "kg", "Kohinoor", 865.0, "kg", "2026-06-30", "v-14", "Sonu Dry Fruits & Spices", null, null, ts),
                ProductEntity("p-05", "Badam Giri Pashori (Chotti)", "BAD-P", "kg", "Tohfa", 1035.0, "kg", "2026-07-18", "v-14", "Sonu Dry Fruits & Spices", null, null, ts),
                ProductEntity("p-06", "Bhim Seni Kapoor", "KAP-01", "kg", "Pine", 1390.0, "kg", "2026-06-30", "v-14", "Sonu Dry Fruits & Spices", null, null, ts),
                ProductEntity("p-07", "Cement 50kg Bag", "CEM-50", "bag", "UltraTech", 385.0, "bag", "2026-12-10", "v-03", "Bharat Cement & Hardware", "Standard 50kg OPC/PPC", null, ts),
                ProductEntity("p-08", "Elachi Chotti", "ELA-C", "kg", "Aladin", 3750.0, "kg", "2026-06-20", "v-13", "Shree Ram Enterprises", null, null, ts),
                ProductEntity("p-09", "Giri Bura 25kg", "GIR-25", "kg", null, 214.0, "kg", "2026-07-18", "v-14", "Sonu Dry Fruits & Spices", "5350/- (25KG bag)", null, ts),
                ProductEntity("p-10", "Imli 1kg", "IML-1", "kg", "Vishal", 62.0, "kg", "2026-06-20", "v-13", "Shree Ram Enterprises", null, null, ts),
                ProductEntity("p-11", "Javitari", "JAV-01", "kg", null, 2400.0, "kg", "2026-02-14", "v-14", "Sonu Dry Fruits & Spices", "Range 2300-2400/kg", null, ts),
                ProductEntity("p-12", "Jeera", "JEE-01", "kg", null, 255.0, "kg", "2026-06-30", "v-14", "Sonu Dry Fruits & Spices", null, null, ts),
                ProductEntity("p-13", "Kaju 4 Piece", "KAJ-4", "kg", null, 750.0, "kg", "2026-06-20", "v-13", "Shree Ram Enterprises", null, null, ts),
                ProductEntity("p-14", "Kesar (Pure)", "KES-1", "gm", null, 165.0, "gm", "2026-12-08", "v-08", "M R Tandon & Sons", "165/- 1gm +2% CD", null, ts),
                ProductEntity("p-15", "Pista Roasted", "PIS-R", "kg", "Crete", 1350.0, "kg", "2026-06-30", "v-14", "Sonu Dry Fruits & Spices", null, null, ts),
                ProductEntity("p-16", "TMT Steel Bar 12mm", "TMT-12", "pcs", "Tata Tiscon", 640.0, "pcs", "2026-12-09", "v-02", "Alpha Building Supplies", null, null, ts)
            )
            db.productDao().upsertAll(products)

            val purchases = listOf(
                PurchaseEntity("pur-01", "ITEM_WISE", "PURCHASE", "INV-401", "v-03", "Bharat Cement & Hardware", "p-07", "Cement 50kg Bag", "UltraTech", 50.0, "bag", 385.0, 19250.0, "2026-12-10", "Morning godown delivery", "Puneet Admin (Demo)", 0, null, false, null, ts),
                PurchaseEntity("pur-02", "ITEM_WISE", "PURCHASE", "INV-398", "v-02", "Alpha Building Supplies", "p-07", "Cement 50kg Bag", "UltraTech", 20.0, "bag", 392.0, 7840.0, "2026-12-04", "Emergency site stock", "Rahul Sharma", 0, null, false, null, ts),
                PurchaseEntity("pur-03", "ITEM_WISE", "ENQUIRY", null, "v-14", "Sonu Dry Fruits & Spices", "p-05", "Badam Giri Pashori (Chotti)", "Tohfa", 25.0, "kg", 1035.0, 25875.0, "2026-07-18", "[KARYANA] Enquiry rate", "Puneet Admin (Demo)", 0, null, false, null, ts),
                PurchaseEntity("pur-04", "ITEM_WISE", "PURCHASE", "INV-382", "v-13", "Shree Ram Enterprises", "p-05", "Badam Giri Pashori (Chotti)", "Tohfa", 30.0, "kg", 1010.0, 30300.0, "2026-05-15", "[KARYANA] May lot", "Deepak Gupta", 0, null, false, null, ts),
                PurchaseEntity("pur-05", "ITEM_WISE", "ENQUIRY", null, "v-04", "Delhi Dry Fruits Co.", "p-05", "Badam Giri Pashori (Chotti)", "Tohfa", 15.0, "kg", 1050.0, 15750.0, "2026-04-10", "Rate quote", "Deepak Gupta", 0, null, false, null, ts),
                PurchaseEntity("pur-06", "ITEM_WISE", "PURCHASE", "INV-405", "v-10", "Manu Sareen Distributors", "p-01", "Ajanta Colour 10 gms", "Ajanta", 40.0, "box", 100.0, 4000.0, "2026-12-05", "[MANEARI] 100/- per box", "Rahul Sharma", 0, null, false, null, ts),
                PurchaseEntity("pur-07", "ITEM_WISE", "PURCHASE", "INV-406", "v-14", "Sonu Dry Fruits & Spices", "p-03", "Akhrot Giri", "Chille", 10.0, "kg", 1380.0, 13800.0, "2026-06-30", "[KARYANA]", "Puneet Admin (Demo)", 0, null, false, null, ts),
                PurchaseEntity("pur-08", "ITEM_WISE", "PURCHASE", "INV-407", "v-13", "Shree Ram Enterprises", "p-08", "Elachi Chotti", "Aladin", 5.0, "kg", 3750.0, 18750.0, "2026-06-20", "[KARYANA]", "Amit Verma", 0, null, false, null, ts),
                PurchaseEntity("pur-09", "ITEM_WISE", "ENQUIRY", null, "v-08", "M R Tandon & Sons", "p-14", "Kesar (Pure)", null, 20.0, "gm", 165.0, 3300.0, "2026-12-08", "165/- 1gm +2% CD", "Puneet Admin (Demo)", 0, null, false, null, ts),
                PurchaseEntity("pur-10", "ITEM_WISE", "PURCHASE", "INV-409", "v-14", "Sonu Dry Fruits & Spices", "p-12", "Jeera", null, 50.0, "kg", 255.0, 12750.0, "2026-06-30", "[KARYANA]", "Rahul Sharma", 0, null, false, null, ts),
                PurchaseEntity("pur-11", "ITEM_WISE", "PURCHASE", "INV-410", "v-13", "Shree Ram Enterprises", "p-13", "Kaju 4 Piece", null, 20.0, "kg", 750.0, 15000.0, "2026-06-20", "[KARYANA]", "Deepak Gupta", 0, null, false, null, ts),
                PurchaseEntity("pur-12", "ITEM_WISE", "PURCHASE", "INV-412", "v-02", "Alpha Building Supplies", "p-16", "TMT Steel Bar 12mm", "Tata Tiscon", 100.0, "pcs", 640.0, 64000.0, "2026-12-09", "Site batch", "Amit Verma", 0, null, false, null, ts),
                PurchaseEntity("pur-13", "IMAGE_NOTE", "PURCHASE", null, "v-09", "Manish Kirana Mart", null, null, null, null, null, null, null, "2026-12-09", "Quick counter bill slip: Phool Makhana 870/-, Anardana 390/-", "Rahul Sharma", 0, null, false, null, ts)
            )
            db.purchaseDao().upsertAll(purchases)

            val orders = listOf(
                OrderEntity("ord-01", "ORD-20261210-001", "ITEM_WISE", "v-03", "Bharat Cement & Hardware", "2026-12-10", "2026-12-12", "PARTIALLY_RECEIVED", "Deliver in 2 tempo trips", "Puneet Admin (Demo)", "Cement 50kg Bag (40.0/100.0 bag)", 0, false, null, ts),
                OrderEntity("ord-02", "ORD-20261210-002", "ITEM_WISE", "v-14", "Sonu Dry Fruits & Spices", "2026-12-10", "2026-12-16", "ORDERED", "Urgent festive stock", "Puneet Admin (Demo)", "Badam Giri Pashori (Chotti) (0.0/50.0 kg), Jeera (0.0/30.0 kg)", 0, false, null, ts),
                OrderEntity("ord-03", "ORD-20261209-003", "IMAGE_NOTE", "v-13", "Shree Ram Enterprises", "2026-12-09", "2026-12-11", "ORDERED", "Handwritten paper slip #14: Haldi 25kg, Dhania 40kg, Kalongi 10kg", "Rahul Sharma", "Handwritten paper slip #14: Haldi 25kg, Dhania 40kg, Kalongi 10kg", 0, false, null, ts),
                OrderEntity("ord-04", "ORD-20261206-004", "ITEM_WISE", "v-02", "Alpha Building Supplies", "2026-12-06", "2026-12-07", "RECEIVED", "Full batch delivered", "Amit Verma", "TMT Steel Bar 12mm (100.0/100.0 pcs)", 0, false, null, ts)
            )
            db.orderDao().upsertOrders(orders)

            val orderItems = listOf(
                OrderItemEntity("oi-01", "ord-01", "p-07", "Cement 50kg Bag", 100.0, 40.0, "bag", 385.0),
                OrderItemEntity("oi-02", "ord-02", "p-05", "Badam Giri Pashori (Chotti)", 50.0, 0.0, "kg", 1035.0),
                OrderItemEntity("oi-03", "ord-02", "p-12", "Jeera", 30.0, 0.0, "kg", 255.0),
                OrderItemEntity("oi-04", "ord-04", "p-16", "TMT Steel Bar 12mm", 100.0, 100.0, "pcs", 640.0)
            )
            db.orderDao().upsertOrderItems(orderItems)
        }
}
