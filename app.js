{
  const C = window.Core, { LINES, ITEMS, CUSTOMERS, SUPPLIERS, DAY } = C;
  const $ = s => document.querySelector(s), KEY = 'nexus-auto-vn-3';
  const nf = new Intl.NumberFormat('vi-VN'), n0 = v => nf.format(Math.round(v));
  const pct = (v, d = 1) => (v * 100).toFixed(d).replace('.', ',') + '%';
  const vnd = v => v >= 1e9 ? (v / 1e9).toFixed(2).replace('.', ',') + ' tỷ' : n0(v / 1e6) + ' triệu';
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  const dm = d => { const x = C.date(d); return `${C.pad(x.getDate(), 2)}/${C.pad(x.getMonth() + 1, 2)}`; };
  const day = d => `${DOW[C.date(d).getDay()]} ${dm(d)}`;
  const hm = m => { m = Math.round(m) % DAY; return `${C.pad(Math.floor(m / 60), 2)}:${C.pad(m % 60, 2)}`; };
  const at = m => m === Infinity ? 'chưa xếp được' : `${hm(m)} ${day(Math.floor(m / DAY))}`;
  const tag = (t, k = '') => `<span class="tag ${k}">${t}</span>`;
  const bar = (v, k = '') => `<div class="bar ${k}"><i style="width:${Math.max(0, Math.min(1, v)) * 100}%"></i></div>`;
  const th = a => `<thead><tr>${a.map(x => x[0] === '>' ? `<th class="n">${x.slice(1)}</th>` : `<th>${x}</th>`).join('')}</tr></thead>`;
  const table = (heads, rows, empty = 'Không có dữ liệu phù hợp.') => `<div class="scroll"><table class="stack">${th(heads)}<tbody>${rows.join('') || `<tr><td colspan="${heads.length}">${empty}</td></tr>`}</tbody></table></div>`;
  const item = c => `<b>${c}</b><small>${ITEMS[c].name}</small>`;
  const head = (t, p, r = '') => `<div class="head"><div><h1>${t}</h1>${p ? `<p>${p}</p>` : ''}</div>${r ? `<div class="row">${r}</div>` : ''}</div>`;
  const kpis = a => `<div class="kpis">${a.map(([l, v, u]) => `<div><span>${l}</span><b>${v}${u ? ` <small>${u}</small>` : ''}</b></div>`).join('')}</div>`;

  // Trạng thái
  let S; const U = { hour: '', order: '', cust: '', plan: 'don', sel: [], stock: '', line: 'WR-01', good: null, ng: 0, why: '', hi: 0 };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  const fix = s => { for (const x of s.sched.late) if (x.min === null) x.min = Infinity; return s; };
  try { const t = localStorage.getItem(KEY); if (t) { S = fix(JSON.parse(t)); C.setSeed(S.rnd); } } catch (e) { S = null; }
  if (!S || S.v !== 1) S = C.create();
  const wi = id => S.wis.find(w => w.id === id), ord = id => S.orders.find(o => o.id === id);
  const inSched = w => S.sched.segs.some(s => s.wi === w.id);
  const pending = () => C.open(S).filter(w => !inSched(w) && w.qty - w.good - w.ng > 0);
  const endOf = id => Math.max(...S.sched.segs.filter(s => s.wi === id).map(s => s.e));
  const truck = o => o.due * DAY + +o.truck.slice(0, 2) * 60 + +o.truck.slice(3);
  // Đơn trễ thật: lượng tồn cộng lượng sẽ xong trước giờ xe chạy không đủ cho các đơn đến hạn tới lúc đó
  function risk(o) {
    if (o.shipped) return null;
    const need = S.orders.filter(x => x.code === o.code && !x.shipped && (truck(x) < truck(o) || x.id === o.id)).reduce((a, x) => a + x.qty, 0);
    let have = S.stock[o.code]; const t = truck(o);
    for (const w of C.open(S)) if (w.code === o.code) {
      const seg = S.sched.segs.filter(s => s.wi === w.id && s.e > S.now), sum = seg.reduce((a, s) => a + s.e - Math.max(s.s, S.now) - s.setup, 0);
      if (!sum) { if (inSched(w) && S.now + C.rem(w) / ITEMS[w.code].rate * 60 <= t) have += C.rem(w); continue; } // chạy lố giờ đã xếp
      have += C.rem(w) * Math.min(1, seg.reduce((a, s) => a + Math.max(0, Math.min(t, s.e) - Math.max(s.s, S.now) - s.setup), 0) / sum);
    }
    return Math.max(0, Math.round(need - have));
  }
  const ostat = o => o.shipped ? ['Đã giao', 'good'] : !o.issued ? ['Chưa phát chỉ thị', ''] : risk(o) ? [`Thiếu ${n0(risk(o))} cái`, 'bad'] : S.stock[o.code] >= S.orders.filter(x => x.code === o.code && !x.shipped && truck(x) <= truck(o)).reduce((a, x) => a + x.qty, 0) ? ['Đủ hàng', 'good'] : ['Đang sản xuất', 'info'];
  const lineStat = l => S.stops.some(x => x.line === l && S.now >= x.s && S.now < x.e) ? ['Dừng máy', 'bad'] : S.now >= 1020 ? ['Hết ca', ''] : !C.current(S, l) ? ['Hết việc', ''] : S.run[l].setup > 0 ? ['Đang thay khuôn', 'warn'] : ['Đang chạy', 'good'];
  const low = () => Object.keys(ITEMS).filter(c => S.stock[c] < ITEMS[c].safe);

  function alerts() {
    const a = [];
    for (const o of S.orders) if (!o.shipped && truck(o) < S.now) a.push(['bad', 'Quá giờ xe', `${o.no} chưa xuất ${n0(o.qty)} ${o.code}`, `Giờ xe ${o.truck}, ${CUSTOMERS[ITEMS[o.code].cust].name}`, 'xuat-hang', 'Xuất hàng']);
      else if (o.issued && !o.shipped && risk(o)) a.push(['bad', 'Nguy cơ trễ giao', `${o.no} thiếu ${n0(risk(o))} ${o.code}`, `Xe ${o.truck} ${day(o.due)}, ${CUSTOMERS[ITEMS[o.code].cust].name}`, 'lich', 'Xem lịch']);
    for (const l in LINES) { const m = C.made(S, l), p = C.planned(S, 480, S.now, l), t = m.good + m.ng; if (p > 60 && t / p < .93) a.push(['warn', 'Chậm kế hoạch', `${l} đạt ${pct(t / p, 0)} kế hoạch đến giờ`, S.run[l].down ? `Đã dừng máy ${S.run[l].down} phút: ${S.stops.filter(x => x.line === l).map(x => x.why.toLowerCase()).join(', ')}` : 'Tốc độ thấp hơn tiêu chuẩn', 'chat-luong', 'Xem OEE']); }
    for (const c of low()) { const po = S.pos.find(p => p.code === c && !p.done); a.push(['warn', 'Dưới tồn an toàn', `${c} còn ${n0(S.stock[c])} ${ITEMS[c].unit}`, `Mức an toàn ${n0(ITEMS[c].safe)}. ${po ? `${po.no} về ${day(po.eta)}` : S.wis.some(w => w.code === c && C.rem(w)) ? 'Đã có chỉ thị bù' : 'Chưa có nguồn bù'}`, 'ton-kho', 'Xem tồn']); }
    const p = pending().length; if (p) a.unshift(['bad', 'Chưa xếp lịch', `${p} chỉ thị mới chưa có trong lịch`, 'Tạo lại lịch để giao việc cho line', 'lich', 'Mở lịch']);
    const u = S.orders.filter(o => !o.issued); if (u.length) a.push(['info', 'Chờ phát chỉ thị', `${u.length} đơn chưa phát chỉ thị`, `Đơn gần nhất giao ${day(Math.min(...u.map(o => o.due)))}`, 'chi-thi', 'Phát chỉ thị']);
    return a;
  }

  // Biểu đồ
  const charts = {};
  const ro = new ResizeObserver(es => es.forEach(e => charts[e.target.id]?.(e.target)));
  const nice = m => { const p = 10 ** Math.floor(Math.log10(m || 1)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(v => v >= m); };
  charts.hours = el => {
    const l = U.hour, W = el.clientWidth, H = innerWidth > 1080 ? 380 : 280, hs = [8, 9, 10, 11, 13, 14, 15, 16], L = 48, B = H - 34, T = 16;
    const d = hs.map(h => { const m = C.made(S, l || undefined, h), full = C.planned(S, h * 60, h * 60 + 60, l), part = S.now >= h * 60 + 60 ? full : C.planned(S, h * 60, Math.max(h * 60, S.now), l); return { h, a: m.good, ng: m.ng, p: full, part, on: S.now > h * 60 }; });
    const max = nice(Math.max(10, ...d.map(x => Math.max(x.a, x.p))) / 4) * 4, y = v => B - (B - T) * v / max, bw = (W - L) / hs.length, w = Math.min(24, bw * .5);
    let s = '';
    for (let i = 0; i <= 4; i++) s += `<line x1="${L}" x2="${W}" y1="${y(max * i / 4)}" y2="${y(max * i / 4)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(max * i / 4) + 4}" text-anchor="end">${n0(max * i / 4)}</text>`;
    d.forEach((x, i) => {
      const c = L + bw * (i + .5), t = y(x.a), run = S.now > x.h * 60 && S.now < x.h * 60 + 60;
      if (x.a) s += `<path d="M${c - w / 2} ${B}V${t + 4}q0-4 4-4h${w - 8}q4 0 4 4V${B}z" fill="var(--s1)"/>`;
      s += `<line x1="${c - w / 2 - 6}" x2="${c + w / 2 + 6}" y1="${y(x.p)}" y2="${y(x.p)}" stroke="var(--ink)" stroke-width="2.5"/>`;
      s += `<text x="${c}" y="${B + 20}" text-anchor="middle">${x.h}h</text>`;
      s += `<rect x="${L + bw * i}" y="${T}" width="${bw}" height="${B - T}" fill="transparent" tabindex="0" data-tip="${x.h}:00–${x.h + 1}:00${run ? ' (đang chạy)' : ''}\nĐạt: ${n0(x.a)} cái\nNG: ${x.ng} cái\nKế hoạch cả giờ: ${n0(x.p)} cái${run ? `\nKế hoạch đến ${hm(S.now)}: ${n0(x.part)} cái` : ''}"/>`;
    });
    el.setAttribute('height', H); el.innerHTML = s;
  };
  charts.ppm = el => {
    const t = C.made(S), d = [...C.HISTORY, ['29/12', t.good, t.ng]].map(r => ({ l: r[0], v: r[2] / (r[1] + r[2]) * 1e6, r })), W = el.clientWidth, H = 250, L = 52, B = 214, T = 22, TG = 5000;
    const max = nice(Math.max(...d.map(x => x.v), TG) / 4) * 4, y = v => B - (B - T) * v / max, x = i => L + 14 + (W - L - 34) * i / (d.length - 1);
    let s = '';
    for (let i = 0; i <= 4; i++) s += `<line x1="${L}" x2="${W}" y1="${y(max * i / 4)}" y2="${y(max * i / 4)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(max * i / 4) + 4}" text-anchor="end">${n0(max * i / 4)}</text>`;
    s += `<line x1="${L}" x2="${W}" y1="${y(TG)}" y2="${y(TG)}" stroke="var(--mute)" stroke-width="1.5" stroke-dasharray="6 4"/><text x="${L + 6}" y="${y(TG) + 17}">Mục tiêu ${n0(TG)}</text>`;
    s += `<polyline points="${d.map((p, i) => x(i) + ',' + y(p.v)).join(' ')}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round"/>`;
    const step = W < 560 ? 4 : 2, last = d.length - 1;
    d.forEach((p, i) => {
      if ((last - i) % step === 0) s += `<text x="${x(i)}" y="${B + 20}" text-anchor="${i === last ? 'end' : 'middle'}" ${i === last ? `dx="18"` : ''}>${p.l}</text>`;
      s += `<circle cx="${x(i)}" cy="${y(p.v)}" r="${i === last ? 5 : 4}" fill="var(--s1)" stroke="var(--panel)" stroke-width="2"/><rect x="${x(i) - 12}" y="${T}" width="24" height="${B - T}" fill="transparent" tabindex="0" data-tip="${p.l}\n${n0(p.v)} PPM\nĐạt ${n0(p.r[1])}, NG ${p.r[2]}"/>`;
    });
    s += `<text class="v" x="${x(last) + 6}" y="${y(d[last].v) + 24}" text-anchor="end">${n0(d[last].v)}</text>`;
    el.setAttribute('height', H); el.innerHTML = s;
  };

  // Màn hình
  const V = {};
  V['tong-quan'] = () => {
    const m = C.made(S), tot = m.good + m.ng, p = C.planned(S, 480, S.now), full = C.planned(S, 480, DAY), o = C.oee(S), tod = S.orders.filter(x => x.due === 0), al = alerts();
    const worst = Object.keys(LINES).map(l => [l, (C.made(S, l).good + C.made(S, l).ng) / (C.planned(S, 480, S.now, l) || 1)]).sort((a, b) => a[1] - b[1])[0];
    return head(`Đến ${hm(S.now)}, nhà máy đạt ${pct(tot / p, 0)} kế hoạch${worst[1] < .97 ? `, ${worst[0]} chậm nhất` : ''}`, '') +
      kpis([['Sản lượng hôm nay', n0(tot), `/ ${n0(full)} cái`], ['OEE toàn xưởng', pct(o.v), 'mục tiêu 75%'], ['Tỷ lệ NG', n0(m.ng / tot * 1e6), 'PPM'], ['Chuyến hàng đã giao', tod.filter(x => x.shipped).length, `/ ${tod.length} chuyến hôm nay`], ['Giá trị đã giao hôm nay', vnd(tod.filter(x => x.shipped).reduce((a, x) => a + x.qty * ITEMS[x.code].price, 0)), 'đ']]) +
      `<div class="two"><section><div class="head"><h2>Sản lượng theo giờ</h2><label class="row">Line <select id="hourLine"><option value="">Tất cả</option>${Object.keys(LINES).map(l => `<option ${U.hour === l ? 'selected' : ''}>${l}</option>`).join('')}</select></label></div>
      <div class="key"><span><i style="background:var(--s1)"></i>Thực tế đạt (cái)</span><span><i style="background:var(--ink);height:3px"></i>Kế hoạch theo lịch</span></div><svg class="ch" id="hours" role="img" aria-label="Sản lượng thực tế và kế hoạch theo giờ"></svg></section>
      <section><h2>Cần xử lý (${al.length})</h2><ul class="alerts">${al.slice(0, 6).map(a => `<li>${tag(a[1], a[0])}<div style="grid-column:1/3">${a[2]}<small>${a[3]}</small></div><a href="#${a[4]}" style="grid-area:1/3">${a[5]}</a></li>`).join('') || '<li><div>Không có cảnh báo.</div></li>'}</ul></section></div>
      <section><h2>Trạng thái line</h2><div class="lines">${Object.keys(LINES).map(l => {
        const w = C.current(S, l), x = C.made(S, l), t = x.good + x.ng, pl = C.planned(S, 480, S.now, l), st = lineStat(l);
        return `<a href="#tablet" data-line="${l}"><div class="t"><div><b>${l}</b><small>${LINES[l].name}</small></div>${tag(...st)}</div><div class="q">${n0(t)} <small>/ ${n0(pl)} cái đến giờ</small></div>${bar(t / (pl || 1), t / pl < .93 ? 'low' : '')}<small>${w ? `${w.code}, ${w.no}: ${n0(w.good)}/${n0(w.qty)}` : 'Không còn chỉ thị'}<br>OEE ${pct(C.oee(S, l).v)}, dừng ${S.run[l].down} phút</small></a>`;
      }).join('')}</div></section>`;
  };

  V['don-hang'] = () => {
    const q = U.order.toLowerCase(), rows = S.orders.filter(o => (!U.cust || ITEMS[o.code].cust === U.cust) && (!q || `${o.no} ${o.code} ${ITEMS[o.code].name}`.toLowerCase().includes(q))).sort((a, b) => truck(a) - truck(b));
    const op = S.orders.filter(o => !o.shipped), val = a => a.reduce((s, o) => s + o.qty * ITEMS[o.code].price, 0);
    return head('Đơn hàng', 'Đơn xác nhận và dự kiến của khách hàng, theo giờ xe chạy.', '<button data-a="neworder">Thêm đơn hàng</button>') +
      kpis([['Đơn chưa giao', op.length, 'đơn'], ['Giá trị chưa giao', vnd(val(op)), 'đ'], ['Đơn xác nhận', op.filter(o => o.kind === 'F').length, 'đơn'], ['Đơn dự kiến', op.filter(o => o.kind === 'D').length, 'đơn']]) +
      `<section><div class="row"><label class="f">Tìm mã đơn, mã hàng<input id="oq" value="${esc(U.order)}"></label><label class="f">Khách hàng<select id="oc"><option value="">Tất cả</option>${Object.entries(CUSTOMERS).map(([k, c]) => `<option value="${k}" ${U.cust === k ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label></div>` +
      table(['Mã đơn', 'Khách hàng', 'Mã hàng', '>Số lượng', '>Đơn giá (đ)', '>Thành tiền (đ)', 'Giờ giao', 'Loại', 'Trạng thái'], rows.map(o => { const it = ITEMS[o.code], c = CUSTOMERS[it.cust]; return `<tr><td class="nw">${o.no}</td><td>${c.name}<small>${c.place}</small></td><td>${item(o.code)}</td><td class="n">${n0(o.qty)}</td><td class="n">${n0(it.price)}</td><td class="n">${n0(o.qty * it.price)}</td><td class="nw">${o.truck} ${day(o.due)}</td><td>${o.kind === 'F' ? 'Xác nhận' : 'Dự kiến'}</td><td>${tag(...ostat(o))}</td></tr>`; })) + `<p class="sub">Đơn giá chưa gồm thuế GTGT.</p></section>`;
  };

  V['chi-thi'] = () => {
    const un = S.orders.filter(o => !o.issued); U.sel = U.sel.filter(i => un.some(o => o.id === i));
    const w = [...S.wis].reverse(), pd = pending().length;
    return head('Kế hoạch và chỉ thị', 'Chọn đơn để hệ thống bung BOM, trừ tồn khả dụng, rồi sinh chỉ thị sản xuất và đề nghị mua.', `<button data-a="explode" ${U.sel.length ? '' : 'disabled'}>Tạo chỉ thị (${U.sel.length} đơn)</button>`) +
      (pd ? `<p class="note warn">${pd} chỉ thị chưa có trong lịch sản xuất. <a href="#lich">Mở lịch để xếp lại</a></p>` : '') +
      `<section><h2>Đơn chờ phát chỉ thị</h2>` + table(['Chọn', 'Mã đơn', 'Mã hàng', '>Cần giao', '>Tồn khả dụng', '>Thiếu', 'Ngày giao', 'Loại'], un.map(o => { const f = C.free(S, o.code); return `<tr class="${U.sel.includes(o.id) ? 'sel' : ''}"><td><input type="checkbox" id="so${o.id}" data-sel="${o.id}" aria-label="Chọn ${o.no}" ${U.sel.includes(o.id) ? 'checked' : ''}></td><td class="nw">${o.no}</td><td>${item(o.code)}</td><td class="n">${n0(o.qty)}</td><td class="n">${n0(f)}</td><td class="n">${n0(Math.max(0, o.qty - f))}</td><td class="nw">${day(o.due)}</td><td>${o.kind === 'F' ? 'Xác nhận' : 'Dự kiến'}</td></tr>`; }), 'Mọi đơn đã được phát chỉ thị.') +
      `<p class="sub">Tồn khả dụng = tồn thực + đang sản xuất + đang mua − nhu cầu đã phát − tồn an toàn. Số âm nghĩa là nguồn hiện có chưa phục hồi đủ mức an toàn.</p></section>
      <section><h2>Chỉ thị sản xuất (${w.length})</h2>` + table(['Chỉ thị', 'Mã hàng', 'Line', 'Cho đơn', '>Số lượng', '>Đạt', '>NG', 'Tiến độ', 'Hạn nội bộ', 'Trạng thái', 'WorkTag'], w.map(x => `<tr><td class="nw">${x.no}</td><td>${item(x.code)}</td><td class="nw">${x.line}</td><td class="nw">${ord(x.order).no}</td><td class="n">${n0(x.qty)}</td><td class="n">${n0(x.good)}</td><td class="n">${x.ng}</td><td>${bar((x.good + x.ng) / x.qty, C.rem(x) ? '' : 'ok')}</td><td class="nw">${at(x.due)}</td><td>${tag(...(!C.rem(x) ? ['Hoàn thành', 'good'] : !inSched(x) ? ['Chưa xếp lịch', 'bad'] : x.good + x.ng ? ['Đang chạy', 'info'] : ['Chờ', '']))}</td><td><button class="ghost sm" data-tagwi="${x.id}">${Math.ceil(x.qty / ITEMS[x.code].snp)} thẻ</button></td></tr>`)) + '</section>';
  };

  // Màu Gantt theo dòng sản phẩm, cố định theo mã; nhãn luôn in trên thanh
  const FAM = { BRK: ['#1b64be', 'Giá đỡ động cơ'], XMB: ['#a8420c', 'Xà ngang sàn'], SFR: ['#00705f', 'Khung ghế'], DHG: ['#a62a62', 'Bản lề'], BPD: ['#5a3fd0', 'Bàn đạp phanh'], HSD: ['#4d5866', 'Tấm chắn nhiệt'] };
  V.lich = () => {
    const sc = S.sched, segs = sc.segs, lastD = Math.max(4, ...segs.map(s => Math.floor((s.e - 1) / DAY))), D0 = 465, D1 = 1245, PX = 330, nd = lastD + 1, W = nd * PX;
    const X = m => { const d = Math.floor(m / DAY); return (d + Math.max(0, Math.min(1, (m - d * DAY - D0) / (D1 - D0)))) * PX; };
    const lateIds = new Set(sc.late.map(x => x.wi)), pd = pending().length, hi = U.hi && wi(U.hi) ? wi(U.hi).order : 0;
    // Gộp các đoạn liền nhau của cùng chỉ thị (qua giờ nghỉ trưa) thành một thanh
    const merged = [];
    for (const s of [...segs].sort((a, b) => a.line < b.line ? -1 : a.line > b.line ? 1 : a.s - b.s)) { const p = merged[merged.length - 1]; if (p && p.wi === s.wi && p.line === s.line && !p.ot === !s.ot && s.s - p.e <= 61) p.e = s.e; else merged.push({ ...s }); }
    const futureOt = sc.ot.filter(k => C.otHours(sc, k) > 0), RATE = 48000;
    const otRows = futureOt.map(k => { const [l, d, t] = k.split('|'), h = C.otHours(sc, k), mul = t === 'S' ? 2 : 1.5; return { l, d: +d, t, h, mul, cost: h * LINES[l].crew * RATE * mul }; });
    const days = [...Array(nd).keys()], off = d => C.HOLIDAY[d] || (C.isSun(d) ? 'Chủ nhật' : '');
    return head('Lịch sản xuất', `Phiên bản ${sc.ver}, lập lúc ${hm(sc.at)}. Dập gom theo khuôn, hàn theo hạn, tự mở tăng ca khi giờ thường không đủ.`, `<button data-a="replan">Tạo lại lịch từ ${hm(S.now)}</button>`) +
      (pd ? `<p class="note warn">${pd} chỉ thị mới chưa có trong lịch. Bấm Tạo lại lịch để xếp.</p>` : '') +
      kpis([['Chỉ thị trong lịch', C.open(S).filter(inSched).length, 'đang mở'], ['Ca tăng ca', futureOt.length, `ca, ${n0(otRows.reduce((a, o) => a + o.h, 0))} giờ`], ['Chi phí tăng ca', n0(otRows.reduce((a, o) => a + o.cost, 0)), 'đ'], ['Trễ hạn nội bộ', sc.late.length, `chỉ thị (${sc.before} nếu không tăng ca)`]]) +
      `<section><div class="key">${Object.values(FAM).map(f => `<span><i style="background:${f[0]}"></i>${f[1]}</span>`).join('')}<span><i style="background:repeating-linear-gradient(135deg,var(--mute) 0 3px,transparent 3px 6px)"></i>Tăng ca</span><span><i style="outline:2px solid var(--bad);outline-offset:-2px"></i>Trễ hạn nội bộ</span></div>
      <div class="gantt" id="gantt"><div class="gi" style="width:${W + 150}px"><div class="gr hd"><b>Line</b><div class="gt">${days.map(d => `<div class="gd ${off(d) ? 'off' : ''}" style="left:${d * PX}px;width:${PX}px">${day(d)}<small>${off(d) || '08:00–17:00'}</small></div>`).join('')}</div></div>
      ${Object.keys(LINES).map(l => `<div class="gr"><b>${l}<small>${LINES[l].name}</small></b><div class="gt">${days.map(d => `<div class="gd ${off(d) ? 'off' : ''}" style="left:${d * PX}px;width:${PX}px"></div>`).join('')}${merged.filter(s => s.line === l).map(s => {
        const w = wi(s.wi), a = X(s.s), b = X(s.e), px = Math.max(3, b - a - 2), done = s.e <= S.now;
        return `<button class="sg ${s.ot ? 'ot' : ''} ${lateIds.has(s.wi) ? 'late' : ''} ${done && !hi ? 'done' : ''} ${hi && w.order !== hi ? 'dim' : ''}" style="left:${a}px;width:${px}px;--c:${FAM[s.code.slice(0, 3)][0]}${px < 60 ? ';padding:0' : ''}" data-seg="${s.wi}" aria-label="${s.code} ${w.no}" data-tip="${s.code} ${ITEMS[s.code].name}\n${w.no}, đơn ${ord(w.order).no}\n${at(s.s)} đến ${at(s.e)}${s.ot ? ' (tăng ca)' : ''}\nĐạt ${n0(w.good)}/${n0(w.qty)} cái\nHạn nội bộ ${at(w.due)}">${px >= 74 ? s.code : ''}${px >= 74 ? `<small>${n0(w.qty)} cái</small>` : ''}</button>`;
      }).join('')}<div class="now" style="left:${X(S.now)}px"></div></div></div>`).join('')}</div></div>
      <p class="sub">Vạch đỏ là thời điểm hiện tại. Bấm vào một thanh để làm nổi các chỉ thị của cùng đơn hàng.</p></section>
      <div class="two"><section><h2>Tăng ca hệ thống đề xuất</h2>` + table(['Line', 'Ngày', 'Khung giờ', '>Giờ', '>Người', 'Hệ số', '>Chi phí (đ)'], otRows.map(o => `<tr><td>${o.l}</td><td class="nw">${day(o.d)}</td><td class="nw">${o.t === 'S' ? '08:00–17:00' : '17:30–20:30'}</td><td class="n">${o.h.toFixed(1).replace('.', ',')}</td><td class="n">${LINES[o.l].crew}</td><td>${o.mul * 100}%</td><td class="n">${n0(o.cost)}</td></tr>`), 'Giờ thường đủ năng lực, không cần tăng ca.') + `<p class="sub">Hệ số theo Điều 98 Bộ luật Lao động 2019: ngày thường 150%, ngày nghỉ tuần 200%, ngày lễ 300%. Lịch không xếp tăng ca ngày lễ. Đơn giá giờ công mẫu ${n0(RATE)} đ.</p></section>
      <section><h2>Chỉ thị trễ hạn nội bộ</h2>` + table(['Chỉ thị', 'Xong lúc', 'Giao hàng'], sc.late.map(x => { const w = wi(x.wi), o = ord(w.order), r = risk(o); return `<tr><td>${w.no}<small>${w.code}, ${w.line}</small></td><td class="nw">${at(endOf(x.wi))}<small>hạn ${at(w.due)}</small></td><td>${r ? tag(`Thiếu ${n0(r)}`, 'bad') : tag('Vẫn kịp xe', 'good')}<small>${o.truck} ${day(o.due)}</small></td></tr>`; }), 'Không có chỉ thị trễ.') + `<p class="sub">Hạn nội bộ là cuối ca của ngày làm việc trước ngày giao.</p></section></div>`;
  };

  V.tablet = () => {
    const l = U.line, w = C.current(S, l), ds = C.DEFECTS[LINES[l].kind], st = lineStat(l);
    const q = []; for (const s of S.sched.segs.filter(s => s.line === l && s.e > S.now).sort((a, b) => a.s - b.s)) if (!q.includes(s.wi) && C.rem(wi(s.wi)) > 0 && (!w || s.wi !== w.id)) q.push(s.wi);
    let panel = `<div><h2>${l} không còn chỉ thị trong lịch</h2></div><div class="r"><a href="#lich">Mở lịch sản xuất</a></div>`;
    if (w) {
      const it = ITEMS[w.code], done = w.good + w.ng, no = Math.floor(done / it.snp) + 1, all = Math.ceil(w.qty / it.snp), r = C.rem(w), left = Math.min(r, it.snp - done % it.snp);
      if (U.good === null || U.good > r) U.good = left; if (!ds.includes(U.why)) U.why = ds[0];
      panel = `<div><div class="row" style="justify-content:space-between"><h2>${l}, ${LINES[l].name}</h2>${tag(...st).replace('class="tag', 'style="color:var(--ink)" class="tag')}</div><div><b style="font-size:24px">${w.code}</b><br>${it.name}</div>
      <div class="big">${n0(w.good)} <small>/ ${n0(w.qty)} cái đạt</small></div>${bar(done / w.qty)}
      <dl><dt>Chỉ thị</dt><dd>${w.no}, đơn ${ord(w.order).no}</dd><dt>WorkTag</dt><dd>Thẻ ${no}/${all}, còn ${left} cái</dd><dt>NG</dt><dd>${w.ng} cái</dd><dt>Tốc độ kế hoạch</dt><dd>${it.rate} cái/giờ</dd><dt>Hạn nội bộ</dt><dd>${at(w.due)}</dd></dl></div>
      <div class="r"><h2>Ghi thực tích</h2><label class="f">Số lượng đạt<span class="step"><button type="button" class="ghost" data-st="good,-1" aria-label="Giảm đạt">−</button><input id="tg" inputmode="numeric" value="${U.good}"><button type="button" class="ghost" data-st="good,1" aria-label="Tăng đạt">+</button></span></label>
      <label class="f">Số lượng NG<span class="step"><button type="button" class="ghost" data-st="ng,-1" aria-label="Giảm NG">−</button><input id="tn" inputmode="numeric" value="${U.ng}"><button type="button" class="ghost" data-st="ng,1" aria-label="Tăng NG">+</button></span></label>
      <div class="f"><span class="sub">Lý do NG</span><div class="pick">${ds.map(d => `<button type="button" data-why="${d}" aria-pressed="${U.why === d}">${d}</button>`).join('')}</div></div><button class="go" data-a="report">Hoàn thành thẻ ${no}</button></div>`;
    }
    const log = S.moves.filter(m => m.line === l).slice(-6).reverse();
    return head('Tablet xưởng', 'Màn hình công nhân dùng tại line. Mỗi lần ghi sẽ cộng tồn, trừ linh kiện theo BOM và cập nhật tổng quan.') +
      `<div class="pick">${Object.keys(LINES).map(x => `<button data-line="${x}" aria-pressed="${x === l}">${x}</button>`).join('')}</div><div class="tab">${panel}</div>
      <div class="two"><section><h2>Việc tiếp theo trên ${l}</h2>` + table(['Chỉ thị', 'Mã hàng', '>Còn lại', 'Bắt đầu'], q.map(i => { const x = wi(i); return `<tr><td class="nw">${x.no}</td><td>${item(x.code)}</td><td class="n">${n0(C.rem(x))}</td><td class="nw">${at(Math.max(S.now, Math.min(...S.sched.segs.filter(s => s.wi === i && s.e > S.now).map(s => s.s))))}</td></tr>`; }), 'Không còn việc kế tiếp.') + `</section><section><h2>Lần ghi gần đây</h2>` + table(['Giờ', 'Chỉ thị', '>Đạt', '>NG', 'Lý do'], log.map(m => `<tr><td>${m.t}</td><td>${m.no}</td><td class="n">${m.good}</td><td class="n">${m.ng}</td><td>${m.ng ? m.why : ''}</td></tr>`), 'Chưa có lần ghi tay nào trên line này. Sản lượng đến giờ được ghi tự động.') + '</section></div>';
  };

  V['ton-kho'] = () => {
    const T = { FG: 'Thành phẩm', WIP: 'Bán thành phẩm dập', BUY: 'Vật tư mua' }, val = t => Object.keys(ITEMS).filter(c => !t || ITEMS[c].type === t).reduce((a, c) => a + S.stock[c] * ITEMS[c].cost, 0);
    const list = Object.keys(ITEMS).filter(c => U.stock === 'low' ? S.stock[c] < ITEMS[c].safe : !U.stock || ITEMS[c].type === U.stock);
    return head('Tồn kho', 'Tồn cập nhật ngay khi line ghi sản lượng, nhận hàng mua hoặc xuất hàng.') + kpis([['Tổng giá trị tồn', vnd(val()), 'đ'], ...Object.keys(T).map(t => [T[t], vnd(val(t)), 'đ']), ['Dưới tồn an toàn', low().length, 'mã']]) +
      `<section><div class="pick">${[['', 'Tất cả'], ...Object.entries(T), ['low', 'Dưới an toàn']].map(([k, t]) => `<button data-stock="${k}" aria-pressed="${U.stock === k}">${t}</button>`).join('')}</div>` +
      table(['Mã hàng', 'Loại', '>Tồn thực', '>An toàn', 'So với an toàn', '>Đang sản xuất hoặc mua', '>Nhu cầu đã phát', '>Khả dụng', '>Giá trị (đ)', 'Trạng thái'], list.map(c => {
        const it = ITEMS[c], inn = S.wis.filter(w => w.code === c).reduce((a, w) => a + C.rem(w), 0) + S.pos.filter(p => p.code === c && !p.done).reduce((a, p) => a + p.qty, 0), f = C.free(S, c), need = S.stock[c] + inn - it.safe - f, x = S.stock[c] / it.safe;
        return `<tr><td>${item(c)}</td><td>${T[it.type]}</td><td class="n"><b>${n0(S.stock[c])}</b> ${it.unit}</td><td class="n">${n0(it.safe)}</td><td>${bar(x / 12, x < 1 ? 'low' : '')}<small>${x.toFixed(1).replace('.', ',')} lần</small></td><td class="n">${n0(inn)}</td><td class="n">${n0(need)}</td><td class="n">${n0(f)}</td><td class="n">${n0(S.stock[c] * it.cost)}</td><td>${x < 1 ? tag('Dưới an toàn', 'bad') : f < -it.safe * .1 ? tag('Sắp thiếu', 'warn') : tag('Đủ', 'good')}</td></tr>`;
      }), 'Không có mã nào dưới mức an toàn.') + '</section>';
  };

  V['mua-hang'] = () => {
    const op = S.pos.filter(p => !p.done);
    return head('Mua hàng', 'Đơn mua sinh tự động khi bung BOM thiếu vật tư, làm tròn theo lượng đặt tối thiểu.') +
      kpis([['Đơn mua đang mở', op.length, 'đơn'], ['Giá trị đang mở', vnd(op.reduce((a, p) => a + p.qty * ITEMS[p.code].cost, 0)), 'đ'], ['Về hôm nay', op.filter(p => p.eta === 0).length, 'đơn']]) +
      `<section>` + table(['Đơn mua', 'Vật tư', 'Nhà cung cấp', '>Số lượng', '>Đơn giá (đ)', '>Thành tiền (đ)', 'Ngày về', 'Trạng thái', ''], [...S.pos].sort((a, b) => a.done - b.done || a.eta - b.eta).map(p => { const it = ITEMS[p.code]; return `<tr><td>${p.no}</td><td>${item(p.code)}</td><td>${SUPPLIERS[it.sup]}</td><td class="n">${n0(p.qty)} ${it.unit}</td><td class="n">${n0(it.cost)}</td><td class="n">${n0(p.qty * it.cost)}</td><td class="nw">${day(p.eta)}</td><td>${p.done ? tag('Đã nhận', 'good') : p.eta === 0 ? tag('Về hôm nay', 'warn') : tag('Đang giao', 'info')}</td><td>${p.done ? '' : `<button class="sm ghost" data-recv="${p.id}">Nhận hàng</button>`}</td></tr>`; })) + `<p class="sub">Thép và nhôm cuộn mua theo kg. Khi dập, hệ thống trừ kho theo định mức kg mỗi cái trong BOM.</p></section>`;
  };

  V['xuat-hang'] = () => {
    const rows = S.orders.filter(o => o.due <= 1).sort((a, b) => truck(a) - truck(b)), sum = rows.filter(o => o.shipped).reduce((a, o) => a + o.qty * ITEMS[o.code].price, 0);
    return head('Xuất hàng', `Chuyến hàng ${day(0)} và ${day(1)}. Soạn theo thùng, đủ thùng và đủ tồn mới cho xe chạy.`) + kpis([['Đã giao', rows.filter(o => o.shipped).length, `/ ${rows.length} chuyến`], ['Tiền hàng đã giao', n0(sum), 'đ'], ['Thuế GTGT 10%', n0(sum * .1), 'đ'], ['Tổng xuất hóa đơn', n0(sum * 1.1), 'đ']]) +
      `<section>` + table(['Giờ xe', 'Khách hàng', 'Mã hàng', '>Số lượng', '>Tồn kho', 'Soạn hàng', 'Trạng thái', ''], rows.map(o => {
        const it = ITEMS[o.code], c = CUSTOMERS[it.cust], b = Math.ceil(o.qty / it.snp), k = Math.floor(o.loaded / it.snp), ok = S.stock[o.code] >= o.qty, d = truck(o) - S.now;
        return `<tr><td class="nw"><b style="font-size:19px">${o.truck}</b><small>${day(o.due)}</small></td><td>${c.name}<small>${c.place}, ${o.no}</small></td><td>${item(o.code)}</td><td class="n">${n0(o.qty)}</td><td class="n">${n0(S.stock[o.code])}</td><td>${bar(o.loaded / o.qty, o.loaded >= o.qty ? 'ok' : '')}<small>${k}/${b} thùng</small></td><td>${o.shipped ? tag(`Xe chạy ${o.shipAt}`, 'good') : !ok ? tag('Chờ sản xuất', 'warn') : d < 0 ? tag('Quá giờ xe', 'bad') : o.loaded >= o.qty ? tag('Sẵn sàng', 'good') : o.loaded ? tag('Đang soạn', 'info') : tag('Chưa soạn')}${o.shipped ? `<small>${o.note}</small>` : o.due === 0 && d >= 0 ? `<small>còn ${Math.floor(d / 60)} giờ ${d % 60} phút</small>` : ''}</td><td class="nw">${o.shipped ? '' : o.loaded >= o.qty ? `<button class="sm" data-ship="${o.id}" ${ok ? '' : 'disabled'}>Xác nhận xuất</button>` : `<button class="sm ghost" data-load="${o.id}" ${ok ? '' : 'disabled'}>Quét 1 thùng</button> <button class="sm ghost" data-loadall="${o.id}" ${ok ? '' : 'disabled'}>Soạn đủ</button>`}</td></tr>`;
      })) + '</section>';
  };

  V['chat-luong'] = () => {
    const m = C.made(S), d = Object.entries(S.defects).sort((a, b) => b[1] - a[1]), mx = d.length ? d[0][1] : 1, top = d.slice(0, 3).reduce((a, x) => a + x[1], 0), o = C.oee(S);
    return head(`Ba lỗi đầu chiếm ${pct(top / (m.ng || 1), 0)} số NG hôm nay`, 'NG do line ghi nhận kèm lý do, tính trên tổng số cái đã sản xuất.') +
      kpis([['NG hôm nay', n0(m.ng), 'cái'], ['Tỷ lệ NG', n0(m.ng / (m.good + m.ng) * 1e6), 'PPM'], ['Khả dụng', pct(o.A)], ['Hiệu suất', pct(o.P)], ['Chất lượng', pct(o.Q, 2)]]) +
      `<div class="two"><section><h2>PPM nội bộ, 15 ngày làm việc</h2><svg class="ch" id="ppm" role="img" aria-label="Xu hướng PPM 15 ngày làm việc"></svg></section><section><h2>Lỗi theo lý do (cái)</h2><table><tbody>${d.map(([k, v]) => `<tr><td style="width:36%">${k}</td><td><div style="display:flex;align-items:center;gap:8px"><i style="display:block;height:16px;border-radius:0 4px 4px 0;background:var(--s1);width:${v / mx * 80}%"></i>${v}</div></td></tr>`).join('')}</tbody></table></section></div>
      <section><h2>OEE theo line</h2>` + table(['Line', '>OEE', 'So với mục tiêu 75%', '>Khả dụng', '>Hiệu suất', '>Chất lượng', '>Đạt', '>NG', '>PPM', '>Dừng máy', '>Thay khuôn, gá', 'Lý do dừng'], Object.keys(LINES).map(l => { const x = C.oee(S, l), k = C.made(S, l), r = S.run[l]; return `<tr><td><b>${l}</b><small>${LINES[l].name}</small></td><td class="n"><b>${pct(x.v)}</b></td><td>${tag(x.v >= .75 ? 'Đạt' : `Thấp hơn ${((.75 - x.v) * 100).toFixed(1).replace('.', ',')} điểm`, x.v >= .75 ? 'good' : 'warn')}</td><td class="n">${pct(x.A)}</td><td class="n">${pct(x.P)}</td><td class="n">${pct(x.Q, 2)}</td><td class="n">${n0(k.good)}</td><td class="n">${k.ng}</td><td class="n">${n0(k.ng / (k.good + k.ng || 1) * 1e6)}</td><td class="n">${r.down} phút</td><td class="n">${r.su} phút</td><td>${S.stops.filter(s => s.line === l && s.s < S.now).map(s => s.why).join(', ')}</td></tr>`; })) + `<p class="sub">OEE = Khả dụng × Hiệu suất × Chất lượng. Khả dụng trừ thời gian dừng máy, thay khuôn và chờ linh kiện.</p></section>`;
  };

  const MENU = [['tong-quan', 'Tổng quan', 'M3 13h7V4H3zM14 20h7V4h-7zM3 20h7v-3H3z'], ['don-hang', 'Đơn hàng', 'M6 3h9l4 4v14H6zM9 11h7M9 15h7'], ['chi-thi', 'Kế hoạch, chỉ thị', 'M12 4v5M5 20v-5h14v5M12 9v6M9 2h6v4H9z'], ['lich', 'Lịch sản xuất', 'M4 6h9M8 12h11M5 18h8M3 3v18'], ['tablet', 'Tablet xưởng', 'M5 3h14v18H5zM11 18h2'], ['ton-kho', 'Tồn kho', 'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9'], ['mua-hang', 'Mua hàng', 'M3 4h3l2 11h10l2-8H7M9 20h.01M17 20h.01'], ['xuat-hang', 'Xuất hàng', 'M2 6h12v10H2zM14 10h4l3 3v3h-7M6 19h.01M17 19h.01'], ['chat-luong', 'Chất lượng', 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4']];
  let cur = '';
  function draw() {
    const id = V[location.hash.slice(1)] ? location.hash.slice(1) : 'tong-quan', same = id === cur, f = document.activeElement, fid = f && f.id, pos = f && f.selectionStart, gx = $('#gantt')?.scrollLeft;
    const n = { 'chi-thi': S.orders.filter(o => !o.issued).length, lich: pending().length, 'ton-kho': low().length, 'xuat-hang': S.orders.filter(o => o.due === 0 && !o.shipped).length };
    $('#nav').innerHTML = MENU.map(([k, t, p]) => `<a href="#${k}" ${k === id ? 'aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${p}"/></svg>${t}${n[k] ? `<i>${n[k]}</i>` : ''}</a>`).join('');
    $('#clock').textContent = hm(S.now); $('#today').textContent = `Thứ Ba, 29/12/2026`;
    $('#tick').disabled = S.now >= 1020; $('#tick').textContent = S.now >= 1020 ? 'Đã hết ca chính' : 'Chạy tiếp 30 phút';
    ro.disconnect(); $('#view').innerHTML = V[id](); cur = id; $('#tip').hidden = true;
    document.querySelectorAll('.stack tbody tr').forEach(r => { const h = r.closest('table').rows[0].cells; [...r.cells].forEach((c, i) => { if (r.cells.length > 1) c.dataset.l = h[i].textContent; }); });
    document.querySelectorAll('svg.ch').forEach(e => { charts[e.id](e); ro.observe(e); });
    if (same) { const e = fid && document.getElementById(fid); if (e) { e.focus({ preventScroll: true }); try { e.setSelectionRange(pos, pos); } catch (x) { } } if ($('#gantt')) $('#gantt').scrollLeft = gx || 0; }
    else { scrollTo(0, 0); const a = $('#nav [aria-current]'), nv = $('#nav'); nv.scrollLeft = a.offsetLeft - 20; }
  }
  const commit = msg => { save(); draw(); if (msg) toast(msg); };
  let tt; const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 4500); };
  const dlg = $('#dlg'), show = h => { dlg.innerHTML = `<div>${h}</div>`; if (!dlg.open) dlg.showModal(); };

  function showExplode() {
    // Bung thử trên bản sao để các đơn chọn cùng lúc trừ tồn của nhau
    const T = JSON.parse(JSON.stringify(S)), all = U.sel.map(i => { const o = T.orders.find(x => x.id === i); return [o, C.issue(T, o)]; });
    const nw = all.reduce((a, x) => a + x[1].wis.length, 0), np = all.reduce((a, x) => a + x[1].pos.length, 0);
    show(`<h2>Sẽ tạo ${nw} chỉ thị và ${np} đơn mua</h2>${all.map(([o, x]) => `<section><b>${o.no}, ${o.code} × ${n0(o.qty)}, giao ${day(o.due)}</b>${table(['Mã', 'Nguồn', '>Nhu cầu', '>Khả dụng', '>Thiếu', '>Sẽ tạo'], x.net.map(r => `<tr><td>${item(r.code)}</td><td>${r.kind}</td><td class="n">${n0(r.need)}</td><td class="n">${n0(r.free)}</td><td class="n">${n0(r.short)}</td><td class="n">${r.make ? `<b>${n0(r.make)}</b> ${ITEMS[r.code].unit}` : 'Đủ tồn'}</td></tr>`))}</section>`).join('')}<p class="sub">Số lượng sản xuất làm tròn theo thùng (SNP), số lượng mua làm tròn theo lượng đặt tối thiểu.</p><div class="end"><button class="ghost" data-a="close">Hủy</button><button data-a="issue">Phát chỉ thị</button></div>`);
  }
  function showTag(w) {
    const it = ITEMS[w.code], n = Math.min(Math.ceil(w.qty / it.snp), Math.floor((w.good + w.ng) / it.snp) + 1), code = `${w.no}-${C.pad(n, 3)}|${w.code}|${it.snp}`;
    let qr = ''; try { const q = window.qrcode(0, 'M'); q.addData(code); q.make(); qr = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } catch (e) { qr = `<b>${code}</b>`; }
    const kids = w.deps.map(wi), par = S.wis.filter(x => x.deps.includes(w.id)), o = ord(w.order);
    show(`<h2>WorkTag ${w.no}-${C.pad(n, 3)}</h2><div class="wt">${qr}<table><tbody>${[['Mã hàng', `<b style="font-size:20px">${w.code}</b><br>${it.name}`], ['Số lượng', `${it.snp} cái, thẻ ${n}/${Math.ceil(w.qty / it.snp)}`], ['Line', `${w.line}, ${LINES[w.line].name}`], ['Khách hàng', `${CUSTOMERS[ITEMS[o.code].cust].name}, đơn ${o.no}`], ['Hạn nội bộ', at(w.due)]].map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</tbody></table></div>
      <section><h2>Truy xuất nguồn gốc</h2>${table(['Quan hệ', 'Mã', 'Chỉ thị hoặc nhà cung cấp', '>Định mức'], [...Object.entries(it.bom).map(([c, u]) => { const k = kids.find(x => x.code === c); return `<tr><td>Đầu vào</td><td>${item(c)}</td><td>${k ? `${k.no}, ${k.line}` : ITEMS[c].sup ? SUPPLIERS[ITEMS[c].sup] : 'Lấy từ tồn kho'}</td><td class="n">${nf.format(u)} ${ITEMS[c].unit}</td></tr>`; }), ...par.map(p => `<tr><td>Dùng cho</td><td>${item(p.code)}</td><td>${p.no}, ${p.line}</td><td class="n">${ITEMS[p.code].bom[w.code]} cái</td></tr>`)])}</section><div class="end"><button data-a="close">Đóng</button></div>`);
  }
  function showOrder() {
    const fg = Object.keys(ITEMS).filter(c => ITEMS[c].type === 'FG');
    show(`<h2>Thêm đơn hàng</h2><form id="of" class="row" style="align-items:end"><label class="f">Mã hàng<select id="nc">${fg.map(c => `<option value="${c}">${c}, ${ITEMS[c].name}</option>`).join('')}</select></label><label class="f">Số lượng (cái)<input id="nq" inputmode="numeric" value="480" size="7"></label><label class="f">Ngày giao<select id="nd">${[...Array(12).keys()].filter(d => d && C.isWork(d)).map(d => `<option value="${d}" ${d === 7 ? 'selected' : ''}>${day(d)}</option>`).join('')}</select></label><label class="f">Giờ xe<select id="nt">${['09:00', '10:30', '14:00', '15:30'].map(t => `<option>${t}</option>`).join('')}</select></label><label class="f">Loại<select id="nk"><option value="F">Xác nhận</option><option value="D">Dự kiến</option></select></label></form><p class="sub" id="oe">Số lượng sẽ làm tròn lên bội số thùng của mã hàng.</p><div class="end"><button class="ghost" data-a="close">Hủy</button><button data-a="saveorder">Lưu đơn</button></div>`);
  }

  const ACT = {
    close: () => dlg.close(), neworder: showOrder, explode: showExplode,
    saveorder() {
      const c = $('#nc').value, q = parseInt($('#nq').value.replace(/\D/g, ''), 10);
      if (!q || q > 20000) { $('#oe').textContent = 'Nhập số lượng từ 1 đến 20.000 cái.'; $('#nq').focus(); return; }
      const id = Math.max(...S.orders.map(o => o.id)) + 1, snp = ITEMS[c].snp, o = { id, no: 'DH2612-' + C.pad(140 + id, 3), code: c, qty: Math.ceil(q / snp) * snp, due: +$('#nd').value, kind: $('#nk').value, truck: $('#nt').value, issued: false, loaded: 0, shipped: false };
      S.orders.push(o); dlg.close(); U.order = U.cust = ''; commit(`Đã thêm ${o.no}: ${n0(o.qty)} cái ${c}. Vào Kế hoạch, chỉ thị để phát chỉ thị.`);
    },
    issue() {
      const a = S.wis.length, b = S.pos.length, k = U.sel.length; U.sel.forEach(i => C.issue(S, ord(i))); U.sel = []; dlg.close();
      commit(`Đã phát ${S.wis.length - a} chỉ thị và ${S.pos.length - b} đơn mua cho ${k} đơn hàng.`);
    },
    replan() {
      S.sched = C.schedule(S, S.now); U.hi = 0; const s = S.sched, n = s.ot.filter(k => C.otHours(s, k) > 0).length;
      commit(`Đã duyệt lịch phiên bản ${s.ver}: ${n} ca tăng ca, ${s.late.length} chỉ thị trễ hạn nội bộ (${s.before} nếu không tăng ca thêm).`);
    },
    report() {
      const w = C.current(S, U.line), it = ITEMS[w.code], g = Math.max(0, parseInt($('#tg').value, 10) || 0), n = Math.max(0, parseInt($('#tn').value, 10) || 0), r = C.rem(w);
      if (!g && !n) return toast('Nhập số lượng đạt hoặc NG.');
      if (g + n > r) return toast(`Chỉ thị chỉ còn ${r} cái.`);
      const c = Object.entries(it.bom).find(([c, u]) => S.stock[c] < u * (g + n) - .001);
      if (c) return toast(`Không đủ linh kiện ${c[0]}: cần ${n0(c[1] * (g + n))}, còn ${n0(S.stock[c[0]])} ${ITEMS[c[0]].unit}.`);
      C.book(S, w, g, n, U.why, Math.min(16, Math.floor(S.now / 60)));
      S.moves.push({ t: hm(S.now), line: U.line, no: w.no, good: g, ng: n, why: U.why }); U.good = null; U.ng = 0;
      commit(`${w.no}: đã ghi ${g} đạt, ${n} NG.${C.rem(w) ? '' : ' Chỉ thị hoàn thành.'}`);
    }
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-a],[data-line],[data-stock],[data-why],[data-st],[data-tagwi],[data-seg],[data-recv],[data-load],[data-loadall],[data-ship]'); if (!t || t.disabled) return;
    const d = t.dataset;
    if (d.a) return ACT[d.a]();
    if (d.line) { U.line = d.line; U.good = null; U.ng = 0; U.why = ''; if (t.tagName !== 'A') draw(); return; }
    if (d.stock !== undefined) { U.stock = d.stock; return draw(); }
    if (d.why) { U.why = d.why; return draw(); }
    if (d.st) { const [k, v] = d.st.split(','); U[k] = Math.max(0, (U[k] || 0) + +v); return draw(); }
    if (d.tagwi) return showTag(wi(+d.tagwi));
    if (d.seg) { U.hi = U.hi === +d.seg ? 0 : +d.seg; return draw(); }
    if (d.recv) { const p = S.pos.find(x => x.id === +d.recv); p.done = true; p.eta = 0; S.stock[p.code] += p.qty; return commit(`${p.no}: đã nhập kho ${n0(p.qty)} ${ITEMS[p.code].unit} ${p.code}.`); }
    const o = ord(+(d.load || d.loadall || d.ship)), it = ITEMS[o.code];
    if (d.load) { o.loaded = Math.min(o.qty, o.loaded + it.snp); return commit(); }
    if (d.loadall) { o.loaded = o.qty; return commit(); }
    if (C.ship(S, o, hm(S.now))) commit(`${o.note}: ${n0(o.qty)} ${o.code} đã xuất. Tiền hàng gồm thuế GTGT ${n0(o.qty * it.price * 1.1)} đ.`);
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'oq') { U.order = e.target.value; draw(); }
    if (e.target.id === 'tg') U.good = Math.max(0, parseInt(e.target.value, 10) || 0);
    if (e.target.id === 'tn') U.ng = Math.max(0, parseInt(e.target.value, 10) || 0);
  });
  document.addEventListener('change', e => {
    if (e.target.id === 'oc') { U.cust = e.target.value; draw(); }
    if (e.target.id === 'hourLine') { U.hour = e.target.value; draw(); }
    if (e.target.dataset.sel) { const i = +e.target.dataset.sel; U.sel = e.target.checked ? [...U.sel, i] : U.sel.filter(x => x !== i); draw(); }
  });
  document.addEventListener('submit', e => { e.preventDefault(); if (e.target.id === 'of') ACT.saveorder(); });
  $('#tick').onclick = () => { C.advance(S, Math.min(1020, S.now + 30)); U.good = null; commit(); };
  $('#reset').onclick = () => { S = C.create(); U.sel = []; U.hi = 0; U.good = null; commit('Đã khôi phục dữ liệu mẫu.'); };
  const tip = $('#tip'), showTip = (t, x, y) => { tip.textContent = t.dataset.tip; tip.hidden = false; const r = tip.getBoundingClientRect(); tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 8, x + 14)) + 'px'; tip.style.top = (y + r.height + 24 > innerHeight ? y - r.height - 12 : y + 16) + 'px'; };
  document.addEventListener('pointermove', e => { const t = e.target.closest?.('[data-tip]'); if (t) showTip(t, e.clientX, e.clientY); else tip.hidden = true; });
  document.addEventListener('focusin', e => { const t = e.target.closest?.('[data-tip]'); if (t && t.matches(':focus-visible')) { const r = t.getBoundingClientRect(); showTip(t, r.left + r.width / 2, r.top + 20); } });
  addEventListener('hashchange', draw);
  draw();
}
