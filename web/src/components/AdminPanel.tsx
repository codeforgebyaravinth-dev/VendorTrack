'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  ChevronRight,
  HardDrive,
  Phone,
  Search,
  Smartphone,
  UserPlus,
  X,
} from 'lucide-react';
import { StaffAvatar } from '@/components/StaffAvatar';
import {
  PERMISSION_PRESETS,
  STAFF_PERMISSION_ITEMS,
  StaffDetailPage,
} from '@/components/StaffDetailPage';
import { apiFetch } from '@/lib/api';
import { StaffMember, StorageStats, User } from '@/lib/types';

export function AdminPanel({
  currentUserId,
  selectedStaffId,
  onSelectStaff,
}: {
  currentUserId: string;
  selectedStaffId: string | null;
  onSelectStaff: (id: string | null) => void;
}) {
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [stats, setStats] = useState<StorageStats | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>(
    'ALL',
  );
  const [viewMode, setViewMode] = useState<'CARDS' | 'MATRIX'>('CARDS');

  // Add Staff modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('');
  const [department, setDepartment] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContact, setEmergencyContact] = useState('');
  const [presetId, setPresetId] = useState('billing_staff');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [u, s] = await Promise.all([
      apiFetch<StaffMember[]>('/users'),
      apiFetch<StorageStats>('/users/storage-stats'),
    ]);
    setStaffList(u);
    setStats(s);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const preset = PERMISSION_PRESETS.find((p) => p.id === presetId);
      const created = await apiFetch<StaffMember>('/users', {
        method: 'POST',
        body: JSON.stringify({
          fullName,
          email,
          password,
          phone: phone || undefined,
          employeeCode: employeeCode || undefined,
          designation: designation || undefined,
          department: department || undefined,
          deviceName: deviceName || undefined,
          address: address || undefined,
          emergencyContact: emergencyContact || undefined,
          ...(preset ? preset.permissions : {}),
        }),
      });

      if (photoFile) {
        const fd = new FormData();
        fd.append('file', photoFile);
        await apiFetch(`/users/${created.id}/photo`, {
          method: 'POST',
          body: fd,
        });
      }

      setShowAddModal(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setPhone('');
      setEmployeeCode('');
      setDesignation('');
      setDepartment('');
      setDeviceName('');
      setAddress('');
      setEmergencyContact('');
      setPresetId('billing_staff');
      setPhotoFile(null);
      await load();
      onSelectStaff(created.id);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const toggleField = async (user: StaffMember, field: keyof User) => {
    await apiFetch(`/users/${user.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ [field]: !user[field] }),
    });
    load();
  };

  if (selectedStaffId) {
    return (
      <StaffDetailPage
        staffId={selectedStaffId}
        currentUserId={currentUserId}
        onBack={() => onSelectStaff(null)}
        onUpdated={load}
      />
    );
  }

  const filtered = staffList.filter((u) => {
    if (statusFilter === 'ACTIVE' && !u.isActive) return false;
    if (statusFilter === 'INACTIVE' && u.isActive) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      const hay = [
        u.fullName,
        u.email,
        u.phone,
        u.employeeCode,
        u.designation,
        u.department,
        u.deviceName,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Storage & Server Monitoring Card */}
      {stats && (
        <div className="vt-card p-5">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 text-slate-900">
            <HardDrive className="h-5 w-5 text-indigo-700" />
            <h3 className="text-sm font-bold uppercase tracking-wide">
              Server Storage & Record Usage
            </h3>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-6">
            <div className="border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs uppercase text-slate-500">Uploaded Files</div>
              <div className="mt-1 font-bold text-slate-900">
                {stats.attachments.attachmentCount} ({stats.attachments.totalMegabytes} MB)
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs uppercase text-slate-500">Active Staff</div>
              <div className="mt-1 font-bold text-slate-900">
                {stats.records.activeUsers}
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs uppercase text-slate-500">Vendors</div>
              <div className="mt-1 font-bold text-slate-900">
                {stats.records.vendors}
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs uppercase text-slate-500">Products</div>
              <div className="mt-1 font-bold text-slate-900">
                {stats.records.products}
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs uppercase text-slate-500">Purchases</div>
              <div className="mt-1 font-bold text-slate-900">
                {stats.records.purchases}
              </div>
            </div>
            <div className="border border-slate-200 bg-slate-50 p-3">
              <div className="text-xs uppercase text-slate-500">Orders</div>
              <div className="mt-1 font-bold text-slate-900">
                {stats.records.orders}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Staff Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold uppercase tracking-wide text-slate-900">
            Staff Directory ({filtered.length})
          </h2>
          <p className="text-xs text-slate-500">
            Click any staff card to open their full profile, photo, activity, and permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-slate-300 bg-white">
            <button
              onClick={() => setViewMode('CARDS')}
              className={`px-3 py-2 text-xs font-bold uppercase ${
                viewMode === 'CARDS'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Staff Cards
            </button>
            <button
              onClick={() => setViewMode('MATRIX')}
              className={`px-3 py-2 text-xs font-bold uppercase ${
                viewMode === 'MATRIX'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Quick Matrix
            </button>
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center gap-1.5 bg-indigo-700 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white shadow-xs hover:bg-indigo-800"
          >
            <UserPlus className="h-4 w-4" /> Add Staff Member
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="vt-card grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search staff by name, code, phone, role, device..."
            className="w-full border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-indigo-700 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as typeof statusFilter)
          }
          className="border border-slate-300 bg-white px-3 py-2 text-sm"
        >
          <option value="ALL">All Staff</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>
      </div>

      {/* Staff Cards Directory */}
      {viewMode === 'CARDS' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((member) => (
            <button
              key={member.id}
              type="button"
              onClick={() => onSelectStaff(member.id)}
              className="vt-card-hover flex flex-col justify-between p-4 text-left"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <StaffAvatar
                      userId={member.id}
                      fullName={member.fullName}
                      hasPhoto={member.hasPhoto}
                      sizeClass="h-14 w-14 text-base"
                    />
                    <div className="min-w-0">
                      <div className="truncate text-base font-bold text-slate-900">
                        {member.fullName}
                      </div>
                      <div className="truncate text-xs font-semibold uppercase tracking-wide text-indigo-700">
                        {member.designation ||
                          (member.isAdmin ? 'Administrator' : 'Staff')}
                      </div>
                      <div className="truncate text-xs text-slate-500">
                        {member.employeeCode || member.email}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      member.isActive
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-red-300 bg-red-50 text-red-700'
                    }`}
                  >
                    {member.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <div className="mt-3 space-y-1 border-t border-slate-200 pt-3 text-xs text-slate-600">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Phone className="h-3 w-3" /> Phone
                    </span>
                    <span className="font-medium text-slate-800">
                      {member.phone || '-'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <Smartphone className="h-3 w-3" /> Device
                    </span>
                    <span className="font-medium text-slate-800">
                      {member.deviceName || '-'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-2.5 text-xs">
                <span className="text-slate-500">
                  {member._count?.purchasesCreated ?? 0} purchases ·{' '}
                  {member._count?.ordersCreated ?? 0} orders
                </span>
                <span className="inline-flex items-center gap-0.5 font-bold uppercase text-indigo-700">
                  Open Details <ChevronRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="vt-card col-span-full py-10 text-center text-sm text-slate-500">
              No staff members match your search.
            </div>
          )}
        </div>
      )}

      {/* Quick Permissions Matrix */}
      {viewMode === 'MATRIX' && (
        <div className="vt-card overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-100 text-left font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Staff Member</th>
                <th className="px-3 py-3">Active</th>
                {STAFF_PERMISSION_ITEMS.map((p) => (
                  <th key={String(p.key)} className="px-2 py-3 text-center">
                    {p.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <button
                      onClick={() => onSelectStaff(u.id)}
                      className="flex items-center gap-2.5 text-left hover:text-indigo-700"
                    >
                      <StaffAvatar
                        userId={u.id}
                        fullName={u.fullName}
                        hasPhoto={u.hasPhoto}
                        sizeClass="h-8 w-8 text-xs"
                      />
                      <div>
                        <div className="font-bold text-slate-900">
                          {u.fullName}
                        </div>
                        <div className="text-slate-500">{u.email}</div>
                      </div>
                    </button>
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="checkbox"
                      checked={u.isActive}
                      onChange={() => toggleField(u, 'isActive')}
                    />
                  </td>
                  {STAFF_PERMISSION_ITEMS.map((p) => (
                    <td key={String(p.key)} className="px-2 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={Boolean(u[p.key])}
                        onChange={() => toggleField(u, p.key)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Staff Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
          <form
            onSubmit={handleCreateStaff}
            className="vt-card max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold uppercase tracking-wide text-slate-900">
                Add Staff Member
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="border border-slate-300 p-1 hover:bg-slate-100"
              >
                <X className="h-4 w-4 text-slate-600" />
              </button>
            </div>

            {error && (
              <p className="border border-red-300 bg-red-50 p-2 text-sm text-red-700">
                {error}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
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
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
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
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Password * (min 6 chars)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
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
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Employee Code
                </label>
                <input
                  type="text"
                  placeholder="EMP-003"
                  value={employeeCode}
                  onChange={(e) => setEmployeeCode(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Designation / Role
                </label>
                <input
                  type="text"
                  placeholder="Billing Counter / Supervisor"
                  value={designation}
                  onChange={(e) => setDesignation(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Department
                </label>
                <input
                  type="text"
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Assigned Phone / Device
                </label>
                <input
                  type="text"
                  placeholder="Samsung A54 / Phone 3"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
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
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Staff Photo
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                  className="w-full border border-slate-300 p-1.5 text-sm text-slate-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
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
                <label className="mb-1 block text-xs font-semibold uppercase text-slate-700">
                  Initial Role / Permission Preset
                </label>
                <select
                  value={presetId}
                  onChange={(e) => setPresetId(e.target.value)}
                  className="w-full border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  {PERMISSION_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="border border-slate-300 bg-white px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="bg-indigo-700 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                {submitting ? 'Creating...' : 'Create Staff & Open Profile'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
