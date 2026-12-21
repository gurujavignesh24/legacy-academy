import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Loader2,
  Printer,
  QrCode,
  Receipt,
  Smartphone,
  Upload,
  User,
  X,
} from 'lucide-react';
import StatusBadge from '../../components/StatusBadge';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

type FeeStatus = 'PAID' | 'PENDING' | 'OVERDUE';
type ProofStatus = 'NONE' | 'PENDING_VERIFICATION' | 'APPROVED' | 'REJECTED';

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
  latestProof?: LatestProofDto | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildUpiIntentUrl(settings: PaymentSettingsDto | null, fee: ParentFeeRecord): string {
  if (!settings?.upiId) return '';
  const params = new URLSearchParams({
    pa: settings.upiId.trim(),
    pn: (settings.payeeName || 'Legacy Martial Arts Academy').trim(),
    am: String(fee.amount),
    cu: 'INR',
    tn: `${fee.studentCode} ${fee.billingLabel} Fee`,
  });
  return `upi://pay?${params.toString()}`;
}

function buildQrImageSrc(settings: PaymentSettingsDto | null, fee: ParentFeeRecord): string {
  if (settings?.qrImageUrl) return settings.qrImageUrl;
  const upiUrl = buildUpiIntentUrl(settings, fee);
  if (!upiUrl) return '';
  return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(upiUrl)}`;
}

export default function ParentFeesPage() {
  const { user, selectedChild, selectChild } = useAuth();
  const [fees, setFees] = useState<ParentFeeRecord[]>([]);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | FeeStatus>('ALL');
  const [copiedUpi, setCopiedUpi] = useState(false);

  // UPI QR & Proof submission modal state
  const [activeFee, setActiveFee] = useState<ParentFeeRecord | null>(null);
  const [utrNumber, setUtrNumber] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [submittingProof, setSubmittingProof] = useState(false);
  const [proofError, setProofError] = useState('');
  const [proofSuccess, setProofSuccess] = useState('');

  const loadFees = async (mountedRef?: { current: boolean }) => {
    try {
      const res = await api.get<{
        success: boolean;
        fees: ParentFeeRecord[];
        paymentSettings?: PaymentSettingsDto | null;
      }>('/fees/parent');
      if (mountedRef && !mountedRef.current) return;
      setFees(res.data.fees);
      setPaymentSettings(res.data.paymentSettings ?? null);
    } catch (err) {
      if (mountedRef && !mountedRef.current) return;
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setError(msg || 'Failed to load monthly fee history.');
    } finally {
      if (!mountedRef || mountedRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    const mountedRef = { current: true };
    loadFees(mountedRef);
    return () => {
      mountedRef.current = false;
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

  const openUpiModal = (fee: ParentFeeRecord) => {
    setActiveFee(fee);
    setUtrNumber(fee.latestProof?.utrNumber || '');
    setScreenshotUrl('');
    setProofError('');
    setProofSuccess('');
    setCopiedUpi(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_500_000) {
      setProofError('Screenshot must be under 2.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setScreenshotUrl(reader.result);
        setProofError('');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyUpi = async () => {
    if (!paymentSettings?.upiId) return;
    try {
      await navigator.clipboard.writeText(paymentSettings.upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      setCopiedUpi(false);
    }
  };

  const handleSubmitProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeFee) return;
    setProofError('');
    setProofSuccess('');

    if (!screenshotUrl) {
      setProofError('Please upload your payment screenshot before submitting.');
      return;
    }

    setSubmittingProof(true);
    try {
      const res = await api.post<{ success: boolean; proof: LatestProofDto }>(
        `/fees/${activeFee.id}/submit-proof`,
        {
          utrNumber: utrNumber.trim(),
          screenshotUrl,
          amountPaid: activeFee.amount,
        }
      );

      setFees((prev) =>
        prev.map((item) =>
          item.id === activeFee.id
            ? { ...item, latestProof: res.data.proof }
            : item
        )
      );
      setProofSuccess('Payment proof submitted for instructor verification.');
      setActiveFee((prev) =>
        prev ? { ...prev, latestProof: res.data.proof } : null
      );
    } catch (err) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data as { message?: string })?.message
        : undefined;
      setProofError(msg || 'Failed to submit payment proof.');
    } finally {
      setSubmittingProof(false);
    }
  };

  const handleDownloadPdfReceipt = (fee: ParentFeeRecord) => {
    const receiptNo = `LEG-RCP-${fee.id.slice(-6).toUpperCase()}`;
    const parentName = user?.fullName || 'Parent / Guardian';
    const amountFormatted = `₹${fee.amount.toLocaleString('en-IN')}`;
    const paidDate = fee.paymentDate || fee.dueDate;
    const method = fee.paymentMethod || 'Confirmed';
    const refText = fee.referenceNote || 'Verified by Instructor';

    const receiptWindow = window.open('', '_blank', 'width=820,height=920');
    if (!receiptWindow) {
      setError(
        'Pop-up was blocked by your browser. Please allow pop-ups to print or save the PDF receipt.'
      );
      return;
    }

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Fee Receipt - ${escapeHtml(receiptNo)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; background: #f3f4f6; color: #111827; padding: 28px; }
    .receipt { max-width: 720px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 14px; overflow: hidden; }
    .header { background: #111111; color: #ffffff; padding: 24px 28px; border-bottom: 4px solid #dc2626; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .brand h1 { font-size: 20px; font-weight: 800; }
    .brand p { font-size: 12px; color: #d1d5db; margin-top: 4px; line-height: 1.45; }
    .badge { background: #16a34a; color: #ffffff; font-size: 11px; font-weight: 800; padding: 6px 12px; border-radius: 999px; text-transform: uppercase; }
    .body { padding: 26px 28px; }
    .meta-row { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 12px; padding-bottom: 18px; border-bottom: 1px solid #e5e7eb; margin-bottom: 20px; font-size: 13px; }
    .meta-row strong { display: block; font-size: 11px; text-transform: uppercase; color: #6b7280; margin-bottom: 3px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin-bottom: 22px; }
    .box { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 10px; padding: 12px 14px; }
    .box .label { font-size: 11px; text-transform: uppercase; color: #6b7280; font-weight: 700; }
    .box .value { font-size: 14px; font-weight: 700; color: #111827; margin-top: 4px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 22px; }
    th { text-align: left; font-size: 11px; text-transform: uppercase; color: #6b7280; background: #f9fafb; padding: 10px 12px; border-top: 1px solid #e5e7eb; border-bottom: 1px solid #e5e7eb; }
    td { padding: 12px; font-size: 14px; border-bottom: 1px solid #f3f4f6; }
    .amount-col { text-align: right; font-weight: 800; font-variant-numeric: tabular-nums; }
    .total-row td { background: #fef2f2; font-weight: 800; color: #111827; border-top: 2px solid #dc2626; border-bottom: none; }
    .footer { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; padding-top: 18px; border-top: 1px dashed #d1d5db; font-size: 12px; color: #4b5563; }
    .signature { text-align: right; }
    .signature strong { display: block; color: #111827; font-size: 13px; margin-bottom: 2px; }
    .actions { max-width: 720px; margin: 16px auto 0; display: flex; justify-content: flex-end; gap: 10px; }
    .btn { padding: 10px 18px; border-radius: 8px; border: none; font-size: 13px; font-weight: 700; cursor: pointer; }
    .btn-primary { background: #dc2626; color: #ffffff; }
    .btn-secondary { background: #ffffff; color: #111827; border: 1px solid #d1d5db; }
    @media print { body { background: #ffffff; padding: 0; } .receipt { border: none; } .actions { display: none; } }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <div class="brand">
        <h1>LEGACY MARTIAL ARTS ACADEMY</h1>
        <p>Affiliated to APIOSSKA • Okinawan Shorinryu Seibukan Karate<br/>Gym Hall, L.N. Gardens, STBL, Duvvada Road, Visakhapatnam - 530047</p>
      </div>
      <span class="badge">PAID RECEIPT</span>
    </div>
    <div class="body">
      <div class="meta-row">
        <div><strong>Receipt Number</strong><span>${escapeHtml(receiptNo)}</span></div>
        <div><strong>Payment Date</strong><span>${escapeHtml(paidDate)}</span></div>
        <div><strong>Payment Method</strong><span>${escapeHtml(method)}</span></div>
      </div>
      <div class="grid">
        <div class="box"><div class="label">Student Name</div><div class="value">${escapeHtml(fee.studentName)}</div></div>
        <div class="box"><div class="label">Student ID</div><div class="value">${escapeHtml(fee.studentCode)}</div></div>
        <div class="box"><div class="label">Parent / Guardian</div><div class="value">${escapeHtml(parentName)}</div></div>
        <div class="box"><div class="label">Reference / Note</div><div class="value">${escapeHtml(refText)}</div></div>
      </div>
      <table>
        <thead><tr><th>Fee Description</th><th>Due Date</th><th class="amount-col">Amount</th></tr></thead>
        <tbody>
          <tr><td>${escapeHtml(fee.billingLabel)} (Monthly Training Fee)</td><td>${escapeHtml(fee.dueDate)}</td><td class="amount-col">${escapeHtml(amountFormatted)}</td></tr>
          <tr class="total-row"><td colspan="2">Total Amount Paid</td><td class="amount-col">${escapeHtml(amountFormatted)}</td></tr>
        </tbody>
      </table>
      <div class="footer">
        <div>Computer-generated official fee receipt for Legacy Martial Arts Academy.</div>
        <div class="signature"><strong>G. Vignesh</strong><span>Instructor &amp; Treasurer, APIOSSKA</span></div>
      </div>
    </div>
  </div>
  <div class="actions">
    <button class="btn btn-secondary" onclick="window.close()">Close</button>
    <button class="btn btn-primary" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 250); };</script>
</body>
</html>`;

    receiptWindow.document.open();
    receiptWindow.document.write(html);
    receiptWindow.document.close();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-legacy-black">
            Monthly Fees &amp; Payment Receipts
          </h2>
          <p className="text-sm text-legacy-muted">
            Pay via UPI QR, submit screenshot/UTR for verification, and download
            PDF receipts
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
            {paymentSettings?.upiId
              ? `Active UPI: ${paymentSettings.upiId}`
              : 'Direct PhonePe / UPI or Cash'}
          </p>
          <p className="text-xs text-legacy-muted leading-relaxed">
            {paymentSettings?.notes ||
              'Scan QR on any pending fee, upload screenshot & UTR, and your receipt unlocks after verification.'}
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
          visibleFees.map((fee) => {
            const proof = fee.latestProof;
            return (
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
                    {fee.status !== 'PAID' &&
                      proof?.status === 'PENDING_VERIFICATION' && (
                        <StatusBadge
                          label="Verification Pending"
                          variant="warning"
                        />
                      )}
                    {fee.status !== 'PAID' && proof?.status === 'REJECTED' && (
                      <StatusBadge label="Proof Rejected" variant="danger" />
                    )}
                  </div>
                  <p className="text-xs text-legacy-muted">
                    Due Date: {fee.dueDate}
                    {fee.status === 'PAID' && fee.paymentDate
                      ? ` • Paid on ${fee.paymentDate} via ${fee.paymentMethod} (${fee.referenceNote})`
                      : proof?.status === 'REJECTED' && proof.reviewNote
                        ? ` • ${proof.reviewNote}`
                        : ' • Awaiting payment confirmation'}
                  </p>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 flex-wrap">
                  <span className="text-base font-extrabold text-legacy-black tabular-nums">
                    ₹{fee.amount.toLocaleString('en-IN')}
                  </span>

                  {fee.status === 'PAID' ? (
                    <div className="flex items-center gap-2">
                      <span className="hidden sm:inline-flex items-center gap-1 text-xs font-semibold text-green-700 bg-green-50 border border-green-200 px-2.5 py-1 rounded-lg">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Confirmed
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDownloadPdfReceipt(fee)}
                        className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-legacy-black text-white text-xs font-semibold hover:bg-gray-800 transition-colors cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>PDF Receipt</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openUpiModal(fee)}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-legacy-red text-white text-xs font-semibold hover:bg-legacy-red-hover transition-colors cursor-pointer"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>
                        {proof?.status === 'PENDING_VERIFICATION'
                          ? 'View Proof / QR'
                          : 'Pay via UPI QR'}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* UPI QR & Proof Submission Modal */}
      {activeFee && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 bg-legacy-black text-white flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold">
                  Pay Fee — {activeFee.billingLabel} (₹{activeFee.amount})
                </h3>
                <p className="text-xs text-gray-300">
                  {activeFee.studentName} ({activeFee.studentCode})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close UPI modal"
                onClick={() => setActiveFee(null)}
                className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-5">
              {/* QR Display */}
              <div className="rounded-xl border border-gray-200 bg-gray-50 p-4 flex flex-col items-center text-center gap-2.5">
                {buildQrImageSrc(paymentSettings, activeFee) ? (
                  <img
                    src={buildQrImageSrc(paymentSettings, activeFee)}
                    alt="UPI Payment QR Code"
                    className="w-48 h-48 object-contain rounded-lg border border-gray-200 bg-white p-2"
                  />
                ) : (
                  <div className="w-48 h-48 rounded-lg border border-dashed border-gray-300 bg-white flex items-center justify-center text-xs text-legacy-muted p-4">
                    Instructor has not configured a UPI QR yet. Pay at dojo or
                    ask for UPI ID.
                  </div>
                )}

                {paymentSettings?.upiId && (
                  <div className="flex items-center gap-2 flex-wrap justify-center">
                    <span className="text-xs font-mono font-semibold text-legacy-black bg-white border border-gray-200 px-2.5 py-1 rounded-lg">
                      {paymentSettings.upiId}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyUpi}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-gray-300 bg-white text-xs font-semibold text-legacy-black hover:bg-gray-100 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedUpi ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}

                {buildUpiIntentUrl(paymentSettings, activeFee) && (
                  <a
                    href={buildUpiIntentUrl(paymentSettings, activeFee)}
                    className="text-xs font-semibold text-legacy-red underline"
                  >
                    Open in PhonePe / GPay / Paytm
                  </a>
                )}
              </div>

              {/* Proof Status Banner */}
              {activeFee.latestProof?.status === 'PENDING_VERIFICATION' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <div>
                    <p className="font-bold">
                      Proof Under Verification (UTR: {activeFee.latestProof.utrNumber})
                    </p>
                    <p className="mt-0.5">
                      Your PDF receipt will unlock automatically once the
                      instructor approves it.
                    </p>
                  </div>
                </div>
              )}

              {activeFee.latestProof?.status === 'REJECTED' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-legacy-red" />
                  <div>
                    <p className="font-bold">Previous Proof Rejected</p>
                    <p className="mt-0.5">
                      {activeFee.latestProof.reviewNote ||
                        'Please re-upload a clear screenshot and UTR.'}
                    </p>
                  </div>
                </div>
              )}

              {proofError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
                  {proofError}
                </div>
              )}

              {proofSuccess && (
                <div className="rounded-xl border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs text-green-800">
                  {proofSuccess}
                </div>
              )}

              {/* Upload Proof Form */}
              <form onSubmit={handleSubmitProof} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-legacy-black mb-1">
                    UTR / Transaction Reference Number
                  </label>
                  <input
                    type="text"
                    required
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    placeholder="e.g., 635412987410"
                    className="w-full h-10 px-3 rounded-lg border border-gray-300 text-sm focus:outline-none focus:border-legacy-black"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-legacy-black mb-1">
                    Payment Screenshot (PNG / JPG, max 2.5 MB)
                  </label>
                  <label className="flex items-center justify-center gap-2 h-10 px-3 rounded-lg border border-dashed border-gray-300 bg-gray-50 text-xs font-semibold text-legacy-black hover:bg-gray-100 cursor-pointer">
                    <Upload className="w-4 h-4 text-legacy-red" />
                    <span>
                      {screenshotUrl ? 'Change Screenshot' : 'Choose Screenshot'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                  {screenshotUrl && (
                    <img
                      src={screenshotUrl}
                      alt="Selected payment proof preview"
                      className="mt-2 max-h-40 rounded-lg border border-gray-200 object-contain mx-auto"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submittingProof}
                  className="w-full h-10 rounded-lg bg-legacy-black text-white text-xs font-bold hover:bg-gray-800 disabled:opacity-60 cursor-pointer"
                >
                  {submittingProof
                    ? 'Submitting Proof...'
                    : 'Submit Screenshot & UTR for Verification'}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}