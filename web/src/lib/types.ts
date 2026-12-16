export type EntryMode = 'ITEM_WISE' | 'IMAGE_NOTE';
export type PurchaseRecordType = 'PURCHASE' | 'ENQUIRY';
export type OrderStatus = 'ORDERED' | 'PARTIALLY_RECEIVED' | 'RECEIVED' | 'CANCELLED';

export interface User {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  employeeCode?: string | null;
  designation?: string | null;
  department?: string | null;
  deviceName?: string | null;
  address?: string | null;
  emergencyContact?: string | null;
  joinedAt?: string | null;
  notes?: string | null;
  hasPhoto?: boolean;
  isActive: boolean;
  isAdmin: boolean;
  canView: boolean;
  canCreatePurchase: boolean;
  canEditPurchase: boolean;
  canDeletePurchase: boolean;
  canCreateOrder: boolean;
  canReceiveOrder: boolean;
  canManageCatalog: boolean;
  canExport: boolean;
  canBulkImport: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffMember extends User {
  _count?: {
    purchasesCreated: number;
    ordersCreated: number;
    receiptsCreated: number;
  };
}

export interface StaffDetail extends StaffMember {
  purchasesCreated: Array<{
    id: string;
    entryMode: EntryMode;
    recordType?: PurchaseRecordType;
    purchaseDate: string;
    quantity?: string | number | null;
    unit?: string | null;
    unitPrice?: string | number | null;
    totalPrice?: string | number | null;
    notes?: string | null;
    vendor?: { id: string; name: string } | null;
    product?: { id: string; name: string } | null;
  }>;
  ordersCreated: Array<{
    id: string;
    orderNumber: string;
    orderDate: string;
    expectedDate?: string | null;
    status: OrderStatus;
    entryMode: EntryMode;
    notes?: string | null;
    vendor: { id: string; name: string };
  }>;
  receiptsCreated: Array<{
    id: string;
    receivedDate: string;
    notes?: string | null;
    markComplete: boolean;
    order: {
      id: string;
      orderNumber: string;
      vendor: { name: string };
    };
  }>;
  refreshTokens: Array<{
    id: string;
    deviceId?: string | null;
    createdAt: string;
    expiresAt: string;
  }>;
}

export interface Vendor {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  gstNumber?: string | null;
  notes?: string | null;
  isActive: boolean;
  _count?: {
    purchases: number;
    orders: number;
  };
}

export interface Brand {
  id: string;
  name: string;
}

export interface Product {
  id: string;
  name: string;
  sku?: string | null;
  unit: string;
  brandId?: string | null;
  brand?: Brand | null;
  latestPrice?: string | number | null;
  latestUnit?: string | null;
  latestPurchaseDate?: string | null;
  latestVendor?: { id: string; name: string } | null;
  notes?: string | null;
  isActive: boolean;
  _count?: {
    purchases: number;
  };
}

export interface OverviewSearchResult {
  id: string;
  name: string;
  latestPrice: number | null;
  unit: string;
}

export interface Attachment {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface Purchase {
  id: string;
  entryMode: EntryMode;
  recordType?: PurchaseRecordType;
  billNumber?: string | null;
  batchId?: string | null;
  vendorId?: string | null;
  vendor?: { id: string; name: string } | null;
  productId?: string | null;
  product?: {
    id: string;
    name: string;
    unit: string;
    brand?: Brand | null;
  } | null;
  quantity?: string | number | null;
  unit?: string | null;
  unitPrice?: string | number | null;
  totalPrice?: string | number | null;
  rawRateText?: string | null;
  discountNote?: string | null;
  gstPercent?: string | number | null;
  purchaseDate: string;
  notes?: string | null;
  attachments: Attachment[];
  createdBy?: { id: string; fullName: string };
}

export interface OrderItem {
  id: string;
  productId: string;
  product: { id: string; name: string; unit: string; brand?: Brand | null };
  orderedQty: string | number;
  receivedQty: string | number;
  unit: string;
  expectedPrice?: string | number | null;
}

export interface Order {
  id: string;
  orderNumber: string;
  entryMode: EntryMode;
  vendorId: string;
  vendor: { id: string; name: string; phone?: string | null };
  orderDate: string;
  expectedDate?: string | null;
  status: OrderStatus;
  notes?: string | null;
  items: OrderItem[];
  attachments: Attachment[];
  receipts: Array<{
    id: string;
    receivedDate: string;
    notes?: string | null;
    markComplete: boolean;
    receivedBy?: { id: string; fullName: string };
    attachments?: Attachment[];
    items?: Array<{
      id: string;
      orderItemId: string;
      quantityReceived: string | number;
      unitPrice?: string | number | null;
    }>;
  }>;
  createdBy?: { id: string; fullName: string };
}

export interface ImportJob {
  id: string;
  type: 'VENDORS' | 'PRODUCTS' | 'PURCHASES';
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  fileName: string;
  totalRows: number;
  successRows: number;
  failedRows: number;
  errorsJson?: Array<{ row: number; error: string }> | null;
  createdAt: string;
  completedAt?: string | null;
}

export interface StorageStats {
  attachments: {
    attachmentCount: number;
    totalBytes: number;
    totalMegabytes: number;
  };
  records: {
    activeUsers: number;
    vendors: number;
    products: number;
    purchases: number;
    orders: number;
  };
}

export interface OrderSummary {
  openCount: number;
  overdueCount: number;
  partialCount: number;
  receivedTodayCount: number;
  untaggedSlipsCount: number;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  createdAt: string;
  actor?: { id: string; fullName: string; email: string } | null;
}

export interface TrashResponse {
  purchases: Array<{
    id: string;
    recordType?: PurchaseRecordType;
    billNumber?: string | null;
    unitPrice?: string | number | null;
    unit?: string | null;
    purchaseDate: string;
    deletedAt: string;
    notes?: string | null;
    vendor?: { id: string; name: string } | null;
    product?: { id: string; name: string } | null;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    orderDate: string;
    deletedAt: string;
    vendor: { id: string; name: string };
  }>;
  vendors: Array<{
    id: string;
    name: string;
    phone?: string | null;
    deletedAt: string;
  }>;
  products: Array<{
    id: string;
    name: string;
    unit: string;
    latestPrice?: string | number | null;
    deletedAt: string;
  }>;
}

export interface GlobalSearchResult {
  products: Array<{
    id: string;
    name: string;
    unit: string;
    latestPrice: number | null;
    latestUnit?: string | null;
    brand?: { name: string } | null;
  }>;
  vendors: Array<{ id: string; name: string; phone?: string | null }>;
  purchases: Array<{
    id: string;
    recordType?: PurchaseRecordType;
    billNumber?: string | null;
    unitPrice?: string | number | null;
    unit?: string | null;
    purchaseDate: string;
    product?: { id: string; name: string } | null;
    vendor?: { id: string; name: string } | null;
  }>;
  orders: Array<{
    id: string;
    orderNumber: string;
    status: OrderStatus;
    orderDate: string;
    vendor: { id: string; name: string };
  }>;
}
