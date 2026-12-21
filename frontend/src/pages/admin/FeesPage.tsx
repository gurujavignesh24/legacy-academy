import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  Loader2,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import api from '../../services/api';
import { openPrintableFeeReceipt } from '../../utils/feeReceipt';

type FeeStatus = 'PAID' | 'PENDING' | 'OVERDUE';
type PaymentMethod = 'PhonePe / UPI' | 'Cash' | 'Bank Transfer';
type ProofStatus = 'NONE' | 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';

const ACADEMY_NAME = 'Legacy Martial Arts Academy';
const FALLBACK_UPI_PHONE = '8125422916';

interface PaymentSettingsDto {
  upiId: string;
  payeeName: string;
  qrImageUrl: string;
  notes: string;
}

interface LatestProofDto {
  id: string;
  amountPaid: number;
  utrNumber: string;
  screenshotUrl: string;
  status: ProofStatus;
  reviewNote: string;
  submittedAt: string;
}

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
  latestProof?: LatestProofDto | null;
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

function buildWhatsAppReminderUrl(
  fee: FeeRecordItem,
  activeUpi: string
): string | null {
  const digits = (fee.parentPhone ?? '').replace(/\D/g, '');
  if (!digits) return null;
  const intlPhone = digits.length === 10 ? `91${digits}` : digits;
  const greeting = fee.parentName ? `Hello ${fee.parentName},` : 'Hello,';
  const statusLine =
    fee.status === 'OVERDUE'
      ? `is now *OVERDUE* (Due Date: ${fee.dueDate}).`
      : `is due by *${fee.dueDate}*.`;
  const upiLabel = activeUpi || FALLBACK_UPI_PHONE;

  const message = [
    greeting,
    '',
    `This is a polite reminder from *${ACADEMY_NAME}* that the monthly fee for *${fee.studentName}* (${fee.studentCode}) for *${fee.billingLabel}* (₹${fee.amount.toLocaleString('en-IN')}) ${statusLine}`,
    '',
    `Kindly pay via PhonePe / UPI (${upiLabel}) or Cash at the dojo and submit the payment screenshot & UTR in the Parent Portal for confirmation.`,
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

  // UPI Payment Settings state
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsDto>({
    upiId: '',
    payeeName: ACADEMY_NAME,
    qrImageUrl: '',
    notes: '',
  });
  const [showUpiModal, setShowUpiModal] = useState(false);
  const [upiDraft, setUpiDraft] = useState<PaymentSettingsDto>({
    upiId: '',
    payeeName: ACADEMY_NAME,
    qrImageUrl: '',
    notes: '',
  });
  const [savingUpi, setSavingUpi] = useState(false);

  // Proof review state
  const [reviewingProofId, setReviewingProofId] = useState<string | null>(null);
  const [previewProof, setPreviewProof] = useState<{
    title: string;
    utrNumber: string;
    amountPaid: number;
    screenshotUrl: string;
  } | null>(null);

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
        paymentSettings?: PaymentSettingsDto | null;
      }>('/fees')
      .then((res) => {
        if (!mounted) return;
        setFees(res.data.fees);
        setStudents(res.data.students);
        if (res.data.paymentSettings) {
          const loaded: PaymentSettingsDto = {
            upiId: res.data.paymentSettings.upiId || '',
            payeeName: res.data.paymentSettings.payeeName || ACADEMY_NAME,
            qrImageUrl: res.data.paymentSettings.qrImageUrl || '',
            notes: res.data.paymentSettings.notes || '',
          };
          setPaymentSettings(loaded);
          setUpiDraft(loaded);
        }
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

  const pendingProofs = useMemo(
    () =>
      fees
        .filter(
          (f) =>
            f.status !== 'PAID' &&
            f.latestProof?.status === 'PENDING_VERIFICATION'
        )
        .map((f) => ({ fee: f, proof: f.latestProof! })),
    [fees]
  );

  const handleQrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_500_000) {
      setError('QR image must be under 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUpiDraft((prev) => ({ ...prev, qrImageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveUpiSettings = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSavingUpi(true);
    setError('');

    try {
      const res = await api.put<{
        success: boolean;
        settings: PaymentSettingsDto;
      }>('/fees/payment-settings', {
        upiId: upiDraft.upiId.trim(),
        payeeName: upiDraft.payeeName.trim() || ACADEMY_NAME,
        qrImageUrl: upiDraft.qrImageUrl || null,
        notes: upiDraft.notes.trim() || null,
      });

      setPaymentSettings(res.data.settings);
      setUpiDraft(res.data.settings);
      setShowUpiModal(false);
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to save UPI payment settings.');
    } finally {
      setSavingUpi(false);
    }
  };

  const handleApproveProof = async (fee: FeeRecordItem, proofId: string) => {
    setReviewingProofId(proofId);
    setError('');
    try {
      const res = await api.post<{
        success: boolean;
        feeRecordId: string;
        paymentDate: string;
        paymentMethod: PaymentMethod;
        referenceNote: string;
      }>(`/fees/proofs/${proofId}/approve`);

      setFees((prev) =>
        prev.map((item) =>
          item.id === fee.id
            ? {
                ...item,
                status: 'PAID',
                paymentDate: res.data.paymentDate,
                paymentMethod: res.data.paymentMethod,
                referenceNote: res.data.referenceNote,
                latestProof: item.latestProof
                  ? { ...item.latestProof, status: 'APPROVED' }
                  : null,
              }
            : item
        )
      );
      if (previewProof?.utrNumber === fee.latestProof?.utrNumber) {
        setPreviewProof(null);
      }
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to approve payment proof.');
    } finally {
      setReviewingProofId(null);
    }
  };

  const handleRejectProof = async (fee: FeeRecordItem, proofId: string) => {
    setReviewingProofId(proofId);
    setError('');
    try {
      const res = await api.post<{
        success: boolean;
        proof: { id: string; status: ProofStatus; reviewNote: string };
      }>(`/fees/proofs/${proofId}/reject`, {
        reviewNote:
          'UTR or screenshot could not be matched. Please re-upload clear proof.',
      });

      setFees((prev) =>
        prev.map((item) =>
          item.id === fee.id && item.latestProof
            ? {
                ...item,
                latestProof: {
                  ...item.latestProof,
                  status: res.data.proof.status,
                  reviewNote: res.data.proof.reviewNote,
                },
              }
            : item
        )
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to reject payment proof.');
    } finally {
      setReviewingProofId(null);
    }
  };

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
            Active UPI:{' '}
            <strong className="text-legacy-black font-mono">
              {paymentSettings.upiId || `${FALLBACK_UPI_PHONE} (fallback)`}
            </strong>{' '}
            • Verify parent payment proofs &amp; issue PDF receipts
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setUpiDraft(paymentSettings);
              setShowUpiModal(true);
            }}
            className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-gray-300 bg-white text-legacy-black text-sm font-semibold hover:bg-gray-50 cursor-pointer"
          >
            <QrCode className="w-4 h-4 text-legacy-red" />
            <span>UPI Settings</span>
          </button>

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

      {/* Pending Verification Queue */}
      {pendingProofs.length > 0 && (
        <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-700" />
              <h3 className="text-sm font-bold text-amber-950">
                Pending Payment Verification ({pendingProofs.length})
              </h3>
            </div>
            <span className="text-xs text-amber-800">
              Approving marks the fee PAID and unlocks the PDF receipt
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {pendingProofs.map(({ fee, proof }) => (
              <div
                key={proof.id}
                className="bg-white border border-amber-200 rounded-xl p-3.5 flex items-start justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-sm font-bold text-legacy-black truncate">
                    {fee.studentName}{' '}
                    <span className="font-mono text-xs text-legacy-muted">
                      ({fee.studentCode})
                    </span>
                  </p>
                  <p className="text-xs text-legacy-muted">
                    {fee.billingLabel} •{' '}
                    <strong className="text-legacy-black">
                      ₹{proof.amountPaid.toLocaleString('en-IN')}
                    </strong>{' '}
                    • UTR: <span className="font-mono">{proof.utrNumber}</span>
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewProof({
                        title: `${fee.studentName} — ${fee.billingLabel}`,
                        utrNumber: proof.utrNumber,
                        amountPaid: proof.amountPaid,
                        screenshotUrl: proof.screenshotUrl,
                      })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-legacy-red underline cursor-pointer mt-0.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View Screenshot</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={reviewingProofId === proof.id}
                    onClick={() => handleApproveProof(fee, proof.id)}
                    className="h-9 px-3 rounded-lg bg-green-600 text-white text-xs font-semibold hover:bg-green-700 disabled:opacity-60 cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    aria-label={`Reject proof for ${fee.studentName}`}
                    disabled={reviewingProofId === proof.id}
                    onClick={() => handleRejectProof(fee, proof.id)}
                    className="h-9 px-2.5 rounded-lg border border-red-200 bg-red-50 text-legacy-red text-xs font-semibold hover:bg-legacy-red hover:text-white disabled:opacity-60 cursor-pointer"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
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
            const whatsappUrl = buildWhatsAppReminderUrl(
              fee,
              paymentSettings.upiId
            );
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
                    {fee.status !== 'PAID' &&
                      fee.latestProof?.status === 'PENDING_VERIFICATION' && (
                        <StatusBadge
                          label="Proof Pending"
                          variant="warning"
                        />
                      )}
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
                          setReferenceNote(fee.latestProof?.utrNumber || '');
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

      {/* Editable UPI Settings Modal */}
      {showUpiModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-legacy-black">
                UPI &amp; QR Payment Settings
              </h3>
              <button
                type="button"
                aria-label="Close UPI settings"
                onClick={() => setShowUpiModal(false)}
                className="p-1 text-gray-400 hover:text-legacy-black cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUpiSettings} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Active UPI ID *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., 8125422916@ybl or newbank@okaxis"
                  value={upiDraft.upiId}
                  onChange={(e) =>
                    setUpiDraft((prev) => ({ ...prev, upiId: e.target.value }))
                  }
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Payee Name *
                </label>
                <input
                  type="text"
                  required
                  value={upiDraft.payeeName}
                  onChange={(e) =>
                    setUpiDraft((prev) => ({
                      ...prev,
                      payeeName: e.target.value,
                    }))
                  }
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Custom QR Image Override (optional)
                </label>
                <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-xs font-semibold text-legacy-black hover:bg-gray-100 cursor-pointer">
                  <Upload className="w-4 h-4 text-legacy-red" />
                  <span>
                    {upiDraft.qrImageUrl ? 'Replace QR Image' : 'Upload QR Image'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleQrUpload}
                    className="hidden"
                  />
                </label>
                {upiDraft.qrImageUrl && (
                  <div className="mt-2 flex items-center justify-between gap-3">
                    <img
                      src={upiDraft.qrImageUrl}
                      alt="Uploaded QR preview"
                      className="h-20 w-20 object-contain rounded-lg border border-gray-200 bg-white p-1"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setUpiDraft((prev) => ({ ...prev, qrImageUrl: '' }))
                      }
                      className="text-xs font-semibold text-legacy-red underline cursor-pointer"
                    >
                      Remove (use auto UPI QR)
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-legacy-black mb-1">
                  Note for Parents (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g., Updated bank account — please verify name before paying"
                  value={upiDraft.notes}
                  onChange={(e) =>
                    setUpiDraft((prev) => ({ ...prev, notes: e.target.value }))
                  }
                  className="w-full h-11 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                />
              </div>

              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowUpiModal(false)}
                  className="flex-1 h-11 rounded-lg border border-gray-300 text-sm font-semibold text-legacy-black hover:bg-gray-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUpi}
                  className="flex-1 h-11 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover disabled:opacity-60 cursor-pointer"
                >
                  {savingUpi ? 'Saving...' : 'Save UPI Settings'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Proof Screenshot Preview Modal */}
      {previewProof && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-5 py-3.5 bg-legacy-black text-white flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold">{previewProof.title}</h3>
                <p className="text-xs text-gray-300 font-mono">
                  UTR: {previewProof.utrNumber} • ₹
                  {previewProof.amountPaid.toLocaleString('en-IN')}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close proof preview"
                onClick={() => setPreviewProof(null)}
                className="p-1.5 rounded-lg text-gray-300 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 bg-gray-100 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img
                src={previewProof.screenshotUrl}
                alt="Payment proof screenshot"
                className="max-w-full max-h-[68vh] object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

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