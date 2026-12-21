import { useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { CheckCircle2, KeyRound, PhoneCall, X } from 'lucide-react';
import api from '../services/api';

interface ParentAccountModalProps {
  onClose: () => void;
}

export default function ParentAccountModal({
  onClose,
}: ParentAccountModalProps) {
  const [tab, setTab] = useState<'password' | 'contact'>('password');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  // Contact state
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [address, setAddress] = useState('');
  const [occupation, setOccupation] = useState('');
  const [savingContact, setSavingContact] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSavingPw(true);
    try {
      const res = await api.patch<{ success: boolean; message: string }>(
        '/auth/change-password',
        { currentPassword, newPassword }
      );
      setSuccess(res.data.message || 'Password updated.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to update password.');
    } finally {
      setSavingPw(false);
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSavingContact(true);

    try {
      await api.patch('/dashboard/parent/profile', {
        emergencyPhone: emergencyPhone.trim(),
        address: address.trim(),
        occupation: occupation.trim(),
      });
      setSuccess('Emergency contact and address updated.');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to save contact details.');
    } finally {
      setSavingContact(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl overflow-hidden shadow-2xl border border-gray-200">
        <div className="px-5 py-3.5 bg-legacy-black text-white flex items-center justify-between">
          <h3 className="text-sm font-bold">Account &amp; Security</h3>
          <button
            type="button"
            aria-label="Close account modal"
            onClick={onClose}
            className="p-1 text-gray-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-gray-200 bg-gray-50">
          <button
            type="button"
            onClick={() => {
              setTab('password');
              setError('');
              setSuccess('');
            }}
            className={`py-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'password'
                ? 'bg-white text-legacy-red border-b-2 border-legacy-red'
                : 'text-legacy-muted'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Change Password</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('contact');
              setError('');
              setSuccess('');
            }}
            className={`py-3 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              tab === 'contact'
                ? 'bg-white text-legacy-red border-b-2 border-legacy-red'
                : 'text-legacy-muted'
            }`}
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Contact Details</span>
          </button>
        </div>

        <div className="p-5 space-y-4">
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="rounded-xl border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs text-green-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {tab === 'password' ? (
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  New Password (min 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>
              <button
                type="submit"
                disabled={savingPw}
                className="w-full h-11 rounded-lg bg-legacy-black text-white text-xs font-bold hover:bg-gray-800 disabled:opacity-60 cursor-pointer"
              >
                {savingPw ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Emergency Phone Number
                </label>
                <input
                  type="tel"
                  value={emergencyPhone}
                  onChange={(e) => setEmergencyPhone(e.target.value)}
                  placeholder="e.g., 9848012345"
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Occupation
                </label>
                <input
                  type="text"
                  value={occupation}
                  onChange={(e) => setOccupation(e.target.value)}
                  placeholder="Optional"
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Residential Address
                </label>
                <textarea
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Visakhapatnam address"
                  className="w-full p-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>
              <button
                type="submit"
                disabled={savingContact}
                className="w-full h-11 rounded-lg bg-legacy-red text-white text-xs font-bold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
              >
                {savingContact ? 'Saving...' : 'Save Contact Details'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}