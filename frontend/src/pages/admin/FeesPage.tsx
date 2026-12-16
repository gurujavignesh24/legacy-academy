import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Plus,
  Search,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import {
  getPreviewStudents,
  savePreviewStudents,
} from '../../utils/previewStore';

type FeeStatus = 'PAID' | 'PENDING' | 'OVERDUE';
type FeeType = 'MONTHLY' | 'ADMISSION';
type PaymentMethod = 'PhonePe / UPI' | 'Cash' | 'Bank Transfer';

interface FeeRecordItem {
  id: string;
  studentId: string;
  studentCode: string;
  studentName: string;
  feeType: FeeType;
  billingLabel: string; // e.g. "December 2026"
  amount: number;
  dueDate: string;
  status: FeeStatus;
  paymentDate?: string;
  paymentMethod?: PaymentMethod;
  referenceNote?: string;
}

const FEES_STORAGE_KEY = 'legacy_preview_fees_v1';

const INITIAL_FEES: FeeRecordItem[] = [
  {
    id: 'fee-001',
    studentId: 'stu-001',
    studentCode: 'LEG-2026-001',
    studentName: 'Aarav Kumar',
    feeType: 'MONTHLY',
    billingLabel: 'December 2026',
    amount: 500,
    dueDate: '2026-12-10',
    status: 'PAID',
    paymentDate: '2026-12-04',
    paymentMethod: 'PhonePe / UPI',
    referenceNote: 'UPI Ref #438192',
  },
  {
    id: 'fee-002',
    studentId: 'stu-002',
    studentCode: 'LEG-2026-002',
    studentName: 'Ananya Kumar',
    feeType: 'MONTHLY',
    billingLabel: 'December 2026',
    amount: 500,
    dueDate: '2026-12-10',
    status: 'PENDING',
  },
  {
    id: 'fee-003',
    studentId: 'stu-003',
    studentCode: 'LEG-2026-003',
    studentName: 'Rohan Varma',
    feeType: 'MONTHLY',
    billingLabel: 'December 2026',
    amount: 500,
    dueDate: '2026-12-10',
    status: 'PAID',
    paymentDate: '2026-12-05',
    paymentMethod: 'Cash',
    referenceNote: 'Paid at dojo',
  },
  {
    id: 'fee-004',
    studentId: 'stu-004',
    studentCode: 'LEG-2026-004',
    studentName: 'Sneha Rao',
    feeType: 'ADMISSION',
    billingLabel: 'Admission + Dec 2026',
    amount: 1500,
    dueDate: '2026-12-09',
    status: 'OVERDUE',
  },
];

function loadFees(): FeeRecordItem[] {
  try {
    const raw = localStorage.getItem(FEES_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(FEES_STORAGE_KEY, JSON.stringify(INITIAL_FEES));
      return INITIAL_FEES;
    }
    return JSON.parse(raw) as FeeRecordItem[];
  } catch {
    return INITIAL_FEES;
  }
}

export default function FeesPage() {
  const students = useMemo(() => getPreviewStudents(), []);
  const [fees, setFees] = useState<FeeRecordItem[]>(() => loadFees());
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FeeStatus>('ALL');

  // Confirm Payment Modal state
  const [confirmingFee, setConfirmingFee] = useState<FeeRecordItem | null>(null);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('PhonePe / UPI');
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [referenceNote, setReferenceNote] = useState('');

  // Add Fee Record Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newStudentId, setNewStudentId] = useState(students[0]?.id || '');
  const [newFeeType, setNewFeeType] = useState<FeeType>('MONTHLY');
  const [newBillingLabel, setNewBillingLabel] = useState('January 2027');
  const [newAmount, setNewAmount] = useState('500');
  const [newDueDate, setNewDueDate] = useState('2027-01-10');

  const persistFees = (updated: FeeRecordItem[]) => {
    setFees(updated);
    localStorage.setItem(FEES_STORAGE_KEY, JSON.stringify(updated));
  };

  const syncStudentFeeStatus = (studentId: string, updatedFees: FeeRecordItem[]) => {
    const studentFees = updatedFees.filter((f) => f.studentId === studentId);
    const hasOverdue = studentFees.some((f) => f.status === 'OVERDUE');
    const hasPending = studentFees.some((f) => f.status === 'PENDING');
    const nextStatus: FeeStatus = hasOverdue
      ? 'OVERDUE'
      : hasPending
        ? 'PENDING'
        : 'PAID';

    const allStudents = getPreviewStudents().map((s) =>
      s.id === studentId ? { ...s, feeStatus: nextStatus } : s
    );
    savePreviewStudents(allStudents);
  };

  const handleConfirmPayment = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!confirmingFee) return;

    const updated = fees.map((item) =>
      item.id === confirmingFee.id
        ? {
            ...item,
            status: 'PAID' as const,
            paymentMethod,
            paymentDate,
            referenceNote: referenceNote.trim() || 'Confirmed by instructor',
          }
        : item
    );

    persistFees(updated);
    syncStudentFeeStatus(confirmingFee.studentId, updated);
    setConfirmingFee(null);
    setReferenceNote('');
  };

  const handleAddFeeRecord = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const targetStudent = students.find((s) => s.id === newStudentId);
    const numericAmount = Number(newAmount);
    if (!targetStudent || !numericAmount || numericAmount <= 0) return;

    const newRecord: FeeRecordItem = {
      id: `fee-${Date.now()}`,
      studentId: targetStudent.id,
      studentCode: targetStudent.studentCode,
      studentName: targetStudent.fullName,
      feeType: newFeeType,
      billingLabel: newBillingLabel.trim() || 'Monthly Fee',
      amount: numericAmount,
      dueDate: newDueDate,
      status: 'PENDING',
    };

    const updated = [newRecord, ...fees];
    persistFees(updated);
    syncStudentFeeStatus(targetStudent.id, updated);
    setShowAddModal(false);
  };

  const filteredFees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return fees.filter((item) => {
      const matchesSearch =
        !q ||
        item.studentName.toLowerCase().includes(q) ||
        item.studentCode.toLowerCase().includes(q) ||
        item.billingLabel.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === 'ALL' || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [fees, searchQuery, statusFilter]);

  const totals = useMemo(() => {
    let collected = 0;
    let pending = 0;
    let overdueCount = 0;
    fees.forEach((f) => {
      if (f.status === 'PAID') collected += f.amount;
      else pending += f.amount;
      if (f.status === 'OVERDUE') overdueCount += 1;
    });
    return { collected, pending, overdueCount };
  }, [fees]);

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
            Fees &amp; Payment Records
          </h2>
          <p className="text-sm text-legacy-muted">
            Track admission and monthly dues with verified direct UPI/Cash
            payment confirmation
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Fee Record</span>
        </button>
      </div>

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
            Requires immediate parent reminder
          </p>
        </div>
      </div>

      {/* Search & Status Filter */}
      <div className="bg-white border border-gray-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by student name, ID, or billing month..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-11 pl-10 pr-3.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
          />
        </div>
        <div className="sm:col-span-4">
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

      {/* Fee Records List */}
      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden divide-y divide-gray-100">
        {filteredFees.map((fee) => (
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
                <StatusBadge
                  label={fee.feeType === 'ADMISSION' ? 'Admission' : 'Monthly'}
                  variant="neutral"
                />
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

            <div className="flex items-center justify-between md:justify-end gap-4 shrink-0">
              <span className="text-base font-extrabold text-legacy-black tabular-nums">
                ₹{fee.amount.toLocaleString('en-IN')}
              </span>

              {fee.status === 'PAID' ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-700 px-3 py-2 rounded-lg bg-green-50 border border-green-200">
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmed
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingFee(fee);
                    setPaymentMethod('PhonePe / UPI');
                    setPaymentDate(new Date().toISOString().split('T')[0]);
                    setReferenceNote('');
                  }}
                  className="h-10 px-3.5 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Confirm Payment</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Explicit Payment Confirmation Modal */}
      {confirmingFee && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-legacy-black">
                Confirm Fee Payment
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
                  className="flex-1 h-11 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 cursor-pointer"
                >
                  Mark as Paid
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Fee Record Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-legacy-black">
                Create Fee Record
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
                  onChange={(e) => setNewStudentId(e.target.value)}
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
                    Fee Type *
                  </label>
                  <select
                    value={newFeeType}
                    onChange={(e) => {
                      const next = e.target.value as FeeType;
                      setNewFeeType(next);
                      setNewAmount(next === 'ADMISSION' ? '1500' : '500');
                    }}
                    className="w-full h-11 px-3 rounded-lg border border-gray-300 bg-white text-sm focus:outline-none focus:border-legacy-black"
                  >
                    <option value="MONTHLY">Monthly Fee</option>
                    <option value="ADMISSION">Admission Fee</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-legacy-black mb-1">
                    Amount (₹) *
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
                  Billing Period / Label *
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
                  className="flex-1 h-11 rounded-lg bg-legacy-red text-white text-sm font-semibold hover:bg-legacy-red-hover cursor-pointer"
                >
                  Add Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}