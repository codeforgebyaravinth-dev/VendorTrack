'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  KeyRound,
  LogOut,
  Phone,
  Save,
  Shield,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { StaffAvatar } from '@/components/StaffAvatar';
import { apiFetch } from '@/lib/api';
import { StaffDetail, User } from '@/lib/types';

export const STAFF_PERMISSION_ITEMS: Array<{
  key: keyof User;
  label: string;
  desc: string;
}> = [
  { key: 'canView', label: 'View Records', desc: 'Overview, vendors, prices' },
  {
    key: 'canCreatePurchase',
    label: 'Add Purchase',
    desc: 'Create purchase & bill photo',
  },
  {
    key: 'canEditPurchase',
    label: 'Edit Purchase',
    desc: 'Modify recorded purchases',
  },
  {
    key: 'canDeletePurchase',
    label: 'Delete Purchase',
    desc: 'Remove purchase records',
  },
  {
    key: 'canCreateOrder',
    label: 'Create Order',
    desc: 'Item-wise or paper photo order',
  },
  {
    key: 'canReceiveOrder',
    label: 'Receive Order',
    desc: 'Mark partial or full receipt',
  },
  {
    key: 'canManageCatalog',
    label: 'Vendors & Items',
    desc: 'Add/edit vendors & products',
  },
  {
    key: 'canExport',
    label: 'Export Reports',
    desc: 'Download Excel / PDF',
  },
  {
    key: 'canBulkImport',
    label: 'Bulk Excel Upload',
    desc: 'Desktop Excel imports',
  },
  {
    key: 'isAdmin',
    label: 'Admin Access',
    desc: 'Full staff & server control',
  },
];

export const PERMISSION_PRESETS: Array<{
  id: string;
  label: string;
  permissions: Record<string, boolean>;
}> = [
  {
    id: 'view_only',
    label: 'View Only',
    permissions: {
      isAdmin: false,
      canView: true,
      canCreatePurchase: false,
      canEditPurchase: false,
      canDeletePurchase: false,
      canCreateOrder: false,
      canReceiveOrder: false,
      canManageCatalog: false,
      canExport: false,
      canBulkImport: false,
    },
  },
  {
    id: 'billing_staff',
    label: 'Billing Counter',
    permissions: {
      isAdmin: false,
      canView: true,
      canCreatePurchase: true,
      canEditPurchase: false,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: false,
      canExport: true,
      canBulkImport: false,
    },
  },
  {
    id: 'store_manager',
    label: 'Store Manager',
    permissions: {
      isAdmin: false,
      canView: true,
      canCreatePurchase: true,
      canEditPurchase: true,
      canDeletePurchase: false,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: true,
      canExport: true,
      canBulkImport: true,
    },
  },
  {
    id: 'full_admin',
    label: 'Full Admin',
    permissions: {
      isAdmin: true,
      canView: true,
      canCreatePurchase: true,
      canEditPurchase: true,
      canDeletePurchase: true,
      canCreateOrder: true,
      canReceiveOrder: true,
      canManageCatalog: true,
      canExport: true,
      canBulkImport: true,
    },
  },
];

export function StaffDetailPage({
  staffId,
  currentUserId,
  onBack,
  onUpdated,
}: {
  staffId: string;
  currentUserId: string;
  onBack: () => void;
  onUpdated: () => void;
}) {
  const [staff, setStaff] = useState<StaffDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [photoVersion, setPhotoVersion] = useState(0);
  const [activityTab, setActivityTab] = useState<
    'purchases' | 'orders' | 'receipts' | 'sessions'
  >('purchases');

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [joinedAt, setJoinedAt] = useState('');
  const [notes, setNotes] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<StaffDetail>(`/users/${staffId}`);
      setStaff(data);
      setEmail(data.email || '');
      setFullName(data.fullName || '');
      setPhone(data.phone || '');
      setEmployeeCode(data.employeeCode || '');
      setDesignation(data.designation || '');
      setDepartment(data.department || '');
      setDeviceName(data.deviceName || '');
      setAddress(data.address || '');
      setEmergencyContact(data.emergencyContact || '');
      setJoinedAt(data.joinedAt ? data.joinedAt.slice(0, 10) : '');
      setNotes(data.notes || '');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [staffId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      await apiFetch(`/users/${staffId}`, {
        method: 'PATCH',
        body: JSON.stringify({
          email,
          fullName,
          phone,
          employeeCode,
          designation,
          department,
          deviceName,
          address,
          emergencyContact,
          joinedAt: joinedAt ? new Date(joinedAt).toISOString() : '',
          notes,
        }),
      });
      setFeedback('Staff details saved.');
      await loadDetail();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingPhoto(true);
    setError(null);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await apiFetch(`/users/${staffId}/photo`, {
        method: 'POST',
        body: fd,
      });
      setPhotoVersion((v) => v + 1);
      setFeedback('Staff photo updated.');
      await loadDetail();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    setError(null);
    setFeedback(null);
    try {
      await apiFetch(`/users/${staffId}/photo`, { method: 'DELETE' });
      setPhotoVersion((v) => v + 1);
      setFeedback('Staff photo removed.');
      await loadDetail();
      onUpdated();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const togglePermission = async (field: keyof User) => {
    if (!staff) return;
    await apiFetch(`/users/${staff.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ [field]: !staff[field] }),
    });
    await loadDetail();
    onUpdated();
  };

  const applyPreset = async (permissions: Record<string, boolean>, label: string) => {
    await apiFetch(`/users/${staffId}`, {
      method: 'PATCH',
      body: JSON.stringify(permissions),
    });
    setFeedback(`Applied "${label}" permission preset.`);
    await loadDetail();
    onUpdated();
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) return;
    setError(null);
    await apiFetch(`/users/${staffId}/password`, {
      method: 'PATCH',
      body: JSON.stringify({ password: newPassword }),
    });
    setNewPassword('');
    setFeedback('Password updated.');
  };

  const handleRevokeSessions = async () => {
    await apiFetch(`/users/${staffId}/revoke-sessions`, { method: 'POST' });
    setFeedback('All active phone/web sessions revoked.');
    await loadDetail();
  };

  const handleDeleteStaff = async () => {
    if (!staff) return;
    if (!confirm(`Delete staff account "${staff.fullName}" permanently?`)) return;
    setError(null);
    try {
      await apiFetch(`/users/${staff.id}`, { method: 'DELETE' });
      onUpdated();
      onBack();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (loading && !staff) {
    return (
      <div className="vt-card p-8 text-center text-sm text-slate-600">
        Loading staff profile...
      </div>
    );
  }

  if (!staff) {
    return (
      <div className="vt-card p-6">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 border border-slate-300 px-3 py-1.5 text-xs font-semibold uppercase text-slate-700"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Staff List
        </button>
        <p className="mt-4 text-sm text-red-600">
          {error || 'Staff member not found.'}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb Bar */}
      <div className="vt-card flex flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-slate-800 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Staff
          </button>
          <div>
            <div className="text-sm font-bold text-slate-900">
              {staff.fullName}
              {staff.employeeCode ? ` · ${staff.employeeCode}` : ''}
            </div>
            <div className="text-xs text-slate-500">
              {staff.designation || 'Staff Member'}
              {staff.department ? ` · ${staff.department}` : ''}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`border px-2.5 py-1 text-xs font-bold uppercase ${
              staff.isActive
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-red-300 bg-red-50 text-red-700'
            }`}
          >
            {staff.isActive ? 'Active' : 'Inactive'}
          </span>
          <button
            onClick={() => togglePermission('isActive')}
            className="border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700 hover:bg-slate-100"
          >
            {staff.isActive ? 'Deactivate' : 'Activate'}
          </button>
          {staff.id !== currentUserId && (
            <button
              onClick={handleDeleteStaff}
              className="inline-flex items-center gap-1 border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-red-700 hover:bg-red-100"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          {feedback}
        </div>
      )}
      {error && (
        <div className="border border-red-300 bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column: Photo + Summary + Security */}
        <div className="space-y-5 lg:col-span-4">
          <div className="vt-card p-5">
            <div className="flex flex-col items-center border-b border-slate-200 pb-5 text-center">
              <StaffAvatar
                userId={staff.id}
                fullName={staff.fullName}
                hasPhoto={staff.hasPhoto}
                photoVersion={photoVersion}
                sizeClass="h-32 w-32 text-2xl"
              />

              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-800 hover:bg-slate-100">
                  <Camera className="h-3.5 w-3.5" />
                  {uploadingPhoto
                    ? 'Uploading...'
                    : staff.hasPhoto
                      ? 'Change Photo'
                      : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      handlePhotoUpload(e.target.files?.[0] || null)
                    }
                  />
                </label>

                {staff.hasPhoto && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-red-700 hover:bg-red-100"
                  >
                    Remove
                  </button>
                )}
              </div>

              <h3 className="mt-3 text-lg font-bold text-slate-900">
                {staff.fullName}
              </h3>
              <p className="text-xs font-medium uppercase tracking-wide text-indigo-700">
                {staff.designation || (staff.isAdmin ? 'Administrator' : 'Staff')}
              </p>
              <p className="mt-0.5 text-xs text-slate-500">{staff.email}</p>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Phone className="h-3.5 w-3.5" /> Phone
                </span>
                <span className="font-semibold text-slate-900">
                  {staff.phone || '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-slate-500">
                  <Smartphone className="h-3.5 w-3.5" /> Assigned Device
                </span>
                <span className="font-semibold text-slate-900">
                  {staff.deviceName || '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Employee Code</span>
                <span className="font-semibold text-slate-900">
                  {staff.employeeCode || '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Department</span>
                <span className="font-semibold text-slate-900">
                  {staff.department || '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Joined Date</span>
                <span className="font-semibold text-slate-900">
                  {staff.joinedAt ? staff.joinedAt.slice(0, 10) : '-'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Emergency Contact</span>
                <span className="font-semibold text-slate-900">
                  {staff.emergencyContact || '-'}
                </span>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-200 pt-4 text-center">
              <div className="border border-slate-200 bg-slate-50 p-2">
                <div className="text-base font-bold text-slate-900">
                  {staff._count?.purchasesCreated ?? 0}
                </div>
                <div className="text-[10px] font-semibold uppercase text-slate-500">
                  Purchases
                </div>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-2">
                <div className="text-base font-bold text-slate-900">
                  {staff._count?.ordersCreated ?? 0}
                </div>
                <div className="text-[10px] font-semibold uppercase text-slate-500">
                  Orders
                </div>
              </div>
              <div className="border border-slate-200 bg-slate-50 p-2">
                <div className="text-base font-bold text-slate-900">
                  {staff._count?.receiptsCreated ?? 0}
                </div>
                <div className="text-[10px] font-semibold uppercase text-slate-500">
                  Receipts
                </div>
              </div>
            </div>
          </div>

          <div className="vt-card space-y-4 p-5">
            <h4 className="flex items-center gap-2 border-b border-slate-200 pb-2 text-xs font-bold uppercase tracking-wide text-slate-900">
              <KeyRound className="h-4 w-4 text-indigo-700" /> Password & Phone Access
            </h4>

            <form onSubmit={handleResetPassword} className="space-y-2">
              <input
                type="password"
                required
                minLength={6}
                placeholder="New password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="w-full bg-slate-900 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-slate-800"
              >
                Reset Password
              </button>
            </form>

            <div className="border-t border-slate-200 pt-3">
              <div className="mb-2 text-xs text-slate-600">
                Active logged-in sessions:{' '}
                <span className="font-bold text-slate-900">
                  {staff.refreshTokens.length}
                </span>
              </div>
              <button
                onClick={handleRevokeSessions}
                className="inline-flex w-full items-center justify-center gap-1.5 border border-red-300 bg-red-50 py-2 text-xs font-semibold uppercase tracking-wide text-red-700 hover:bg-red-100"
              >
                <LogOut className="h-3.5 w-3.5" /> Force Logout All Devices
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Edit Details + Permissions + Activity */}
        <div className="space-y-5 lg:col-span-8">
          <form onSubmit={handleSaveProfile} className="vt-card p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h4 className="text-sm font-bold uppercase tracking-wide text-slate-900">
                Staff Profile Details
              </h4>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 bg-indigo-700 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Details'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Login Email *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Phone Number
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Employee Code
                </label>
                <input
                  type="text"
                  placeholder="e.g., EMP-003"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Designation / Role
                </label>
                <input
                  type="text"
                  placeholder="e.g., Billing Counter, Store Manager"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Department
                </label>
                <input
                  type="text"
                  placeholder="e.g., Billing, Warehouse"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Assigned Phone / Device
                </label>
                <input
                  type="text"
                  placeholder="e.g., Redmi Note 13 / Counter Phone 2"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Joined Date
                </label>
                <input
                  type="date"
                  value={joinedAt}
                  onChange={(e) => setJoinedAt(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Emergency Contact
                </label>
                <input
                  type="text"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-600">
                  Admin Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </form>

          {/* Granular Permissions + Presets */}
          <div className="vt-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h4 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
                <Shield className="h-4 w-4 text-indigo-700" /> App Permissions & Role Presets
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {PERMISSION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.permissions, preset.label)}
                    className="border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-bold uppercase text-slate-700 hover:bg-indigo-50 hover:text-indigo-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {STAFF_PERMISSION_ITEMS.map((perm) => {
                const enabled = Boolean(staff[perm.key]);
                return (
                  <label
                    key={String(perm.key)}
                    className={`flex cursor-pointer items-start justify-between border p-3 ${
                      enabled
                        ? 'border-indigo-300 bg-indigo-50/50'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-bold uppercase text-slate-900">
                        {perm.label}
                      </div>
                      <div className="text-xs text-slate-500">{perm.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={() => togglePermission(perm.key)}
                      className="mt-0.5 h-4 w-4 accent-indigo-700"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          {/* Activity History */}
          <div className="vt-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <h4 className="text-sm font-bold uppercase tracking-wide text-slate-900">
                Staff Activity History
              </h4>
              <div className="flex border border-slate-300 bg-slate-100">
                {(
                  [
                    ['purchases', `Purchases (${staff.purchasesCreated.length})`],
                    ['orders', `Orders (${staff.ordersCreated.length})`],
                    ['receipts', `Receipts (${staff.receiptsCreated.length})`],
                    ['sessions', `Devices (${staff.refreshTokens.length})`],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActivityTab(id)}
                    className={`px-3 py-1 text-xs font-semibold uppercase ${
                      activityTab === id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-3 divide-y divide-slate-200 text-sm">
              {activityTab === 'purchases' &&
                (staff.purchasesCreated.length === 0 ? (
                  <p className="py-5 text-center text-slate-500">
                    No purchases recorded by this staff member.
                  </p>
                ) : (
                  staff.purchasesCreated.map((p) => (
                    <div key={p.id} className="flex justify-between py-2.5">
                      <div>
                        <div className="font-semibold text-slate-900">
                          {p.product?.name || '[Image / Note Purchase]'}
                        </div>
                        <div className="text-xs text-slate-500">
                          {p.vendor?.name || 'No Vendor'} ·{' '}
                          {p.purchaseDate.slice(0, 10)}
                        </div>
                      </div>
                      <div className="text-right font-bold text-indigo-700">
                        {p.unitPrice !== null && p.unitPrice !== undefined
                          ? `₹${Number(p.unitPrice).toFixed(2)}`
                          : '-'}
                      </div>
                    </div>
                  ))
                ))}

              {activityTab === 'orders' &&
                (staff.ordersCreated.length === 0 ? (
                  <p className="py-5 text-center text-slate-500">
                    No orders created by this staff member.
                  </p>
                ) : (
                  staff.ordersCreated.map((o) => (
                    <div key={o.id} className="flex justify-between py-2.5">
                      <div>
                        <div className="font-semibold text-slate-900">
                          {o.vendor.name} · {o.orderNumber}
                        </div>
                        <div className="text-xs text-slate-500">
                          {o.orderDate.slice(0, 10)} · {o.notes || o.entryMode}
                        </div>
                      </div>
                      <span className="border border-slate-300 bg-slate-50 px-2 py-0.5 text-xs font-bold uppercase text-slate-700">
                        {o.status.replace('_', ' ')}
                      </span>
                    </div>
                  ))
                ))}

              {activityTab === 'receipts' &&
                (staff.receiptsCreated.length === 0 ? (
                  <p className="py-5 text-center text-slate-500">
                    No order receipts recorded by this staff member.
                  </p>
                ) : (
                  staff.receiptsCreated.map((r) => (
                    <div key={r.id} className="flex justify-between py-2.5">
                      <div>
                        <div className="font-semibold text-slate-900">
                          {r.order.orderNumber} · {r.order.vendor.name}
                        </div>
                        <div className="text-xs text-slate-500">
                          {r.receivedDate.slice(0, 10)} · {r.notes || 'Received'}
                        </div>
                      </div>
                      <span className="border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-xs font-bold uppercase text-emerald-800">
                        {r.markComplete ? 'Full' : 'Partial'}
                      </span>
                    </div>
                  ))
                ))}

              {activityTab === 'sessions' &&
                (staff.refreshTokens.length === 0 ? (
                  <p className="py-5 text-center text-slate-500">
                    No active device sessions.
                  </p>
                ) : (
                  staff.refreshTokens.map((s) => (
                    <div key={s.id} className="flex justify-between py-2.5">
                      <div className="font-semibold text-slate-900">
                        {s.deviceId || 'Unknown Device'}
                      </div>
                      <div className="text-xs text-slate-500">
                        Signed in: {s.createdAt.slice(0, 10)} · Expires:{' '}
                        {s.expiresAt.slice(0, 10)}
                      </div>
                    </div>
                  ))
                ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
