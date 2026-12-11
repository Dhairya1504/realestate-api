// India-locale helpers: ₹ + lakh/crore grouping, IST timestamps, DD/MM/YYYY dates.
const TZ = 'Asia/Kolkata';
const LAKH = 100000;
const CRORE = 10000000;

const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const inNum = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** 12345678 (rupees) -> "1,23,45,678" */
const formatNumber = (n) => inNum.format(n);

/** paise -> "₹1,25,00,000.00" */
const formatINR = (paise) => `${paise < 0 ? '-' : ''}₹${inr2.format(Math.abs(paise) / 100)}`;

/** paise -> "₹1.25 Cr" / "₹45 Lakh" / "₹12,500" */
function shortINR(paise) {
  const r = Math.abs(paise) / 100;
  const sign = paise < 0 ? '-' : '';
  const trim = (x) => String(Number(x.toFixed(2)));
  if (r >= CRORE) return `${sign}₹${trim(r / CRORE)} Cr`;
  if (r >= LAKH) return `${sign}₹${trim(r / LAKH)} Lakh`;
  return `${sign}₹${inNum.format(r)}`;
}

/** rupees (number, max 2 decimals) -> integer paise, or null if invalid */
function rupeesToPaise(rupees) {
  if (typeof rupees !== 'number' || !Number.isFinite(rupees)) return null;
  const p = Math.round(rupees * 100);
  if (Math.abs(rupees * 100 - p) > 1e-6) return null;
  return p;
}

const money = (paise) => (paise == null ? null : { paise, rupees: paise / 100, display: formatINR(paise), short: shortINR(paise) });

/** Accepts DD/MM/YYYY (also - or .) or ISO YYYY-MM-DD. Returns ISO 'YYYY-MM-DD' or null. */
function parseIndianDate(input) {
  if (typeof input !== 'string') return null;
  const s = input.trim();
  let y; let m; let d;
  let match = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(s);
  if (match) { d = +match[1]; m = +match[2]; y = +match[3]; } else {
    match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!match) return null;
    y = +match[1]; m = +match[2]; d = +match[3];
  }
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null; // rejects 31/02/2026
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** '2026-12-11' -> '11/12/2026' */
const displayDate = (iso) => (iso ? iso.split('-').reverse().join('/') : null);
const dateValue = (iso) => (iso ? { iso, display: displayDate(iso) } : null);

/** Date/ISO timestamp -> "11/12/2026, 03:45:12 PM IST" */
function formatIST(value) {
  const d = value instanceof Date ? value : new Date(value);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-IN', {
    timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true,
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year}, ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod.toUpperCase()} IST`;
}
const timestampValue = (v) => (v ? { iso: new Date(v).toISOString(), display: formatIST(v) } : null);

/** Indian mobile -> 10 digits or null. Accepts +91 98765 43210, 09876543210, 98765-43210 */
function normalizePhone(input) {
  if (typeof input !== 'string') return null;
  let s = input.replace(/[\s\-()]/g, '').replace(/^\+/, '');
  if (s.length === 14 && s.startsWith('0091')) s = s.slice(4);
  else if (s.length === 12 && s.startsWith('91')) s = s.slice(2);
  else if (s.length === 11 && s.startsWith('0')) s = s.slice(1);
  return /^[6-9]\d{9}$/.test(s) ? s : null;
}

module.exports = { formatNumber, formatINR, shortINR, rupeesToPaise, money, parseIndianDate, displayDate, dateValue, formatIST, timestampValue, normalizePhone };