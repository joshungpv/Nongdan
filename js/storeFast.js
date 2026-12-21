// Phần tính nhanh cho sổ lớn (hàng nghìn lô, chục nghìn ca): tìm theo mã có chỉ mục, sổ công gộp một lượt.
// Tách khỏi store.js để file không quá 300 dòng; store.js gắn S vào và xuất lại byId, laborBook như cũ.

// Tìm theo mã: giữ chỉ mục vị trí cho từng bảng, sổ lớn (hàng chục nghìn ca) không phải dò cả mảng mỗi lần.
// Kiểm lại đúng mã ở vị trí đó; không khớp thì tìm thẳng rồi ghi lại vị trí. Mảng bị thay bằng mảng mới thì lập lại chỉ mục.
export function makeById(S) {
  const pos = new Map();
  return (s, id) => {
    const arr = S[s];
    let c = pos.get(s);
    if (!c || c.arr !== arr) { c = { arr, at: null }; pos.set(s, c); }
    if (!c.at) { c.at = new Map(); arr.forEach((x, i) => c.at.set(x.id, i)); }
    const i = c.at.get(id);
    if (i !== undefined && arr[i]?.id === id) return arr[i];
    const j = arr.findIndex(x => x.id === id);
    if (j >= 0) c.at.set(id, j); // vừa thêm hay vị trí đổi: ghi lại chỗ mới, không lập lại cả chỉ mục
    return arr[j];
  };
}

// Sổ công gộp một lượt qua các ca và các lần trả (sổ lớn: không dò lại cả sổ cho từng người)
export function makeLaborBook(S) {
  return () => {
    const rows = new Map(), earn = new Map(), pay = new Map();
    for (const sh of S.shifts) for (const l of sh.labor || []) {
      if (!rows.has(l.workerId)) rows.set(l.workerId, []);
      rows.get(l.workerId).push(l);
      earn.set(l.workerId, (earn.get(l.workerId) || 0) + (+l.amount || 0));
    }
    for (const p of S.payments) pay.set(p.workerId, (pay.get(p.workerId) || 0) + (+p.amount || 0));
    return { rows: id => rows.get(id) || [], owed: id => (earn.get(id) || 0) - (pay.get(id) || 0) };
  };
}
