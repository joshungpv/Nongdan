// Băm mật khẩu bằng scrypt có sẵn trong Node; mã phiên và mã khôi phục ngẫu nhiên, máy chủ chỉ giữ bản băm.
import { scrypt, randomBytes, timingSafeEqual, createHash, randomInt } from 'node:crypto';
import { promisify } from 'node:util';

const scryptP = promisify(scrypt);
const N = 16384, R = 8, P = 1, LEN = 32;

export async function hashSecret(s) {
  const salt = randomBytes(16);
  const h = await scryptP(String(s).normalize('NFC'), salt, LEN, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${h.toString('base64')}`;
}

export async function checkSecret(s, stored) {
  const [kind, n, r, p, salt, h] = String(stored || '').split('$');
  if (kind !== 'scrypt' || !h) return false;
  const want = Buffer.from(h, 'base64');
  const got = await scryptP(String(s).normalize('NFC'), Buffer.from(salt, 'base64'), want.length, { N: +n, r: +r, p: +p });
  return timingSafeEqual(want, got);
}

export const sha256 = b => createHash('sha256').update(b).digest('hex');
export const newToken = () => randomBytes(32).toString('base64url');
export const newId = () => randomBytes(9).toString('base64url');

// Mã khôi phục 12 chữ, nhóm 4 chữ cho dễ chép: không dùng chữ dễ nhầm (0/O, 1/I/L)
const ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const newRecovery = () => Array.from({ length: 12 }, (_, i) => (i && i % 4 === 0 ? '-' : '') + ABC[randomInt(ABC.length)]).join('');
export const cleanRecovery = s => String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
