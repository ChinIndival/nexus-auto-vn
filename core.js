/* Nghiệp vụ của bản demo: dữ liệu mẫu, bung BOM, xếp lịch, mô phỏng sản xuất.
   Không đụng tới DOM nên chạy được cả bằng Node để kiểm tra số liệu.
   Thời gian tính bằng phút kể từ 00:00 ngày 29/12/2026. */
(function (root) {
  const BASE = [2026, 11, 29], DAY = 1440, HORIZON = 14;
  const date = d => new Date(BASE[0], BASE[1], BASE[2] + d);
  const HOLIDAY = { 3: 'Tết Dương lịch' };
  const isSun = d => date(d).getDay() === 0;
  const isWork = d => !isSun(d) && !HOLIDAY[d];
  const prevWork = d => { do d--; while (d > 0 && !isWork(d)); return Math.max(d, 0); };

  const nextWork = d => { while (!isWork(d)) d++; return d; };

  const CUSTOMERS = {
    HD: { name: 'Ô tô Hải Đăng', place: 'Hải Phòng' },
    BH: { name: 'Bắc Hà Motor', place: 'Hà Nội' },
    MT: { name: 'Miền Trung Auto', place: 'Đà Nẵng' },
    SH: { name: 'Sông Hồng Motor', place: 'Ninh Bình' }
  };
  const SUPPLIERS = { BS: 'Thép Bắc Sơn', KL: 'Ốc vít Kim Long', TA: 'Kim loại tấm Tân An' };

  // crew: số người mỗi line, perf: hiệu suất thực tế so với tốc độ kế hoạch, ngr: tỷ lệ NG
  const LINES = {
    'PR-01': { name: 'Máy dập 400T', kind: 'Dập', crew: 3, perf: .95, ngr: .0030 },
    'PR-02': { name: 'Máy dập 250T', kind: 'Dập', crew: 2, perf: .99, ngr: .0024 },
    'PR-03': { name: 'Máy dập 160T', kind: 'Dập', crew: 2, perf: .91, ngr: .0036 },
    'WR-01': { name: 'Robot hàn MIG 1', kind: 'Hàn', crew: 3, perf: .98, ngr: .0048 },
    'WR-02': { name: 'Robot hàn MIG 2', kind: 'Hàn', crew: 3, perf: .96, ngr: .0060 },
    'WS-01': { name: 'Hàn điểm', kind: 'Hàn', crew: 4, perf: .88, ngr: .0082 }
  };

  // type FG thành phẩm, WIP bán thành phẩm dập, BUY hàng mua. rate: cái/giờ, setup: phút, snp: cái/thùng
  const ITEMS = {
    'BRK-1010': { name: 'Giá đỡ động cơ trước', type: 'FG', cust: 'HD', price: 186000, cost: 141000, snp: 40, safe: 80, line: 'WR-01', rate: 75, setup: 15, bom: { 'BRK-1011': 1, 'BRK-1012': 2, 'NUT-M10': 4 } },
    'XMB-2040': { name: 'Xà ngang sàn xe', type: 'FG', cust: 'HD', price: 412000, cost: 318000, snp: 20, safe: 40, line: 'WR-02', rate: 58, setup: 20, bom: { 'XMB-2041': 1, 'XMB-2042': 2, 'NUT-M12': 2 } },
    'SFR-3020': { name: 'Khung đệm ghế trước', type: 'FG', cust: 'BH', price: 328000, cost: 251000, snp: 24, safe: 48, line: 'WS-01', rate: 65, setup: 20, bom: { 'SFR-3021': 2, 'SFR-3022': 1, 'NUT-M10': 4 } },
    'DHG-4015': { name: 'Bản lề cửa trước', type: 'FG', cust: 'SH', price: 96000, cost: 70000, snp: 60, safe: 120, line: 'WS-01', rate: 138, setup: 15, bom: { 'DHG-4016': 2, 'PIN-D08': 1 } },
    'BPD-5010': { name: 'Cụm bàn đạp phanh', type: 'FG', cust: 'MT', price: 154000, cost: 117000, snp: 40, safe: 80, line: 'WR-01', rate: 90, setup: 15, bom: { 'BPD-5011': 1, 'BPD-5012': 1, 'NUT-M12': 2 } },
    'HSD-6030': { name: 'Tấm chắn nhiệt ống xả', type: 'FG', cust: 'BH', price: 58000, cost: 41000, snp: 100, safe: 200, line: 'PR-02', rate: 260, setup: 35, bom: { 'COIL-AL08': .62 } },

    'BRK-1011': { name: 'Thân giá đỡ', type: 'WIP', cost: 52000, snp: 80, safe: 160, line: 'PR-01', rate: 280, setup: 40, bom: { 'COIL-H32': 1.45 } },
    'BRK-1012': { name: 'Tai gia cường', type: 'WIP', cost: 14000, snp: 200, safe: 400, line: 'PR-03', rate: 420, setup: 25, bom: { 'COIL-H32': .32 } },
    'XMB-2041': { name: 'Thân xà ngang', type: 'WIP', cost: 148000, snp: 40, safe: 80, line: 'PR-01', rate: 210, setup: 45, bom: { 'COIL-H16': 4.1 } },
    'XMB-2042': { name: 'Đầu nối xà', type: 'WIP', cost: 36000, snp: 100, safe: 200, line: 'PR-02', rate: 340, setup: 30, bom: { 'COIL-H16': .88 } },
    'SFR-3021': { name: 'Thanh bên khung ghế', type: 'WIP', cost: 58000, snp: 60, safe: 240, line: 'PR-02', rate: 320, setup: 30, bom: { 'COIL-H16': 1.12 } },
    'SFR-3022': { name: 'Thanh ngang khung ghế', type: 'WIP', cost: 41000, snp: 60, safe: 120, line: 'PR-03', rate: 360, setup: 25, bom: { 'COIL-H16': .74 } },
    'DHG-4016': { name: 'Lá bản lề', type: 'WIP', cost: 21000, snp: 240, safe: 480, line: 'PR-03', rate: 460, setup: 25, bom: { 'COIL-H32': .38 } },
    'BPD-5011': { name: 'Tay đòn bàn đạp', type: 'WIP', cost: 38000, snp: 80, safe: 160, line: 'PR-01', rate: 300, setup: 35, bom: { 'COIL-H32': .82 } },
    'BPD-5012': { name: 'Mặt đế bàn đạp', type: 'WIP', cost: 16000, snp: 160, safe: 160, line: 'PR-03', rate: 420, setup: 20, bom: { 'COIL-H16': .3 } },

    'COIL-H32': { name: 'Thép cuộn HR 3,2 mm', type: 'BUY', unit: 'kg', cost: 17800, safe: 1500, moq: 5000, sup: 'BS', lt: 4 },
    'COIL-H16': { name: 'Thép cuộn CR 1,6 mm', type: 'BUY', unit: 'kg', cost: 21400, safe: 2000, moq: 5000, sup: 'BS', lt: 4 },
    'COIL-AL08': { name: 'Nhôm cuộn 0,8 mm', type: 'BUY', unit: 'kg', cost: 74500, safe: 300, moq: 1000, sup: 'TA', lt: 6 },
    'NUT-M10': { name: 'Đai ốc hàn M10', type: 'BUY', cost: 620, safe: 4000, moq: 10000, sup: 'KL', lt: 3 },
    'NUT-M12': { name: 'Đai ốc hàn M12', type: 'BUY', cost: 840, safe: 2000, moq: 10000, sup: 'KL', lt: 3 },
    'PIN-D08': { name: 'Chốt bản lề D8', type: 'BUY', cost: 2900, safe: 600, moq: 2000, sup: 'KL', lt: 3 }
  };
  for (const k in ITEMS) { ITEMS[k].code = k; ITEMS[k].unit = ITEMS[k].unit || 'cái'; }

  const DEFECTS = { 'Dập': ['Ba via', 'Nứt mép', 'Sai kích thước', 'Trầy xước'], 'Hàn': ['Mối hàn rỗ', 'Thiếu ngấu', 'Lệch vị trí', 'Bắn xỉ'] };
  const STOPS = [
    { line: 'WS-01', s: 565, e: 602, why: 'Thay điện cực hàn' },
    { line: 'PR-03', s: 648, e: 670, why: 'Kẹt phôi, chờ bảo trì' },
    { line: 'WR-02', s: 812, e: 826, why: 'Lỗi đầu cấp dây' }
  ];

  // [mã hàng, số lượng, ngày giao, loại F xác nhận / D dự kiến, giờ xe, đã phát chỉ thị]
  const SEED = [
    ['BRK-1010', 480, 0, 'F', '10:00', 1], ['SFR-3020', 288, 0, 'F', '11:30', 1], ['HSD-6030', 600, 0, 'F', '15:30', 1], ['DHG-4015', 480, 0, 'F', '16:30', 1],
    ['XMB-2040', 240, 1, 'F', '09:00', 1], ['BPD-5010', 400, 1, 'F', '10:30', 1], ['BRK-1010', 480, 1, 'F', '14:00', 1],
    ['SFR-3020', 360, 2, 'F', '09:30', 1], ['DHG-4015', 600, 2, 'F', '13:30', 1], ['HSD-6030', 700, 2, 'F', '15:00', 1],
    ['BRK-1010', 520, 4, 'F', '10:00', 1], ['XMB-2040', 460, 4, 'F', '14:00', 1],
    ['BPD-5010', 480, 6, 'F', '10:30', 1], ['SFR-3020', 480, 6, 'F', '14:30', 1],
    ['HSD-6030', 900, 7, 'F', '09:30', 1], ['XMB-2040', 400, 7, 'F', '15:00', 1],
    ['DHG-4015', 1440, 6, 'F', '13:30', 0], ['BRK-1010', 960, 6, 'F', '10:00', 0], ['SFR-3020', 960, 7, 'F', '09:30', 0],
    ['BPD-5010', 560, 9, 'F', '10:30', 0], ['XMB-2040', 480, 10, 'D', '09:00', 0], ['HSD-6030', 1000, 10, 'D', '15:00', 0]
  ];
  const STOCK0 = {
    'BRK-1010': 600, 'XMB-2040': 160, 'SFR-3020': 360, 'DHG-4015': 660, 'BPD-5010': 200, 'HSD-6030': 500,
    'BRK-1011': 720, 'BRK-1012': 1400, 'XMB-2041': 280, 'XMB-2042': 760, 'SFR-3021': 1080, 'SFR-3022': 420, 'DHG-4016': 1200, 'BPD-5011': 480, 'BPD-5012': 480,
    'COIL-H32': 5200, 'COIL-H16': 8600, 'COIL-AL08': 1460, 'NUT-M10': 14800, 'NUT-M12': 8200, 'PIN-D08': 1750
  };

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pad = (n, w) => String(n).padStart(w, '0');
  const rem = w => w.closed ? 0 : Math.max(0, w.qty - w.good - w.ng);
  const open = S => S.wis.filter(w => rem(w) > 0);

  function free(S, code) {
    const it = ITEMS[code]; let f = S.stock[code] - it.safe;
    for (const w of S.wis) {
      const r = rem(w); if (!r) continue;
      if (w.code === code) f += r;
      f -= r * (ITEMS[w.code].bom[code] || 0);
    }
    for (const p of S.pos) if (p.code === code && !p.done) f += p.qty;
    for (const o of S.orders) if (o.code === code && o.issued && !o.shipped) f -= o.qty;
    return Math.round(f);
  }

  // Bung BOM cho một đơn: chỉ thị thành phẩm, chỉ thị linh kiện dập còn thiếu, đề nghị mua vật tư thiếu.
  function explode(S, o) {
    const it = ITEMS[o.code], out = { wis: [], pos: [], net: [] };
    const fgDay = prevWork(o.due), chDay = prevWork(fgDay);
    const buy = (code, need) => {
      const f = free(S, code), short = Math.max(0, need - f), b = ITEMS[code];
      const q = short ? Math.ceil(short / b.moq) * b.moq : 0;
      out.net.push({ code, need, free: f, short, make: q, kind: 'Mua' });
      if (q) out.pos.push({ code, qty: q, eta: nextWork(S.day + b.lt) });
    };
    const f = free(S, o.code), short = Math.max(0, o.qty - f), q = Math.ceil(short / it.snp) * it.snp;
    out.net.push({ code: o.code, need: o.qty, free: f, short, make: q, kind: 'Sản xuất' });
    if (!q) return out;
    const kids = [], raw = {};
    for (const c in it.bom) {
      const ch = ITEMS[c], need = q * it.bom[c];
      if (ch.type === 'BUY') { raw[c] = (raw[c] || 0) + need; continue; }
      const cf = free(S, c), cs = Math.max(0, need - cf), cq = Math.ceil(cs / ch.snp) * ch.snp;
      out.net.push({ code: c, need, free: cf, short: cs, make: cq, kind: 'Sản xuất' });
      if (!cq) continue;
      kids.push({ code: c, line: ch.line, qty: cq, due: chDay * DAY + 1020 });
      for (const m in ch.bom) raw[m] = (raw[m] || 0) + cq * ch.bom[m];
    }
    for (const m in raw) buy(m, Math.round(raw[m]));
    out.wis = [...kids, { code: o.code, line: it.line, qty: q, due: fgDay * DAY + 1020, top: true }];
    return out;
  }

  function issue(S, o) {
    const x = explode(S, o), ids = [];
    for (const k of x.wis) {
      const id = ++S.wiNo;
      S.wis.push({ id, no: 'CT' + pad(id, 5), order: o.id, code: k.code, line: k.line, qty: k.qty, good: 0, ng: 0, due: k.due, deps: k.top ? ids.slice() : [] });
      ids.push(id);
    }
    for (const p of x.pos) S.pos.push({ id: ++S.poNo, no: 'PO' + pad(S.poNo, 4), code: p.code, qty: p.qty, eta: p.eta, done: false });
    o.issued = true;
    return x;
  }

  function windows(line, from, ot) {
    const w = [];
    for (let d = 0; d < HORIZON; d++) {
      const add = (s, e, k) => { s = Math.max(d * DAY + s, from); e = d * DAY + e; if (e > s) w.push({ s, e, ot: k }); };
      const day = k => { add(480, 720, k); add(780, 1020, k); };
      if (isWork(d)) { day(''); if (ot.includes(`${line}|${d}|E`)) add(1050, 1230, 'E'); }
      else if (ot.includes(`${line}|${d}|S`)) day('S');
    }
    return w;
  }

  // Xếp một lượt: công đoạn con trước, gom cùng khuôn trong ngày trên máy dập, còn lại theo hạn.
  function place(S, from, ot) {
    const jobs = open(S).map(w => ({ w, r: rem(w) })), left = new Set(jobs), end = {}, beg = {}, segs = [], miss = [];
    const L = {}; for (const k in LINES) L[k] = { t: from, last: S.lastDie[k] || '', win: windows(k, from, ot) };
    const openIds = new Set(jobs.map(j => j.w.id));
    const at = (l, t) => { for (const x of L[l].win) if (x.e > t) return Math.max(x.s, t); return Infinity; };
    while (left.size) {
      let best = null;
      for (const j of left) {
        // Tồn linh kiện đã đủ cho phần còn lại thì không phải chờ lô dập mới
        const deps = j.w.deps.filter(i => { if (!openIds.has(i)) return false; const c = S.wis.find(v => v.id === i).code; return S.stock[c] < j.r * ITEMS[j.w.code].bom[c]; });
        if (deps.some(i => end[i] === undefined)) continue;
        // Chuyển giao theo WorkTag: hàn bắt đầu được khi linh kiện dập đã ra 1 giờ, nhưng không xong trước lô dập
        const l = L[j.w.line], own = j.r / ITEMS[j.w.code].rate * 60;
        const cover = i => { const c = S.wis.find(v => v.id === i).code; return S.stock[c] / ITEMS[j.w.code].bom[c] / ITEMS[j.w.code].rate * 60; }; // số phút tồn sẵn nuôi được line
        const s = at(j.w.line, Math.max(l.t, ...deps.map(i => Math.max(beg[i] + 60, end[i] - own) - cover(i))));
        const run = j.w.good + j.w.ng > 0 ? 0 : 1;
        const same = LINES[j.w.line].kind === 'Dập' && l.last === j.w.code ? 0 : 1;
        // Giữ khuôn đang chạy nếu việc cùng khuôn không quá xa hạn (trong 1 ngày) so với việc gấp nhất
        const key = [s, run, j.w.due + (same ? DAY : 0), j.w.id];
        if (!best || key.some((v, i) => v !== best.key[i] && key.slice(0, i).every((u, n) => u === best.key[n]) && v < best.key[i])) best = { j, key, s };
      }
      if (!best) break;
      const { j, s } = best, w = j.w, it = ITEMS[w.code], l = L[w.line];
      left.delete(j);
      if (s === Infinity) { miss.push(w.id); beg[w.id] = end[w.id] = Infinity; continue; }
      beg[w.id] = s;
      let su = l.last === w.code ? 0 : it.setup, need = su + j.r / it.rate * 60, t = s;
      for (const x of l.win) {
        if (x.e <= t || need <= .01) continue;
        const a = Math.max(t, x.s), b = Math.min(x.e, a + need), sp = Math.min(su, b - a);
        segs.push({ wi: w.id, line: w.line, code: w.code, s: a, e: b, setup: sp, ot: x.ot });
        su -= sp; need -= b - a; t = b;
      }
      if (need > .01) miss.push(w.id);
      l.t = t; l.last = w.code; end[w.id] = need > .01 ? Infinity : t;
    }
    let lateMin = 0; const late = [];
    for (const { w } of jobs) if (end[w.id] > w.due + .5) { late.push({ wi: w.id, min: Math.min(end[w.id], HORIZON * DAY) - w.due }); lateMin += Math.min(end[w.id], HORIZON * DAY) - w.due; }
    return { segs, end, late, lateMin, miss };
  }

  // Còn trễ hạn thì mở tăng ca đúng line: tối ngày thường trước, Chủ nhật sau. Chỉ giữ ca làm giảm trễ.
  function schedule(S, from) {
    const ot = S.sched ? S.sched.ot.filter(k => +k.split('|')[1] * DAY + 1050 <= from) : [];
    const regular = place(S, from, ot); let cur = regular; const tried = new Set();
    for (let n = 0; n < 60 && cur.late.length; n++) {
      let win = null;
      for (const x of [...cur.late].sort((a, b) => cur.end[a.wi] - cur.end[b.wi])) {
        const w = S.wis.find(v => v.id === x.wi), last = Math.floor(Math.min(cur.end[x.wi], (HORIZON - 1) * DAY) / DAY);
        const cand = [];
        const ls = [w.line, ...w.deps.map(i => S.wis.find(v => v.id === i).line)];
        for (const k of ['E', 'S']) for (const l of ls) for (let d = Math.floor(from / DAY); d <= last; d++)
          if (k === 'E' ? isWork(d) && d * DAY + 1230 > from : isSun(d)) cand.push(`${l}|${d}|${k}`);
        for (const c of cand) {
          if (ot.includes(c) || tried.has(c)) continue;
          const r = place(S, from, [...ot, c]);
          if (r.lateMin < cur.lateMin - 1) { win = { c, r }; break; }
          tried.add(c);
        }
        if (win) break;
      }
      if (!win) break;
      ot.push(win.c); cur = win.r; tried.clear();
    }
    // Bỏ ca tăng ca không còn việc
    const used = new Set(cur.segs.filter(s => s.ot).map(s => `${s.line}|${Math.floor(s.s / DAY)}|${s.ot}`));
    const past = S.sched ? S.sched.segs.filter(s => s.s < from).map(s => ({ ...s, e: Math.min(s.e, from) })) : [];
    return { segs: [...past, ...cur.segs], ot: ot.filter(k => used.has(k) || +k.split('|')[1] * DAY < from - DAY), late: cur.late, miss: cur.miss, before: regular.late.length, at: from, ver: (S.sched ? S.sched.ver : 11) + 1 };
  }
  const otHours = (sc, key) => sc.segs.filter(s => s.ot && `${s.line}|${Math.floor(s.s / DAY)}|${s.ot}` === key).reduce((a, s) => a + (s.e - s.s) / 60, 0);

  function book(S, w, good, ng, why, h) {
    const it = ITEMS[w.code];
    w.good += good; w.ng += ng; S.stock[w.code] += good;
    for (const c in it.bom) S.stock[c] = Math.max(0, +(S.stock[c] - (good + ng) * it.bom[c]).toFixed(2));
    let g = S.logs.find(x => x.h === h && x.wi === w.id);
    if (!g) S.logs.push(g = { h, line: w.line, wi: w.id, code: w.code, good: 0, ng: 0 });
    g.good += good; g.ng += ng;
    if (ng) S.defects[why] = (S.defects[why] || 0) + ng;
    S.lastDie[w.line] = w.code;
  }

  // Việc đang/kế tiếp của line theo thứ tự lịch đã duyệt
  function current(S, line) {
    const seen = new Set();
    for (const s of S.sched.segs.filter(s => s.line === line).sort((a, b) => a.s - b.s)) {
      if (seen.has(s.wi)) continue; seen.add(s.wi);
      const w = S.wis.find(v => v.id === s.wi);
      if (rem(w) > 0) return w;
    }
    return null;
  }

  function advance(S, to) {
    for (let m = S.now; m < to; m++) {
      if (m < 480 || (m >= 720 && m < 780) || m >= 1020) continue;
      const h = Math.floor(m / 60);
      for (const l in LINES) {
        const r = S.run[l];
        if (S.stops.some(x => x.line === l && m >= x.s && m < x.e)) { r.down++; continue; }
        const w = current(S, l);
        if (!w) { r.idle++; continue; }
        const it = ITEMS[w.code];
        if (S.lastDie[l] !== w.code) { S.lastDie[l] = w.code; r.setup = it.setup; }
        if (r.setup > 0) { r.setup--; r.su++; continue; }
        if (Object.entries(it.bom).some(([c, u]) => S.stock[c] < u * 8)) { r.wait++; continue; }
        r.runMin++; r.ideal += it.rate / .94 / 60;
        r.acc += it.rate / 60 * LINES[l].perf * (.94 + rnd() * .12);
        const n = Math.min(Math.floor(r.acc), rem(w)); r.acc -= Math.floor(r.acc);
        let ng = 0; for (let i = 0; i < n; i++) if (rnd() < LINES[l].ngr) ng++;
        const ds = DEFECTS[LINES[l].kind];
        book(S, w, n - ng, ng, ds[Math.floor(Math.pow(rnd(), 1.8) * ds.length)], h);
      }
    }
    S.now = Math.max(S.now, to); S.rnd = seed;
  }

  function create() {
    seed = 7;
    const S = { v: 1, day: 0, now: 480, wiNo: 4180, poNo: 730, shipNo: 2210, stock: { ...STOCK0 }, orders: [], wis: [], pos: [], logs: [], defects: {}, stops: STOPS, lastDie: {}, run: {}, moves: [], sched: null };
    for (const l in LINES) S.run[l] = { down: 0, su: 0, idle: 0, wait: 0, runMin: 0, ideal: 0, acc: 0, setup: 0 };
    S.pos.push({ id: 1, no: 'PO0726', code: 'COIL-H32', qty: 5000, eta: 1, done: false }, { id: 2, no: 'PO0728', code: 'COIL-H16', qty: 5000, eta: 2, done: false }, { id: 3, no: 'PO0730', code: 'NUT-M10', qty: 10000, eta: 0, done: false });
    SEED.forEach((r, i) => S.orders.push({ id: i + 1, no: 'DH2612-' + pad(141 + i, 3), code: r[0], qty: r[1], due: r[2], kind: r[3], truck: r[4], issued: false, loaded: 0, shipped: false }));
    S.orders.forEach((o, i) => { if (SEED[i][5]) issue(S, o); });
    S.sched = schedule(S, 480);
    advance(S, 600); ship(S, S.orders[0], '09:52');
    advance(S, 690); ship(S, S.orders[1], '11:24');
    advance(S, 860);
    S.orders[2].loaded = 300;
    S.sched = schedule(S, S.now);
    return S;
  }

  function ship(S, o, at) {
    if (S.stock[o.code] < o.qty) return false;
    S.stock[o.code] -= o.qty; o.loaded = o.qty; o.shipped = true; o.shipAt = at; o.note = 'PXK' + pad(++S.shipNo, 5);
    return true;
  }

  // Sản lượng kế hoạch của lịch trong khoảng [a, b)
  function planned(S, a, b, line) {
    let n = 0;
    for (const s of S.sched.segs) {
      if (line && s.line !== line) continue;
      const x = Math.max(a, s.s + s.setup), y = Math.min(b, s.e);
      if (y > x) n += (y - x) / 60 * ITEMS[s.code].rate;
    }
    return n;
  }
  function made(S, line, h) {
    const r = { good: 0, ng: 0 };
    for (const g of S.logs) if ((!line || g.line === line) && (h === undefined || g.h === h)) { r.good += g.good; r.ng += g.ng; }
    return r;
  }
  // OEE = Khả dụng × Hiệu suất × Chất lượng
  function oee(S, line) {
    const ls = line ? [line] : Object.keys(LINES); let tot = 0, run = 0, ideal = 0, good = 0, all = 0;
    for (const l of ls) { const r = S.run[l], m = made(S, l); tot += r.down + r.su + r.wait + r.runMin; run += r.runMin; ideal += r.ideal; good += m.good; all += m.good + m.ng; }
    const A = tot ? run / tot : 0, P = ideal ? Math.min(1, all / ideal) : 0, Q = all ? good / all : 0;
    return { A, P, Q, v: A * P * Q };
  }

  // 14 ngày làm việc trước hôm nay, dữ liệu mẫu cố định: [ngày/tháng, đạt, NG]
  const HISTORY = [['12/12', 9120, 71], ['14/12', 9480, 68], ['15/12', 9310, 74], ['16/12', 9655, 62], ['17/12', 9702, 58], ['18/12', 9540, 63], ['19/12', 9015, 66], ['21/12', 9610, 54], ['22/12', 9788, 49], ['23/12', 9820, 52], ['24/12', 9455, 47], ['25/12', 9630, 50], ['26/12', 9210, 45], ['28/12', 9764, 46]];

  const setSeed = s => { if (s) seed = s; };
  root.Core = { DAY, HORIZON, date, HOLIDAY, isSun, isWork, CUSTOMERS, SUPPLIERS, LINES, ITEMS, DEFECTS, HISTORY, rem, open, free, explode, issue, schedule, otHours, book, current, advance, create, ship, planned, made, oee, setSeed, pad };
})(typeof window === 'undefined' ? globalThis : window);
