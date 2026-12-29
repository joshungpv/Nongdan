// Chuyển từ bản thử tay lúc làm tính năng. Chạy: npm test
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './env.js';

const env = await setup();
const { w, S, store, tick, $, go, errors, shared } = env;
after(() => env.close());
const check = (c, m) => assert.ok(c, m);
const db = await import('../js/db.js');

test('hỏi nhóm Facebook, Zalo và Nhóm hỏi đáp của tôi', async () => {
  const G = await import('../js/groups.js');
  const { loadSample } = await import('../js/sample.js');
  await loadSample(); await tick(80);
  await store.setSettings({ gardenName: 'Vườn Ba Tư' });

  // Bỏ thông tin riêng
  const raw = 'Lô A với Lô C bị vàng lá, Anh Tư phun hết 450.000đ thuốc, mua ở Đại lý Ba Hùng 1.200.000, gọi 0912 345 678. Vườn Ba Tư cây 6 năm, phun 2 lần, 300k.';
  const clean = G.scrub(raw);
  check(!/Lô A|Lô C|Anh Tư|Ba Hùng|Vườn Ba Tư|450|1\.200|0912|300k/.test(clean), 'scrub removes plots, workers, dealer, garden, money, phone: ' + clean);
  check(clean.includes('bị vàng lá') && clean.includes('6 năm') && clean.includes('2 lần') && clean.includes('lô với lô'), 'scrub keeps the rest');
  check(G.leaks(raw).length >= 5 && G.leaks(clean).length === 0, 'leaks found before, none after');
  check(G.scrub('Lô Anh Đào') === 'Lô Anh Đào' || !S.plots.some(p => p.name === 'Lô Anh Đào'), 'names match whole words only');
  // Link
  check(G.fbSearchUrl('sầu riêng rệp') === 'https://www.facebook.com/search/posts/?q=s%E1%BA%A7u%20ri%C3%AAng%20r%E1%BB%87p', 'facebook search url');
  check(G.fbGroupSlug('https://www.facebook.com/groups/saurieng.daklak/?ref=share') === 'saurieng.daklak' && G.fbGroupSlug('m.facebook.com/groups/12345/permalink/9') === '12345' && G.fbGroupSlug('https://evil.com/groups/x') === '' && G.fbGroupSlug('https://facebook.com.evil.com/groups/x') === '', 'group slug only from facebook links');
  check(G.groupSearchUrl({ url: 'https://www.facebook.com/groups/12345' }, 'rệp sáp') === 'https://www.facebook.com/groups/12345/search/?q=r%E1%BB%87p%20s%C3%A1p' && G.groupSearchUrl({ url: 'https://zalo.me/g/abc' }, 'x') === '', 'search inside facebook group only');
  check(G.groupKind('https://zalo.me/g/abc') === 'Zalo' && G.groupKind('fb.com/groups/1') === 'Facebook', 'group kind');
  // Bài hỏi
  const lotC = S.plots.find(p => p.name === 'Lô C');
  const post = G.buildPost({ crop: 'sau_rieng', plotIds: [lotC.id], type: 'phun', items: ['Thuốc trừ rệp'], month: 12 }, 'Lô C trái non bị rệp sáp, phun gì');
  check(/Cây: Sầu riêng, \d+ năm tuổi/.test(post) && post.includes('Việc đang làm: phun thuốc') && post.includes('Đang dùng: Thuốc trừ rệp') && post.includes('Thời điểm: tháng 12') && !post.includes('Lô C') && post.startsWith('Cả nhà cho em hỏi'), 'post has crop facts and no plot name:\n' + post);
  check(G.searchWords({ crop: 'sau_rieng' }, 'Lô C trái non bị rệp sáp, phun gì') === 'sầu riêng trái non bị rệp sáp phun', 'search words: ' + G.searchWords({ crop: 'sau_rieng' }, 'Lô C trái non bị rệp sáp, phun gì'));

  // Ca làm có ảnh: Hỏi trong nhóm
  const pid = 'p1';
  await db.put('photos', { id: pid, blob: new Blob(['jpg'], { type: 'image/jpeg' }) });
  const sh0 = S.shifts.find(s => (s.plotIds || []).includes(lotC.id) && s.type === 'phun') || S.shifts[0];
  sh0.photoIds = [pid]; await store.save('shifts', sh0);
  const { openShift } = await import('../js/views/shiftForm.js');
  openShift(sh0); await tick();
  $('#sheet [data-askai]').click(); await tick();
  const P = $('#panel');
  check(P.open && P.querySelector('[data-fb]'), 'ask panel has group button');
  P.querySelector('#a-q').value = 'Lô C trái non bị rệp sáp, Anh Tư phun 450k không hết'; P.querySelector('#a-q').dispatchEvent(new w.Event('input', { bubbles: true }));
  P.querySelector('[data-fb]').click(); await tick(120);
  check(P.textContent.includes('Hỏi trong nhóm Facebook, Zalo') || $('#panel h2').textContent.includes('Hỏi trong nhóm'), 'group post panel opens');
  const txt = () => P.querySelector('#g-text').value;
  check(!/Lô C|Anh Tư|450k/.test(txt()) && txt().includes('trái non bị rệp sáp') && txt().includes('(số tiền)'), 'post scrubbed: ' + txt().split('\n')[2]);
  check(P.querySelectorAll('[data-pic]').length === 1 && P.querySelector('[data-pic]').checked && P.querySelector('[data-share]').textContent.includes('kèm 1 ảnh'), 'shift photo shown and picked');
  check(P.querySelector('#g-warn').textContent.includes('App đã bỏ'), 'no leak warning');
  // Gõ thêm tên lô thì nhắc
  const ta = P.querySelector('#g-text'); ta.value = txt() + '\nVườn ở Lô A.'; ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  check(P.querySelector('#g-warn').textContent.includes('lô "Lô A"'), 'warns when plot name typed back');
  ta.value = ta.value.replace('\nVườn ở Lô A.', ''); ta.dispatchEvent(new w.Event('input', { bubbles: true }));
  // Chia sẻ kèm ảnh
  P.querySelector('[data-share]').click(); await tick();
  check(shared.data && shared.data.text === txt() && shared.data.files?.length === 1 && shared.data.files[0].name === 'anh-vuon-1.jpg' && shared.copied === txt(), 'share sends exactly the shown text and photo, text also copied');
  // Bỏ ảnh
  shared.data = null; const cb = P.querySelector('[data-pic]'); cb.checked = false; cb.dispatchEvent(new w.Event('change', { bubbles: true }));
  P.querySelector('[data-share]').click(); await tick();
  check(shared.data && !shared.data.files, 'unticked photo not shared');
  // Máy không chia sẻ được ảnh
  cb.checked = true; cb.dispatchEvent(new w.Event('change', { bubbles: true })); shared.canFiles = false; shared.data = null;
  P.querySelector('[data-share]').click(); await tick();
  check(shared.data && !shared.data.files && $('#toast').textContent.includes('chỉ chia sẻ được chữ'), 'falls back to text when files not supported');
  // Máy không có chia sẻ
  shared.hasShare = false; shared.data = null; shared.copied = null;
  P.querySelector('[data-share]').click(); await tick();
  check(!shared.data && shared.copied === txt() && $('#toast').textContent.includes('không có nút chia sẻ'), 'no share: copies text');
  shared.hasShare = true; shared.canFiles = true;
  // Tìm bài cũ
  check(P.querySelector('#g-search').href.startsWith('https://www.facebook.com/search/posts/?q=s%E1%BA%A7u%20ri%C3%AAng%20tr%C3%A1i') && P.querySelector('#g-search').target === '_blank', 'facebook search link: ' + P.querySelector('#g-search').href);
  const kw = P.querySelector('#g-kw'); kw.value = 'sầu riêng rệp sáp'; kw.dispatchEvent(new w.Event('input', { bubbles: true }));
  check(P.querySelector('#g-search').href.endsWith('?q=s%E1%BA%A7u%20ri%C3%AAng%20r%E1%BB%87p%20s%C3%A1p'), 'keyword edit updates link');
  // Thêm nhóm
  P.querySelector('[data-addgroup]').click(); await tick();
  const set = (k, v) => { const el = P.querySelector(`[data-k=${k}]`); el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  check(P.querySelector('[data-k=crop]').value === 'sau_rieng', 'new group prefilled with crop');
  set('name', 'Hội sầu riêng Đắk Lắk'); set('url', 'javascript:alert(1)');
  P.querySelector('[data-gsave]').click(); await tick();
  check(!S.groups.length && $('#toast').textContent.includes('Link chưa đúng'), 'bad group link rejected');
  set('url', 'facebook.com/groups/saurieng.daklak');
  P.querySelector('[data-gsave]').click(); await tick(120);
  check(S.groups.length === 1 && S.groups[0].url === 'https://facebook.com/groups/saurieng.daklak', 'group saved');
  check(P.querySelector('#g-text') && P.textContent.includes('Hội sầu riêng Đắk Lắk'), 'back to post panel with group listed');
  const open = P.querySelector('[data-gopen]');
  check(open.href === 'https://facebook.com/groups/saurieng.daklak' && open.target === '_blank' && open.rel.includes('noopener'), 'open group link');
  shared.copied = null; open.click(); await tick();
  check(shared.copied && shared.copied.startsWith('Cả nhà cho em hỏi') && $('#toast').textContent.includes('Đã chép bài'), 'opening group copies post');
  const gs = [...P.querySelectorAll('a')].find(a => a.textContent.includes('Tìm bài cũ trong nhóm'));
  check(gs && gs.href.startsWith('https://www.facebook.com/groups/saurieng.daklak/search/?q='), 'search inside saved group');
  // Lưu bài hay vào Sổ tay
  P.querySelector('[data-savepost]').click(); await tick();
  check(P.textContent.includes('Lưu vào sổ tay') && P.querySelector('[data-k=url]').placeholder.includes('Facebook') && P.querySelector('[data-k=crop]').value === 'sau_rieng', 'save post to notebook with Facebook hint');
  set('url', 'https://www.facebook.com/groups/saurieng.daklak/posts/123'); set('summary', 'Phun dầu khoáng lúc mát');
  P.querySelector('[data-save]').click(); await tick(80);
  check(S.notes.some(n => n.url === 'https://www.facebook.com/groups/saurieng.daklak/posts/123'), 'facebook post saved in notebook');
  $('#sheet [data-close]').click(); await tick();
  // Cẩm nang: nhóm của tôi
  await go('#cam-nang');
  $('[data-crop="sau_rieng"]').click(); await tick();
  check($('#view').textContent.includes('Nhóm hỏi đáp của tôi') && $('#view').textContent.includes('Hội sầu riêng Đắk Lắk'), 'guide lists my groups');
  $('[data-crop="ca_phe"]').click(); await tick();
  check(!$('#view').textContent.includes('Hội sầu riêng Đắk Lắk'), 'group filtered by crop');
  $('[data-crop="sau_rieng"]').click(); await tick();
  $('[data-askgroup]').click(); await tick();
  check(P.open && P.querySelector('#g-text').value.includes('Cây: Sầu riêng'), 'ask in group from guide');
  P.querySelector('[data-pclose2]').click(); await tick();
  $(`[data-group="${S.groups[0].id}"] b`).click(); await tick();
  check(P.open && P.textContent.includes('Sửa nhóm'), 'tap group to edit');
  P.querySelector('[data-del]').click(); await tick(); $('#ask [data-a="1"]').click(); await tick(80);
  check(!S.groups.length, 'group deleted');
  check(store.DATA.includes('groups'), 'groups synced and backed up');
});

test('không có lỗi ngầm', () => {
  assert.deepEqual(errors, []);
});

test('bỏ tên lô không ra "lô lô" (dùng thử tổ 5 nhà 29/12/2026)', async () => {
  const G = await import('../js/groups.js');
  await store.save('plots', { id: 'ri6', name: 'Sầu riêng Ri6', crop: 'sau_rieng', trees: 120 });
  assert.equal(G.scrub('Nứt thân xì mủ lô Sầu riêng Ri6, phun 98.000đ/gói'), 'Nứt thân xì mủ lô, phun (số tiền)/gói');
  assert.equal(G.scrub('Sầu riêng Ri6 xì mủ'), 'lô xì mủ');
  await tick(150); // màn vẽ lại sau khi lưu lô xong trước khi đóng
});
