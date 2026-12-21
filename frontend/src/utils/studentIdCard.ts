export interface StudentIdCardData {
  studentCode: string;
  fullName: string;
  beltLabel: string;
  batchName: string;
  batchTiming?: string;
  emergencyContact?: string;
  photoUrl?: string | null;
  status?: string;
}

const ACADEMY_NAME = 'LEGACY MARTIAL ARTS ACADEMY';
const ACADEMY_SUB = 'APIOSSKA • Okinawan Shorinryu Seibukan Karate';
const ACADEMY_ADDR = 'Gym Hall, L.N. Gardens, STBL, Duvvada Road, Visakhapatnam - 530047';
const COACH_LINE = 'Instructor: G. Vignesh • +91 8125422916';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildStudentQrPayload(studentCode: string): string {
  return `LEGACY_ATTENDANCE:${studentCode.trim().toUpperCase()}`;
}

export function buildStudentQrImageUrl(studentCode: string): string {
  const payload = buildStudentQrPayload(studentCode);
  return `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(payload)}`;
}

export function openPrintableStudentIdCard(student: StudentIdCardData): boolean {
  const win = window.open('', '_blank', 'width=640,height=720');
  if (!win) return false;

  const qrUrl = buildStudentQrImageUrl(student.studentCode);
  const avatarHtml = student.photoUrl
    ? `<img src="${escapeHtml(student.photoUrl)}" alt="${escapeHtml(student.fullName)}" class="photo" />`
    : `<div class="photo placeholder">${escapeHtml(student.fullName.slice(0, 1).toUpperCase())}</div>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>ID Card - ${escapeHtml(student.studentCode)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      background: #f3f4f6;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px;
      gap: 16px;
    }
    .card {
      width: 350px;
      background: #111111;
      color: #ffffff;
      border-radius: 16px;
      overflow: hidden;
      border: 2px solid #dc2626;
      box-shadow: 0 18px 36px rgba(0,0,0,0.22);
    }
    .top {
      padding: 14px 16px;
      background: #0b0b0b;
      border-bottom: 2px solid #dc2626;
    }
    .top h1 { font-size: 13px; font-weight: 800; letter-spacing: 0.5px; }
    .top p { font-size: 10px; color: #d1d5db; margin-top: 2px; }
    .mid {
      padding: 16px;
      display: flex;
      gap: 12px;
      align-items: center;
      background: #ffffff;
      color: #111827;
    }
    .photo {
      width: 76px;
      height: 90px;
      border-radius: 10px;
      object-fit: cover;
      border: 2px solid #111111;
      flex-shrink: 0;
    }
    .placeholder {
      display: flex;
      align-items: center;
      justify-content: center;
      background: #111111;
      color: #ffffff;
      font-size: 28px;
      font-weight: 800;
    }
    .info .code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11px;
      font-weight: 700;
      color: #dc2626;
    }
    .info .name { font-size: 16px; font-weight: 800; margin-top: 2px; }
    .info .meta { font-size: 11px; color: #4b5563; margin-top: 4px; line-height: 1.45; }
    .qr-row {
      background: #f9fafb;
      padding: 12px 16px;
      border-top: 1px solid #e5e7eb;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      color: #111827;
    }
    .qr-row img {
      width: 74px;
      height: 74px;
      background: #ffffff;
      padding: 4px;
      border: 1px solid #d1d5db;
      border-radius: 8px;
    }
    .qr-text { font-size: 10px; color: #4b5563; line-height: 1.4; }
    .qr-text strong { display: block; font-size: 11px; color: #111827; margin-bottom: 2px; }
    .foot {
      background: #111111;
      padding: 9px 14px;
      font-size: 9.5px;
      color: #d1d5db;
      text-align: center;
      line-height: 1.35;
    }
    .actions { display: flex; gap: 10px; }
    .btn { padding: 9px 16px; border-radius: 8px; font-size: 13px; font-weight: 700; border: none; cursor: pointer; }
    .btn-red { background: #dc2626; color: #fff; }
    .btn-dark { background: #fff; color: #111; border: 1px solid #d1d5db; }
    @media print {
      body { background: #fff; padding: 0; }
      .actions { display: none; }
      .card { box-shadow: none; }
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="top">
      <h1>${escapeHtml(ACADEMY_NAME)}</h1>
      <p>${escapeHtml(ACADEMY_SUB)}</p>
    </div>
    <div class="mid">
      ${avatarHtml}
      <div class="info">
        <div class="code">${escapeHtml(student.studentCode)}</div>
        <div class="name">${escapeHtml(student.fullName)}</div>
        <div class="meta">
          <strong>Belt:</strong> ${escapeHtml(student.beltLabel)}<br/>
          <strong>Batch:</strong> ${escapeHtml(student.batchName)}${student.batchTiming ? ` (${escapeHtml(student.batchTiming)})` : ''}<br/>
          <strong>Emergency:</strong> ${escapeHtml(student.emergencyContact || 'On file')}
        </div>
      </div>
    </div>
    <div class="qr-row">
      <div class="qr-text">
        <strong>QR Attendance Pass</strong>
        Scan at dojo entrance to mark today's attendance.<br/>
        ${escapeHtml(COACH_LINE)}
      </div>
      <img src="${escapeHtml(qrUrl)}" alt="QR code for ${escapeHtml(student.studentCode)}" />
    </div>
    <div class="foot">${escapeHtml(ACADEMY_ADDR)}</div>
  </div>
  <div class="actions">
    <button class="btn btn-dark" onclick="window.close()">Close</button>
    <button class="btn btn-red" onclick="window.print()">Print / Save PDF</button>
  </div>
  <script>window.onload = function () { setTimeout(function () { window.print(); }, 300); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}