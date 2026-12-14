// Giới hạn kích thước file (xem AGENTS.md): file nhỏ thì người và AI đọc, sửa, kiểm dễ hơn.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const MAX = 300;
// File đang vượt và sẽ được tách. Không thêm tên vào đây; tách file thì xoá tên khỏi đây.
const LATER = new Set(['js/importer.js']);

const files = dir => fs.readdirSync(new URL(`../${dir}`, import.meta.url), { withFileTypes: true })
  .flatMap(e => e.isDirectory() ? files(`${dir}/${e.name}`) : e.name.endsWith('.js') ? [`${dir}/${e.name}`] : []);

test(`mỗi file trong js/ tối đa ${MAX} dòng`, () => {
  const big = [];
  for (const f of files('js')) {
    const n = fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').split('\n').length;
    if (n > MAX && !LATER.has(f)) big.push(`${f}: ${n} dòng`);
    if (LATER.has(f) && n <= MAX) big.push(`${f} đã gọn, hãy xoá tên khỏi LATER`);
  }
  assert.deepEqual(big, []);
});
