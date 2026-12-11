export type PermissionKey =
  | 'isAdmin'
  | 'canView'
  | 'canCreatePurchase'
  | 'canEditPurchase'
  | 'canDeletePurchase'
  | 'canCreateOrder'
  | 'canReceiveOrder'
  | 'canManageCatalog'
  | 'canExport'
  | 'canBulkImport';

export const ALL_PERMISSIONS: PermissionKey[] = [
  'isAdmin',
  'canView',
  'canCreatePurchase',
  'canEditPurchase',
  'canDeletePurchase',
  'canCreateOrder',
  'canReceiveOrder',
  'canManageCatalog',
  'canExport',
  'canBulkImport',
];
