export interface FeeReceiptData {
  id: string;
  studentCode: string;
  studentName: string;
  parentName?: string;
  parentPhone?: string;
  billingLabel: string;
  amount: number;
  dueDate: string;
  paymentDate?: string;
  paymentMethod?: string;
  referenceNote?: string;
}

function escapeHtml(value: string | number | undefined): string {
  const str = value === undefined || value === null ? '' : String(value);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildReceiptNumber(id: string, paymentDate?: string): string {
  const year = (paymentDate || new Date().toISOString().split('T')[0]).slice(
    0,
    4
  );
  const suffix = id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase();
  return `LEG-RCP-${year}-${suffix || '000001'}`;
}

export function openPrintableFeeReceipt(receipt: FeeReceiptData): void {
  const popup = window.open('', '_blank', 'width=840,height=920');
  if (!popup) {
    window.alert(
      'Pop-up blocked! Please allow pop-ups for this site to view and save PDF fee receipts.'
    );
    return;
  }

  const receiptNo = buildReceiptNumber(receipt.id, receipt.paymentDate);
  const formattedAmount = `₹${receipt.amount.toLocaleString('en-IN')}`;
  const paidOn = receipt.paymentDate || new Date().toISOString().split('T')[0];
  const method = receipt.paymentMethod || 'PhonePe / UPI';
  const refNote = receipt.referenceNote || 'Confirmed by instructor';

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Fee Receipt - ${escapeHtml(receipt.studentName)} (${escapeHtml(receipt.billingLabel)})</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      background: #f3f4f6;
      color: #111827;
      padding: 24px 16px;
    }
    .toolbar {
      max-width: 720px;
      margin: 0 auto 16px;
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }
    .btn {
      border: none;
      border-radius: 8px;
      padding: 10px 18px;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .btn-primary {
      background: #b91c1c;
      color: #ffffff;
    }
    .btn-secondary {
      background: #ffffff;
      color: #111827;
      border: 1px solid #d1d5db;
    }
    .receipt-sheet {
      max-width: 720px;
      margin: 0 auto;
      background: #ffffff;
      border: 2px solid #111827;
      border-radius: 12px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
    }
    .top-bar {
      height: 8px;
      background: linear-gradient(90deg, #b91c1c 0%, #d4af37 50%, #111827 100%);
    }
    .header {
      padding: 24px 28px 18px;
      border-bottom: 2px solid #d4af37;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    .brand h1 {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.4px;
      color: #111827;
      text-transform: uppercase;
    }
    .brand .sub {
      font-size: 11px;
      font-weight: 700;
      color: #b91c1c;
      margin-top: 3px;
      letter-spacing: 0.3px;
    }
    .brand .addr {
      font-size: 11px;
      color: #4b5563;
      margin-top: 6px;
      line-height: 1.5;
    }
    .receipt-badge {
      text-align: right;
      flex-shrink: 0;
    }
    .receipt-badge .tag {
      display: inline-block;
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.8px;
      text-transform: uppercase;
    }
    .receipt-badge .meta {
      margin-top: 8px;
      font-size: 12px;
      color: #374151;
      line-height: 1.6;
    }
    .receipt-badge .mono {
      font-family: Consolas, monospace;
      font-weight: 700;
      color: #111827;
    }
    .body {
      padding: 24px 28px;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px 24px;
      margin-bottom: 22px;
      padding: 16px;
      background: #fafafa;
      border: 1px solid #e5e7eb;
      border-radius: 10px;
    }
    .field-label {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #6b7280;
    }
    .field-value {
      font-size: 14px;
      font-weight: 700;
      color: #111827;
      margin-top: 3px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
    }
    th {
      text-align: left;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #4b5563;
      background: #f9fafb;
      padding: 10px 14px;
      border-top: 1px solid #e5e7eb;
      border-bottom: 1px solid #e5e7eb;
    }
    td {
      padding: 14px;
      font-size: 14px;
      border-bottom: 1px solid #e5e7eb;
      color: #111827;
    }
    .num {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .total-row td {
      font-weight: 800;
      font-size: 16px;
      background: #fef2f2;
      color: #991b1b;
      border-top: 2px solid #b91c1c;
      border-bottom: 2px solid #b91c1c;
    }
    .paid-box {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border-radius: 8px;
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      margin-bottom: 28px;
    }
    .paid-status {
      font-size: 13px;
      font-weight: 800;
      color: #15803d;
      letter-spacing: 0.5px;
    }
    .paid-meta {
      font-size: 12px;
      color: #166534;
    }
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      padding-top: 18px;
      border-top: 1px dashed #d1d5db;
      gap: 16px;
    }
    .note {
      font-size: 11px;
      color: #6b7280;
      line-height: 1.5;
      max-width: 380px;
    }
    .signature {
      text-align: right;
      min-width: 190px;
    }
    .sig-line {
      border-top: 1px solid #111827;
      padding-top: 6px;
      margin-top: 32px;
      font-size: 12px;
      font-weight: 700;
      color: #111827;
    }
    .sig-role {
      font-size: 10px;
      color: #6b7280;
      margin-top: 2px;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .toolbar { display: none; }
      .receipt-sheet {
        box-shadow: none;
        border-radius: 0;
        max-width: 100%;
      }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <button class="btn btn-secondary" onclick="window.close()">Close</button>
    <button class="btn btn-primary" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <div class="receipt-sheet">
    <div class="top-bar"></div>
    <div class="header">
      <div class="brand">
        <h1>Legacy Martial Arts Academy</h1>
        <div class="sub">Affiliated with APIOSSKA • Okinawan Shorinryu Seibukan Karate</div>
        <div class="addr">
          Gym Hall, L.N. Gardens, STBL, Duvvada Road, Visakhapatnam - 530047<br />
          Phone / PhonePe: 8125422916 • Instagram: @legacy_martialarts_academy
        </div>
      </div>
      <div class="receipt-badge">
        <span class="tag">Official Fee Receipt</span>
        <div class="meta">
          <div>Receipt No: <span class="mono">${escapeHtml(receiptNo)}</span></div>
          <div>Payment Date: <strong>${escapeHtml(paidOn)}</strong></div>
        </div>
      </div>
    </div>

    <div class="body">
      <div class="grid">
        <div>
          <div class="field-label">Student Name</div>
          <div class="field-value">${escapeHtml(receipt.studentName)}</div>
        </div>
        <div>
          <div class="field-label">Student ID</div>
          <div class="field-value">${escapeHtml(receipt.studentCode)}</div>
        </div>
        <div>
          <div class="field-label">Parent / Guardian</div>
          <div class="field-value">${escapeHtml(receipt.parentName || 'Registered Parent')}</div>
        </div>
        <div>
          <div class="field-label">Registered Mobile</div>
          <div class="field-value">${escapeHtml(receipt.parentPhone || '—')}</div>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th>Fee Description</th>
            <th>Billing Period</th>
            <th>Due Date</th>
            <th class="num">Amount (INR)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>Monthly Karate Training Fee</strong></td>
            <td>${escapeHtml(receipt.billingLabel)}</td>
            <td>${escapeHtml(receipt.dueDate)}</td>
            <td class="num"><strong>${escapeHtml(formattedAmount)}</strong></td>
          </tr>
          <tr class="total-row">
            <td colspan="3">Total Amount Received</td>
            <td class="num">${escapeHtml(formattedAmount)}</td>
          </tr>
        </tbody>
      </table>

      <div class="paid-box">
        <div class="paid-status">✓ PAYMENT VERIFIED &amp; CONFIRMED</div>
        <div class="paid-meta">
          Mode: <strong>${escapeHtml(method)}</strong> • Ref: <strong>${escapeHtml(refNote)}</strong>
        </div>
      </div>

      <div class="footer">
        <div class="note">
          Thank you for training with Legacy Martial Arts Academy. Please retain this receipt for your records. This is an official digital payment confirmation generated from the Academy Portal.
        </div>
        <div class="signature">
          <div class="sig-line">Sensei G. Vignesh</div>
          <div class="sig-role">Instructor • Treasurer, APIOSSKA</div>
        </div>
      </div>
    </div>
  </div>

  <script>
    window.addEventListener('load', function () {
      setTimeout(function () {
        window.print();
      }, 250);
    });
  </script>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
}