import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  Search,
  UserCheck,
  Users,
  UserX,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';

interface LinkedChild {
  id: string;
  studentCode: string;
  fullName: string;
  beltLabel: string;
  batchName: string;
  status: 'ACTIVE' | 'INACTIVE';
}

interface ParentAccountItem {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  email: string;
  address: string;
  emergencyPhone: string;
  isActive: boolean;
  lastLoginAt: string;
  createdAt: string;
  children: LinkedChild[];
}

export default function ParentsPage() {
  const [parents, setParents] = useState<ParentAccountItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Reset Password Modal
  const [resetTarget, setResetTarget] = useState<ParentAccountItem | null>(
    null
  );
  const [newPassword, setNewPassword] = useState('Parent@123');
  const [submittingReset, setSubmittingReset] = useState(false);

  useEffect(() => {
    let mounted = true;

    api
      .get<{ success: boolean; parents: ParentAccountItem[] }>('/parents')
      .then((res) => {
        if (!mounted) return;
        setParents(res.data.parents);
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load parent accounts.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const filteredParents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return parents;
    return parents.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        p.phone.includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.children.some(
          (c) =>
            c.fullName.toLowerCase().includes(q) ||
            c.studentCode.toLowerCase().includes(q)
        )
    );
  }, [parents, searchQuery]);

  const handleToggleActive = async (parent: ParentAccountItem) => {
    const nextState = !parent.isActive;
    setUpdatingId(parent.id);
    setError('');
    setNotice('');

    try {
      await api.patch(`/parents/${parent.id}/status`, { isActive: nextState });
      setParents((prev) =>
        prev.map((item) =>
          item.id === parent.id ? { ...item, isActive: nextState } : item
        )
      );
      setNotice(
        `${parent.fullName}'s Parent Portal access is now ${
          nextState ? 'Active' : 'Suspended'
        }.`
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Could not update parent account status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleResetPassword = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!resetTarget) return;

    setSubmittingReset(true);
    setError('');
    setNotice('');

    try {
      const res = await api.patch<{
        success: boolean;
        message: string;
        temporaryPassword: string;
      }>(`/parents/${resetTarget.id}/reset-password`, {
        newPassword: newPassword.trim() || 'Parent@123',
      });

      setNotice(
        `${res.data.message} New password: ${res.data.temporaryPassword}`
      );
      setResetTarget(null);
      setNewPassword('Parent@123');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to reset password.');
    } finally {
      setSubmittingReset(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold text-legacy-black">Parent Accounts</h2>
        <p className="text-sm text-legacy-muted">
          View combined family accounts, inspect linked siblings, reset login
          passwords, or suspend portal access
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-legacy-red" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2.5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-green-600" />
          <span>{notice}</span>
        </div>
      )}

      {/* Search */}
      <div className="bg-white border border-gray-200 rounded-xl p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by parent name, mobile number, email, or child's name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
          />
        </div>
      </div>

      {/* Parent Cards */}
      {loading ? (
        <div className="bg-white border border-gray-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-legacy-muted">
          <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
          <span>Loading parent accounts...</span>
        </div>
      ) : filteredParents.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-xl p-10 text-center space-y-2">
          <Users className="w-8 h-8 text-gray-300 mx-auto" />
          <p className="text-sm font-semibold text-legacy-black">
            No matching parent accounts found
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredParents.map((parent) => (
            <div
              key={parent.id}
              className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-legacy-black">
                        {parent.fullName}
                      </h3>
                      <StatusBadge
                        label={parent.isActive ? 'ACTIVE' : 'SUSPENDED'}
                        variant={parent.isActive ? 'success' : 'danger'}
                      />
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs text-legacy-muted mt-1.5">
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        <Phone className="w-3.5 h-3.5 text-legacy-black" />
                        {parent.phone} (Login ID)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-legacy-black" />
                        {parent.email}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-legacy-muted">
                  Address: {parent.address} • Last Login: {parent.lastLoginAt}
                </p>

                <div className="pt-2 border-t border-gray-100 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-legacy-muted">
                    Linked Children ({parent.children.length})
                  </p>
                  {parent.children.length === 0 ? (
                    <p className="text-xs text-legacy-muted">
                      No students linked yet.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {parent.children.map((child) => (
                        <div
                          key={child.id}
                          className="p-2.5 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-legacy-black truncate">
                              {child.fullName}{' '}
                              <span className="font-mono font-normal text-legacy-muted">
                                ({child.studentCode})
                              </span>
                            </p>
                            <p className="text-legacy-muted truncate">
                              {child.batchName}
                            </p>
                          </div>
                          <StatusBadge label={child.beltLabel} variant="neutral" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setResetTarget(parent);
                    setNewPassword('Parent@123');
                  }}
                  className="flex-1 h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Reset Password</span>
                </button>

                <button
                  type="button"
                  disabled={updatingId === parent.id}
                  onClick={() => handleToggleActive(parent)}
                  className={`flex-1 h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60 cursor-pointer ${
                    parent.isActive
                      ? 'border-red-200 bg-red-50 text-legacy-red hover:bg-red-100'
                      : 'border-green-200 bg-green-50 text-green-700 hover:bg-green-100'
                  }`}
                >
                  {parent.isActive ? (
                    <>
                      <UserX className="w-3.5 h-3.5" />
                      <span>Suspend Access</span>
                    </>
                  ) : (
                    <>
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Reactivate</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-bold text-legacy-black">
                Reset Parent Password
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setResetTarget(null)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-legacy-muted mb-4">
              Set a new login password for{' '}
              <strong>{resetTarget.fullName}</strong> (Login ID:{' '}
              <span className="font-mono">{resetTarget.phone}</span>).
            </p>

            <form onSubmit={handleResetPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  New Password (min 6 characters) *
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm font-mono focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingReset}
                  className="flex-1 h-11 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
                >
                  {submittingReset ? 'Updating...' : 'Save New Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}