/**
 * Universal QR payload builder & parser for SecureBank Mobile.
 * Supports:
 *  1. SecureBank compact deep-link URLs (/mobile?qr=1&...) — works in-app AND from native iOS/Xiaomi Camera apps
 *  2. SecureBank JSON payloads
 *  3. Real-world Philippine QRPh / InstaPay / EMVCo TLV strings ("000201...")
 *  4. Plain account numbers (PH-XXXX-XXXX-XX) or generic URLs/text QR codes
 */

export const createQrRequestId = () =>
  `qr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

export const buildQrPayloadUrl = ({
  origin = 'https://securebank.app',
  name = 'SecureBank User',
  accountNumber = 'PH-8820-1092-44',
  qrType = 'personal',
  amount = '',
  reqId = '',
} = {}) => {
  const base = (origin || 'https://securebank.app').replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('qr', '1');
  params.set('t', qrType === 'merchant' ? 'm' : 'p');
  params.set('n', String(name).trim().slice(0, 48));
  params.set('a', String(accountNumber).trim().slice(0, 32));

  const numericAmount = parseFloat(amount);
  if (!Number.isNaN(numericAmount) && numericAmount > 0) {
    params.set('amt', numericAmount.toFixed(2));
  }
  if (reqId) {
    params.set('r', String(reqId).trim());
  }

  return `${base}/mobile?${params.toString()}`;
};

/**
 * Parse top-level EMVCo / QRPh TLV fields ("000201...")
 */
const parseEmvCoQr = (raw) => {
  const tags = {};
  let idx = 0;
  while (idx + 4 <= raw.length) {
    const tag = raw.slice(idx, idx + 2);
    const len = parseInt(raw.slice(idx + 2, idx + 4), 10);
    if (Number.isNaN(len) || len < 0 || idx + 4 + len > raw.length) break;
    tags[tag] = raw.slice(idx + 4, idx + 4 + len);
    idx += 4 + len;
  }

  if (tags['00'] !== '01') return null;

  const merchantBlob = [tags['26'], tags['27'], tags['28'], tags['29']]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  // QRPh P2M or presence of MCC (tag 52 != '0000') indicates merchant QR
  const isPersonalP2P =
    merchantBlob.includes('p2p') && !merchantBlob.includes('p2m');
  const qrType = isPersonalP2P ? 'personal' : 'merchant';

  const name = (tags['59'] || (qrType === 'merchant' ? 'QRPh Merchant' : 'InstaPay Recipient')).trim();
  const city = (tags['60'] || '').trim();
  const rawAmt = parseFloat(tags['54'] || '');
  const amount = !Number.isNaN(rawAmt) && rawAmt > 0 ? rawAmt.toFixed(2) : '';

  // Extract a clean masked identifier from tag 26-29 or CRC tag 63
  const crc = tags['63'] || raw.slice(-4).toUpperCase();
  const accountNumber = `QRPH-${city ? `${city.slice(0, 4).toUpperCase()}-` : ''}${crc}`;

  return {
    name,
    accountNumber,
    qrType,
    amount,
    reqId: '',
    source: 'qrph',
  };
};

export const parseQrFromQuery = (query = {}) => {
  if (String(query.qr || '') !== '1') return null;
  const rawType = String(query.t || query.qrType || 'p').toLowerCase();
  const qrType = rawType === 'm' || rawType === 'merchant' ? 'merchant' : 'personal';
  const name = String(query.n || query.name || (qrType === 'merchant' ? 'SecureBank Merchant' : 'SecureBank User')).trim();
  const accountNumber = String(query.a || query.accountNumber || 'PH-0000-0000-00').trim();
  const parsedAmt = parseFloat(String(query.amt || query.amount || ''));
  const amount = !Number.isNaN(parsedAmt) && parsedAmt > 0 ? parsedAmt.toFixed(2) : '';
  const reqId = String(query.r || query.reqId || '').trim();

  return {
    name,
    accountNumber,
    qrType,
    amount,
    reqId,
    source: 'securebank',
  };
};

export const parseQrPayload = (input) => {
  const raw = String(input || '').trim();
  if (!raw) return null;

  // 1. EMVCo / QRPh / InstaPay / GCash / Maya / GoTyme payload
  if (raw.startsWith('000201')) {
    const emv = parseEmvCoQr(raw);
    if (emv) return emv;
  }

  // 2. URL payload (SecureBank deep-link or external URL QR)
  if (/^https?:\/\//i.test(raw) || raw.startsWith('/mobile?')) {
    try {
      const url = raw.startsWith('http')
        ? new URL(raw)
        : new URL(raw, 'https://securebank.app');
      const queryObj = Object.fromEntries(url.searchParams.entries());
      const sb = parseQrFromQuery(queryObj);
      if (sb) return sb;

      // External URL QR fallback so scanning any URL QR still demonstrates payment flow cleanly
      const host = url.hostname.replace(/^www\./i, '') || 'Web Merchant';
      return {
        name: host,
        accountNumber: `QR-WEB-${host.slice(0, 8).toUpperCase()}`,
        qrType: 'merchant',
        amount: '',
        reqId: '',
        source: 'url',
      };
    } catch {
      // continue to other parsers
    }
  }

  // 3. JSON payload
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const data = JSON.parse(raw);
      if (data && (data.accountNumber || data.name || data.recipient)) {
        const qrType = String(data.qrType || data.type || '').toLowerCase().includes('merch')
          ? 'merchant'
          : 'personal';
        const parsedAmt = parseFloat(data.amount);
        return {
          name: String(data.name || data.recipient || 'SecureBank User').trim(),
          accountNumber: String(data.accountNumber || data.account || 'PH-0000-0000-00').trim(),
          qrType,
          amount: !Number.isNaN(parsedAmt) && parsedAmt > 0 ? parsedAmt.toFixed(2) : '',
          reqId: String(data.reqId || '').trim(),
          source: 'json',
        };
      }
    } catch {
      // continue
    }
  }

  // 4. Direct PH account number pattern (e.g., PH-8820-1092-44 or PH-MERCH-8821-00)
  const acctMatch = raw.match(/\b(PH-(?:MERCH-)?\d{3,4}-\d{3,4}-\d{2,4})\b/i);
  if (acctMatch) {
    const acct = acctMatch[1].toUpperCase();
    const isMerch = acct.includes('MERCH');
    return {
      name: isMerch ? 'Verified Partner Merchant' : `Account ${acct}`,
      accountNumber: acct,
      qrType: isMerch ? 'merchant' : 'personal',
      amount: '',
      reqId: '',
      source: 'account',
    };
  }

  // 5. Generic fallback for any other valid QR text
  const cleanLabel = raw.replace(/\s+/g, ' ').slice(0, 36);
  return {
    name: cleanLabel,
    accountNumber: 'QR-EXT-0001',
    qrType: 'merchant',
    amount: '',
    reqId: '',
    source: 'text',
  };
};
