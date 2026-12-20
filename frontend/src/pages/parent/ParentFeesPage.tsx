import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Loader2,
  Printer,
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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #f3f4f6;
      color: #111827;
      padding: 28px;
    }
    .receipt {
      max-width: 720px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #e5e7eb;
      border-radius: 14px;
      overflow: hidden;
      box-shadow: 0 10px 25px rgba(0, 0, 0, 0.06);
    }
    .header {
      background: #111111;
      color: #ffffff;
      padding: 24px 28px;
      border-bottom: 4px solid #dc2626;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .brand h1 {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.4px;
    }
    .brand p {
      font-size: 12px;
      color: #d1d5db;
      margin-top: 4px;
      line-height: 1.45;
    }
    .badge {
      background: #16a34a;
      color: #ffffff;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.8px;
      padding: 6px 12px;
      border-radius: 999px;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .body {
      padding: 26px 28px;
    }
    .meta-row {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      padding-bottom: 18px;
      border-bottom: 1px solid #e5e7eb;
      margin-bottom: 20px;
      font-size: 13px;
    }
    .meta-row strong {
      display: block;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #6b7280;
      margin-bottom: 3px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      margin-bottom: 22px;
    }
    .box {
      background: #f9fafb;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
      padding: 12px 14px;
    }
    .box .label {
      font-size: 11px;
      text-transform: uppercase;
      color: #6b7280;
      font-weight: 700;
    }
    .box .value {
      font-size: 14px;
      font-weight: 700;
      color: #111827;
      margin-top: 4px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 22px;
    }
    th {
      text-align: left;
      font-size: 11px;
      text-transform: uppercase;
      color: #6b7280;
      background: #f9fafb;
      padding: 10px 12px;
      border-top: 1px solid #e5e7eb;
      border-bottom: 1px solid #e5e7eb;
    }
    td {
      padding: 12px;
      font-size: 14px;
      border-bottom: 1px solid #f3f4f6;
    }
    .amount-col {
      text-align: right;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
    }
    .total-row td {
      background: #fef2f2;
      font-weight: 800;
      color: #111827;
      border-top: 2px solid #dc2626;
      border-bottom: none;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      gap: 16px;
      padding-top: 18px;
      border-top: 1px dashed #d1d5db;
      font-size: 12px;
      color: #4b5563;
    }
    .signature {
      text-align: right;
    }
    .signature strong {
      display: block;
      color: #111827;
      font-size: 13px;
      margin-bottom: 2px;
    }
    .actions {
      max-width: 720px;
      margin: 16px auto 0;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      padding: 10px 18px;
      border-radius: 8px;
      border: none;
      font-size: 13px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-primary { background: #dc2626; color: #ffffff; }
    .btn-secondary { background: #ffffff; color: #111827; border: 1px solid #d1d5db; }
    @media print {
      body { background: #ffffff; padding: 0; }
      .receipt { box-shadow: none; border: none; }
      .actions { display: none; }
    }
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
        <div>
          <strong>Receipt Number</strong>
          <span>${escapeHtml(receiptNo)}</span>
        </div>
        <div>
          <strong>Payment Date</strong>
          <span>${escapeHtml(paidDate)}</span>
        </div>
        <div>
          <strong>Payment Method</strong>
          <span>${escapeHtml(method)}</span>
        </div>
      </div>

      <div class="grid">
        <div class="box">
          <div class="label">Student Name</div>
          <div class="value">${escapeHtml(fee.studentName)}</div>
        </div>
        <div class="box">
          <div class="label">Student ID</div>
          <div class="value">${escapeHtml(fee.studentCode)}</div>
        </div>
        <div class="box">
          <div class="label">Parent / Guardian</div>
          <div class="value">${escapeHtml(parentName)}</div>
        </div>
        <div class="box">
          <div class="label">Reference / Note</div>
          <div class="value">${escapeHtml(refText)}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Fee Description</th>
            <th>Due Date</th>
            <th class="amount-col">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>${escapeHtml(fee.billingLabel)} (Monthly Training Fee)</td>
            <td>${escapeHtml(fee.dueDate)}</td>
            <td class="amount-col">${escapeHtml(amountFormatted)}</td>
          </tr>
          <tr class="total-row">
            <td colspan="2">Total Amount Paid</td>
            <td class="amount-col">${escapeHtml(amountFormatted)}</td>
          </tr>
        </tbody>
      </table>

      <div class="footer">
        <div>
          This is a computer-generated official fee receipt.<br/>
          Thank you for training with Legacy Martial Arts Academy.
        </div>
        <div class="signature">
          <strong>G. Vignesh</strong>
          <span>Instructor &amp; Treasurer, APIOSSKA</span>
        </div>
      </div>
    </div>
  </div>

  <div class="actions">
    <button class="btn btn-secondary" onclick="window.close()">Close</button>
    <button class="btn btn-primary" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <script>
    window.onload = function () {
      setTimeout(function () { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

    receiptWindow.document.open();
    receiptWindow.document.write(html);
    receiptWindow.document.close();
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
            Review monthly training dues and download instructor-verified PDF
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
            Pay monthly fees directly via PhonePe/UPI or at the dojo. PDF
            receipts unlock here once confirmed by the instructor.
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
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}