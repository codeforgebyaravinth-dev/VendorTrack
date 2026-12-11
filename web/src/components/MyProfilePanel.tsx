'use client';

import { useState } from 'react';
import { KeyRound, Save, Shield, Smartphone, User as UserIcon } from 'lucide-react';
import { StaffAvatar } from '@/components/StaffAvatar';
import { STAFF_PERMISSION_ITEMS } from '@/components/StaffDetailPage';
import { apiFetch } from '@/lib/api';
import { User } from '@/lib/types';

export function MyProfilePanel({
  user,
  onUserUpdated,
}: {
  user: User;
  onUserUpdated: (updated: User) => void;
}) {
  const [phone, setPhone] = useState(user.phone || '');
  const [address, setAddress] = useState(user.address || '');
  const [emergencyContact, setEmergencyContact] = useState(
    user.emergencyContact || '',
  );

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedback(null);
    setError(null);
    try {
      const updated = await apiFetch<User>('/users/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({ phone, address, emergencyContact }),
      });
      onUserUpdated(updated);
      setFeedback('Your contact details have been updated.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPwd(true);
    setFeedback(null);
    setError(null);
    try {
      await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setFeedback('Password changed successfully.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-5">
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
        <div className="vt-card p-5 lg:col-span-4">
          <div className="flex flex-col items-center border-b border-slate-200 pb-4 text-center">
            <StaffAvatar
              userId={user.id}
              fullName={user.fullName}
              hasPhoto={user.hasPhoto}
              sizeClass="h-28 w-28 text-2xl"
            />
            <h2 className="mt-3 text-lg font-bold text-slate-900">
              {user.fullName}
            </h2>
            <div className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
              {user.designation || (user.isAdmin ? 'Administrator' : 'Staff')}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">{user.email}</div>
          </div>

          <div className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500">Employee Code</span>
              <span className="font-semibold text-slate-900">
                {user.employeeCode || '-'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Department</span>
              <span className="font-semibold text-slate-900">
                {user.department || '-'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Smartphone className="h-3.5 w-3.5" /> Assigned Device
              </span>
              <span className="font-semibold text-slate-900">
                {user.deviceName || '-'}
              </span>
            </div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-8">
          <form onSubmit={handleSaveProfile} className="vt-card p-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-slate-900">
                <UserIcon className="h-4 w-4 text-indigo-700" /> My Contact Details
              </h3>
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-1.5 bg-indigo-700 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-white hover:bg-indigo-800 disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                {savingProfile ? 'Saving...' : 'Save'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  Emergency Contact
                </label>
                <input
                  type="text"
                  value={emergencyContact}
                  onChange={(e) => setEmergencyContact(e.target.value)}
                  className="w-full border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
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
            </div>
          </form>

          <form onSubmit={handleChangePassword} className="vt-card p-5">
            <h3 className="flex items-center gap-2 border-b border-slate-200 pb-3 text-sm font-bold uppercase tracking-wide text-slate-900">
              <KeyRound className="h-4 w-4 text-indigo-700" /> Change My Password
            </h3>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <input
                type="password"
                required
                placeholder="Current password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="New password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                disabled={savingPwd}
                className="bg-slate-900 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {savingPwd ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>

          <div className="vt-card p-5">
            <h3 className="flex items-center gap-2 border-b border-slate-200 pb-3 text-sm font-bold uppercase tracking-wide text-slate-900">
              <Shield className="h-4 w-4 text-indigo-700" /> My Assigned Permissions
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {STAFF_PERMISSION_ITEMS.map((p) => {
                const allowed = user.isAdmin || Boolean(user[p.key]);
                return (
                  <span
                    key={String(p.key)}
                    className={`border px-2.5 py-1 text-xs font-semibold uppercase ${
                      allowed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-slate-100 text-slate-400'
                    }`}
                  >
                    {p.label}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
