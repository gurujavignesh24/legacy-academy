import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Download,
  Loader2,
  MessageCircle,
  Plus,
  Printer,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';
import { openPrintableFeeReceipt } from '../../utils/feeReceipt';

type FeeStatus = 'PAID' | 'PENDING' | 'OVERDUE';
type PaymentMethod = 'PhonePe / UPI' | 'Cash' | 'Bank Transfer';

const ACADEMY_NAME = 'Legacy Martial Arts Academy';
const UPI_PHONE = '8125422916';

interface FeeRecordItem {
  id: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  parentName?: string;
  parentPhone?: string;
  feeType: 'MONTHLY';
  billingMonth?: string;
  billingLabel: string;
  amount: number;
  dueDate: string;
  status: FeeStatus;
  paymentDate?: string;
  paymentMethod?: PaymentMethod;
  referenceNote?: string;
}

interface StudentOption {
  id: string;
  studentCode: string;
  fullName: string;
  monthlyFee?: number;
}

function getDefaultBillingFields() {
  const now = new Date();
  const year = now.getFullYear();
  const monthNumber = String(now.getMonth() + 1).padStart(2, '0');
  const label = now.toLocaleString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  return {
    billingLabel: label,
    dueDate: `${year}-${monthNumber}-10`,
  };
}

function buildWhatsAppReminderUrl(fee: FeeRecordItem): string | null {
  const digits = (fee.parentPhone ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const intlPhone = digits.length === 10 ? `91${digits}` : digits;
  const greeting = fee.parentName ? `Hello ${fee.parentName},` : 'Hello,';
  const statusLine =
    fee.status === 'OVERDUE'
      ? `is now *OVERDUE* (Due Date: ${fee.dueDate}).`
      : `is due by *${fee.dueDate}*.`;

  const message = [
    greeting,
    '',
    `This is a polite reminder from *${ACADEMY_NAME}* that the monthly fee for *${fee.studentName}* (${fee.studentCode}) for *${fee.billingLabel}* (₹${fee.amount.toLocaleString('en-IN')}) ${statusLine}`,
    '',
    `Kindly pay via PhonePe / UPI (${UPI_PHONE}) or Cash at the dojo and share the payment screenshot here for confirmation.`,
    '',
    'Thank you!',
  ].join('\n');

  return `https://wa.me/${intlPhone}?text=${encodeURIComponent(message)}`;
}

function escapeCsvCell(value: string | number | undefined): string {
  const text = value === undefined || value === null ? '' : String(value);
  if (/[",\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export default function FeesPage() {
  const defaults = useMemo(() => getDefaultBillingFields(), []);

  const [students, setStudents] = useState<StudentOption[]>([]);
  const [fees, setFees] = useState<FeeRecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FeeStatus>('ALL');

  // Confirm Payment Modal state
  const [confirmingFee, setConfirmingFee] = useState<FeeRecordItem | null>(null);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('PhonePe / UPI');
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [referenceNote, setReferenceNote] = useState('');

  // Delete Fee Modal state
  const [feeToDelete, setFeeToDelete] = useState<FeeRecordItem | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Add Monthly Fee Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStudentId, setNewStudentId] = useState('');
  const [newBillingLabel, setNewBillingLabel] = useState(defaults.billingLabel);
  const [newAmount, setNewAmount] = useState('500');
  const [newDueDate, setNewDueDate] = useState(defaults.dueDate);

  useEffect(() => {
    let mounted = true;

    api
      .get<{
        success: boolean;
        fees: FeeRecordItem[];
        students: StudentOption[];
      }>('/fees')
      .then((res) => {
        if (!mounted) return;
        setFees(res.data.fees);
        setStudents(res.data.students);
        if (res.data.students.length > 0) {
          setNewStudentId(res.data.students[0].id);
          setNewAmount(String(res.data.students[0].monthlyFee ?? 500));
        }
      })
      .catch((err) => {
        if (!mounted) return;
        const msg = axios.isAxiosError(err)
          ? (err.response?.data as { message?: string })?.message
          : undefined;
        setError(msg || 'Failed to load monthly fee records from database.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleConfirmPayment = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!confirmingFee) return;

    setSubmitting(true);
    setError('');

    try {
      const response = await api.post<{
        success: boolean;
        payment: {
          feeRecordId: string;
          status: 'PAID';
          paymentDate: string;
          paymentMethod: PaymentMethod;
          referenceNote: string;
        };
      }>(`/fees/${confirmingFee.id}/confirm-payment`, {
        paymentMethod,
        paymentDate,
        referenceNote: referenceNote.trim(),
      });

      const confirmed = response.data.payment;
      setFees((prev) =>
        prev.map((item) =>
          item.id === confirmingFee.id
            ? {
                ...item,
                status: 'PAID',
                paymentMethod: confirmed.paymentMethod,
                paymentDate: confirmed.paymentDate,
                referenceNote: confirmed.referenceNote,
              }
            : item
        )
      );
      setConfirmingFee(null);
      setReferenceNote('');
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to confirm payment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddFeeRecord = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const numericAmount = Number(newAmount);
    if (!newStudentId || !numericAmount || numericAmount <= 0) return;

    setSubmitting(true);
    setError('');

    try {
      const response = await api.post<{
        success: boolean;
        fee: FeeRecordItem;
      }>('/fees', {
        studentId: newStudentId,
        billingLabel: newBillingLabel.trim() || 'Monthly Fee',
        amount: numericAmount,
        dueDate: newDueDate,
      });

      setFees((prev) => [response.data.fee, ...prev]);
      setShowAddModal(false);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to create monthly fee record.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteFee = async () => {
    if (!feeToDelete) return;
    setDeletingId(feeToDelete.id);
    setError('');

    try {
      await api.delete(`/fees/${feeToDelete.id}`);
      setFees((prev) => prev.filter((item) => item.id !== feeToDelete.id));
      setFeeToDelete(null);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to delete fee record.');
    } finally {
      setDeletingId(null);
    }
  };

  const monthOptions = useMemo(() => {
    const map = new Map<string, string>();
    fees.forEach((f) => {
      const key = f.billingMonth || f.billingLabel;
      if (!map.has(key)) {
        map.set(key, f.billingLabel);
      }
    });
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([value, label]) => ({ value, label }));
  }, [fees]);

  const monthScopedFees = useMemo(() => {
    if (monthFilter === 'ALL') return fees;
    return fees.filter(
      (item) => (item.billingMonth || item.billingLabel) === monthFilter
    );
  }, [fees, monthFilter]);

  const filteredFees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return monthScopedFees.filter((item) => {
      const matchesSearch =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.studentCode.toLowerCase().includes(q) ||
        item.billingLabel.toLowerCase().includes(q) ||
        (item.parentPhone ?? '').includes(q);
      const matchesStatus =
        statusFilter === 'ALL' || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [monthScopedFees, searchQuery, statusFilter]);

  const totals = useMemo(() => {
    let collected = 0;
    let pending = 0;
    let overdueCount = 0;
    monthScopedFees.forEach((f) => {
      if (f.status === 'PAID') collected += f.amount;
      else pending += f.amount;
      if (f.status === 'OVERDUE') overdueCount += 1;
    });
    return { collected, pending, overdueCount };
  }, [monthScopedFees]);

  const handleExportCsv = () => {
    if (filteredFees.length === 0) return;

    const headers = [
      'Student Code',
      'Student Name',
      'Parent Name',
      'Parent Phone',
      'Billing Month',
      'Amount (INR)',
      'Due Date',
      'Status',
      'Payment Date',
      'Payment Method',
      'Reference Note',
    ];

    const rows = filteredFees.map((f) => [
      f.studentCode,
      f.studentName,
      f.parentName ?? '',
      f.parentPhone ?? '',
      f.billingLabel,
      f.amount,
      f.dueDate,
      f.status,
      f.paymentDate ?? '',
      f.paymentMethod ?? '',
      f.referenceNote ?? '',
    ]);

    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const suffix = monthFilter === 'ALL' ? 'all-months' : monthFilter;
    link.href = url;
    link.download = `legacy-fees-${suffix}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const getStatusVariant = (status: FeeStatus) => {
    if (status === 'PAID') return 'success';
    if (status === 'PENDING') return 'warning';
    return 'danger';
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Monthly Fees &amp; Payment Records
          </h2>
          <p className="text-sm text-legacy-muted">
            Auto-generated on the 1st of every month; unpaid records turn
            OVERDUE after the due date
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredFees.length === 0}
            className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-gray-300 bg-white text-legacy-black text-sm font-semibold hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAddModal(true)}
            className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Monthly Fee</span>
          </button>
        </div>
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

      {/* Collection Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
            Confirmed Collected
          </p>
          <p className="text-2xl font-extrabold text-green-700 tabular-nums mt-1.5">
            ₹{totals.collected.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-legacy-muted mt-1">
            Verified UPI, PhonePe &amp; Cash receipts
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
            Pending / Unpaid Dues
          </p>
          <p className="text-2xl font-extrabold text-legacy-red tabular-nums mt-1.5">
            ₹{totals.pending.toLocaleString('en-IN')}
          </p>
          <p className="text-xs text-legacy-muted mt-1">
            Awaiting parent payment &amp; confirmation
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-legacy-muted">
            Overdue Records
          </p>
          <p className="text-2xl font-extrabold text-legacy-black tabular-nums mt-1.5">
            {totals.overdueCount}
          </p>
          <p className="text-xs text-legacy-muted mt-1">
            Past due date — send WhatsApp reminder
          </p>
        </div>
      </div>

      {/* Search, Month & Status Filter */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by student name, ID, parent phone, or month..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            aria-label="Filter by Billing Month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
          >
            <option value="ALL">All Months</option>
            {monthOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3">
          <select
            aria-label="Filter by Fee Status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'ALL' | FeeStatus)
            }
            className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
          >
            <option value="ALL">All Statuses</option>
            <option value="PAID">Paid Only</option>
            <option value="PENDING">Pending Only</option>
            <option value="OVERDUE">Overdue Only</option>
          </select>
        </div>
      </div>

      {/* Monthly Fee Records List */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-sm text-legacy-muted">
            <Loader2 className="w-5 h-5 animate-spin text-legacy-black" />
            <span>Loading monthly fee records...</span>
          </div>
        ) : filteredFees.length === 0 ? (
          <div className="p-10 text-center text-sm text-legacy-muted">
            No matching monthly fee records found.
          </div>
        ) : (
          filteredFees.map((fee) => {
            const whatsappUrl = buildWhatsAppReminderUrl(fee);
            return (
              <div
                key={fee.id}
                className="p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3 hover:bg-gray-50/70"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-bold text-legacy-black">
                      {fee.studentName}
                    </p>
                    <span className="text-xs font-mono text-legacy-muted">
                      {fee.studentCode}
                    </span>
                    <StatusBadge label="Monthly" variant="neutral" />
                    <StatusBadge
                      label={fee.status}
                      variant={getStatusVariant(fee.status)}
                    />
                  </div>

                  <p className="text-xs text-legacy-muted">
                    {fee.billingLabel} • Due: {fee.dueDate}
                    {fee.status === 'PAID' && fee.paymentDate
                      ? ` • Paid on ${fee.paymentDate} via ${fee.paymentMethod} (${fee.referenceNote})`
                      : ''}
                  </p>
                </div>

                <div className="flex items-center flex-wrap justify-between md:justify-end gap-2 shrink-0">
                  <span className="text-base font-extrabold text-legacy-black tabular-nums mr-1.5">
                    ₹{fee.amount.toLocaleString('en-IN')}
                  </span>

                  {fee.status === 'PAID' ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 px-3 py-2 rounded-lg bg-green-50 border border-green-200">
                        <CheckCircle2 className="w-4 h-4" />
                        Confirmed
                      </span>
                      <button
                        type="button"
                        onClick={() => openPrintableFeeReceipt(fee)}
                        title="Print or Save PDF Fee Receipt"
                        className="h-10 px-3 rounded-lg border border-gray-300 bg-white text-legacy-black text-xs font-semibold hover:bg-legacy-black hover:text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        <span>Receipt</span>
                      </button>
                    </>
                  ) : (
                    <>
                      {whatsappUrl && (
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Send WhatsApp reminder to ${fee.parentName || fee.parentPhone}`}
                          className="h-10 px-3 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 inline-flex items-center gap-1.5 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span>Remind</span>
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingFee(fee);
                          setPaymentMethod('PhonePe / UPI');
                          setPaymentDate(
                            new Date().toISOString().split('T')[0]
                          );
                          setReferenceNote('');
                        }}
                        className="h-10 px-3.5 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Confirm Payment</span>
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    aria-label={`Delete fee record for ${fee.studentName}`}
                    title="Remove fee record (absent / wrong entry)"
                    onClick={() => setFeeToDelete(fee)}
                    className="inline-flex items-center justify-center h-10 w-10 rounded-lg border border-red-200 bg-white text-legacy-red hover:bg-legacy-red hover:text-white transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Explicit Payment Confirmation Modal */}
      {confirmingFee && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-legacy-black">
                Confirm Monthly Fee Payment
              </h3>
              <button
                type="button"
                aria-label="Close confirmation dialog"
                onClick={() => setConfirmingFee(null)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2 mb-4">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <span>
                Only confirm after verifying the received UPI/PhonePe transfer
                or cash payment of{' '}
                <strong>₹{confirmingFee.amount}</strong> for{' '}
                <strong>{confirmingFee.studentName}</strong>.
              </span>
            </div>

            <form onSubmit={handleConfirmPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Payment Method *
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod)
                  }
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                >
                  <option value="PhonePe / UPI">PhonePe / UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Payment Date *
                </label>
                <input
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  UPI Transaction ID / Receipt Note
                </label>
                <input
                  type="text"
                  placeholder="e.g., PhonePe Ref #829104 or Cash Receipt"
                  value={referenceNote}
                  onChange={(e) => setReferenceNote(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmingFee(null)}
                  className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Saving...' : 'Mark as Paid'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Monthly Fee Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-legacy-black">
                Add Monthly Fee Record
              </h3>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddFeeRecord} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Select Student *
                </label>
                <select
                  value={newStudentId}
                  onChange={(e) => {
                    const selectedId = e.target.value;
                    setNewStudentId(selectedId);
                    const found = students.find((s) => s.id === selectedId);
                    if (found && found.monthlyFee !== undefined) {
                      setNewAmount(String(found.monthlyFee));
                    }
                  }}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Billing Month *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., January 2027"
                    value={newBillingLabel}
                    onChange={(e) => setNewBillingLabel(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Monthly Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={newAmount}
                    onChange={(e) => setNewAmount(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Due Date *
                </label>
                <input
                  type="date"
                  required
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 h-11 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Adding...' : 'Add Monthly Fee'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Fee Confirmation Modal */}
      {feeToDelete && (
        <div className="fixed inset-0 z-[60] bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 text-legacy-red flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-legacy-black">
                  Remove Fee Record?
                </h3>
                <p className="text-sm text-legacy-muted mt-1">
                  Delete the{' '}
                  <strong className="text-legacy-black">
                    ₹{feeToDelete.amount.toLocaleString('en-IN')}
                  </strong>{' '}
                  ({feeToDelete.billingLabel}) fee record for{' '}
                  <strong className="text-legacy-black">
                    {feeToDelete.studentName}
                  </strong>
                  ? It will not be re-added for this month.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deletingId === feeToDelete.id}
                onClick={() => setFeeToDelete(null)}
                className="h-10 px-4 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-50 disabled:opacity-60 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingId === feeToDelete.id}
                onClick={handleDeleteFee}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
              >
                {deletingId === feeToDelete.id ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}