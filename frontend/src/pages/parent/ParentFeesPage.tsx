import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Receipt,
  Smartphone,
  User,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

type FeeStatus = 'PAID' | 'PENDING' | 'OVERDUE';

interface ParentFeeRecord {
  id: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  billingLabel: string;
  amount: number;
  dueDate: string;
  status: FeeStatus;
  paymentDate?: string;
  paymentMethod?: string;
  referenceNote?: string;
}

export default function ParentFeesPage() {
  const { user, selectedChild, selectChild } = useAuth();
  const [fees, setFees] = useState<ParentFeeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FeeStatus>('ALL');

  useEffect(() => {
    let mounted = true;

    api
      .get<{ success: boolean; fees: ParentFeeRecord[] }>('/fees/parent')
      .then((res) => {
        if (!mounted) return;
        setFees(res.data.fees);
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load monthly fee history.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const childFees = useMemo(() => {
    if (!selectedChild) return fees;
    return fees.filter((item) => item.studentId === selectedChild.id);
  }, [fees, selectedChild]);

  const visibleFees = useMemo(() => {
    if (statusFilter === 'ALL') return childFees;
    return childFees.filter((item) => item.status === statusFilter);
  }, [childFees, statusFilter]);

  const summary = useMemo(() => {
    let paidTotal = 0;
    let pendingTotal = 0;
    let pendingCount = 0;

    childFees.forEach((f) => {
      if (f.status === 'PAID') {
        paidTotal += f.amount;
      } else {
        pendingTotal += f.amount;
        pendingCount += 1;
      }
    });

    return { paidTotal, pendingTotal, pendingCount };
  }, [childFees]);

  const getStatusVariant = (status: FeeStatus) => {
    if (status === 'PAID') return 'success';
    if (status === 'PENDING') return 'warning';
    return 'danger';
  };

  return (
    <div className="space-y-5">
      {/* Header + Child Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Monthly Fees &amp; Payment Receipts
          </h2>
          <p className="text-sm text-legacy-muted">
            Review monthly training dues and instructor-verified payment
            receipts
          </p>
        </div>

        {user?.children && user.children.length > 1 && selectedChild && (
          <div className="flex flex-wrap gap-2">
            {user.children.map((child) => {
              const active = child.id === selectedChild.id;
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => selectChild(child.id)}
                  className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border cursor-pointer ${
                    active
                      ? 'bg-legacy-black text-white border-legacy-black'
                      : 'bg-white text-legacy-black border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  <span>{child.fullName}</span>
                </button>
              );
            })}
          </div>
        )}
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

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
            Total Paid
          </p>
          <p className="text-2xl font-extrabold text-green-700 tabular-nums mt-1.5">
            ₹{summary.paidTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-legacy-muted mt-1">
            Confirmed monthly fee receipts
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
            Pending Dues
          </p>
          <p
            className={`text-2xl font-extrabold tabular-nums mt-1.5 ${
              summary.pendingTotal > 0 ? 'text-legacy-red' : 'text-green-700'
            }`}
          >
            ₹{summary.pendingTotal.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-legacy-muted mt-1">
            {summary.pendingCount === 0
              ? 'All monthly fees up to date'
              : `${summary.pendingCount} unpaid monthly record${summary.pendingCount > 1 ? 's' : ''}`}
          </p>
        </div>

        <div className="bg-gray-50 border border-gray-200 rounded-xl p-5 flex flex-col justify-center gap-1.5">
          <p className="text-xs font-bold text-legacy-black inline-flex items-center gap-1.5">
            <Smartphone className="w-4 h-4 text-legacy-red shrink-0" />
            Direct PhonePe / UPI or Cash
          </p>
          <p className="text-xs text-legacy-muted leading-relaxed">
            Pay monthly fees directly via PhonePe/UPI or at the dojo. Receipts
            update here once confirmed by the instructor.
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-3 bg-white border border-gray-200 rounded-xl px-4 py-3">
        <span className="text-xs font-bold uppercase tracking-wide text-legacy-muted inline-flex items-center gap-1.5">
          <Receipt className="w-4 h-4" />
          Fee History ({visibleFees.length})
        </span>
        <select
          aria-label="Filter fee status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | FeeStatus)}
          className="h-9 px-3 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black focus:outline-none focus:border-legacy-black"
        >
          <option value="ALL">All Records</option>
          <option value="PAID">Paid Only</option>
          <option value="PENDING">Pending Only</option>
          <option value="OVERDUE">Overdue Only</option>
        </select>
      </div>

      {/* Fee Records List */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-legacy-muted">
            <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
            <span>Loading monthly fee records...</span>
          </div>
        ) : visibleFees.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CreditCard className="w-8 h-8 text-gray-300 mx-auto" />
            <p className="text-sm font-semibold text-legacy-black">
              No monthly fee records found
            </p>
          </div>
        ) : (
          visibleFees.map((fee) => (
            <div
              key={fee.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-bold text-legacy-black">
                    {fee.billingLabel}
                  </p>
                  <StatusBadge label="Monthly" variant="neutral" />
                  <StatusBadge
                    label={fee.status}
                    variant={getStatusVariant(fee.status)}
                  />
                </div>
                <p className="text-xs text-legacy-muted">
                  Due Date: {fee.dueDate}
                  {fee.status === 'PAID' && fee.paymentDate
                    ? ` • Paid on ${fee.paymentDate} via ${fee.paymentMethod} (${fee.referenceNote})`
                    : ' • Awaiting payment confirmation'}
                </p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <span className="text-base font-extrabold text-legacy-black tabular-nums">
                  ₹{fee.amount.toLocaleString('en-IN')}
                </span>
                {fee.status === 'PAID' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-lg">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Receipt Confirmed
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}