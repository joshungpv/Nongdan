// Lệnh cho người quản lý máy chủ. Chạy: docker compose exec api node cli.js <lệnh> ...
//   tao-tai-khoan <số điện thoại> [tên]   tạo tài khoản, in mật khẩu tạm và mã khôi phục
//   dat-lai-mat-khau <số điện thoại>       đặt mật khẩu tạm, thoát mọi máy
//   so-tai-khoan                            đếm số tài khoản
import { randomInt } from 'node:crypto';
import { pool, q, waitForDb } from './src/db.js';
import { migrate } from './src/migrate.js';
import { createAccount, normPhone, audit } from './src/auth.js';
import { hashSecret } from './src/crypto.js';

const [cmd, ...args] = process.argv.slice(2);
const tempPass = () => Array.from({ length: 10 }, () => '23456789abcdefghjkmnpqrstuvwxyz'[randomInt(31)]).join('');

async function main() {
  await waitForDb(5);
  await migrate(() => {});
  if (cmd === 'tao-tai-khoan') {
    const phone = normPhone(args[0]), pass = tempPass();
    const r = await createAccount({ phone, pass, name: args.slice(1).join(' ') });
    console.log(`Đã tạo tài khoản ${phone}.\nMật khẩu tạm: ${pass}\nMã khôi phục: ${r.recoveryCode}\nGửi hai mã này cho chủ tài khoản. Họ đọc và đồng ý cách lưu dữ liệu ở lần đăng nhập đầu.`);
    await q('UPDATE users SET consent_ver = 0 WHERE id = $1', [r.user.id]); // chưa tự đồng ý: hỏi lúc đăng nhập
  } else if (cmd === 'dat-lai-mat-khau') {
    const phone = normPhone(args[0]), pass = tempPass();
    const u = (await q('SELECT id FROM users WHERE phone = $1', [phone])).rows[0];
    if (!u) throw new Error(`Không có tài khoản ${phone}`);
    await q('UPDATE users SET pass_hash = $2, failed = 0, locked_until = NULL WHERE id = $1', [u.id, await hashSecret(pass)]);
    await q('DELETE FROM sessions WHERE user_id = $1', [u.id]);
    await audit({ query: q }, u.id, 'quan-tri-dat-lai-mat-khau', null);
    console.log(`Mật khẩu tạm của ${phone}: ${pass}\nNhắc họ đổi lại trong Cài đặt › Tài khoản.`);
  } else if (cmd === 'so-tai-khoan') {
    console.log((await q('SELECT count(*)::int AS n FROM users')).rows[0].n);
  } else {
    console.log('Lệnh: tao-tai-khoan <số điện thoại> [tên] | dat-lai-mat-khau <số điện thoại> | so-tai-khoan');
    process.exitCode = 1;
  }
}

main().catch(e => { console.error(e.message); process.exitCode = 1; }).finally(() => pool.end());
