(function () {
  const D = window.__DATA;
  const f0 = d3.format(',.0f'), f1 = d3.format(',.1f');
  const AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  const mshort = (m) => AR[+m.slice(5) - 1].slice(0, 3) + ' ' + m.slice(2, 4);
  const EXCL = ['حساب نقدي', 'حساب داخلي', 'حساب تول'];
  const GL = {'عالي': 'خطر', 'متوسط': 'محتاج متابعة', 'منخفض': 'كويس'};
  const GP = {'عالي': 'no', 'متوسط': 'wait', 'منخفض': 'ok'};
  const GC = {'عالي': '#b3262e', 'متوسط': '#e0a030', 'منخفض': '#2f9e55'};
  const S = {seg: 'all', grade: '', sel: null, tab: 'home'};
  const $ = (id) => document.getElementById(id);
  const inSeg = (r) => S.seg === 'all' || r.seg === S.seg;
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const pill = (g, status) => el('span', 'pill ' + (GP[g] || ''), GL[g] || status || '—');
  const Y = (y) => D.ty.find((r) => r.seg === S.seg && r.year === y);

  /* ---- tooltip ---- */
  function tipFor(box) {
    let t = box.querySelector(':scope > .tip');
    if (!t) { t = el('div', 'tip'); t.hidden = true; box.appendChild(t); }
    return t;
  }
  function showTip(box, t, ev, lines) {
    t.replaceChildren(...lines.map((l, i) => { const d = el('div', null, l); if (i === 0) d.style.fontWeight = '700'; return d; }));
    t.hidden = false;
    const r = box.getBoundingClientRect();
    let x = ev.clientX - r.left + 12, y = ev.clientY - r.top + 12;
    if (x + t.offsetWidth > r.width) x = Math.max(0, ev.clientX - r.left - t.offsetWidth - 12);
    if (y + t.offsetHeight > r.height) y = Math.max(0, ev.clientY - r.top - t.offsetHeight - 12);
    t.style.left = x + 'px'; t.style.top = y + 'px';
  }

  /* ---- charts ---- */
  function axes(svg, x, y, W, H, m, rows, fmt) {
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisRight(y).ticks(4).tickSize(W - m.l - m.r).tickFormat(''))
      .call((g) => { g.select('.domain').remove(); g.selectAll('line').attr('stroke', '#d6dde8'); });
    svg.append('g').attr('transform', `translate(${W - m.r + 6},0)`).call(d3.axisRight(y).ticks(4).tickFormat(fmt || f0))
      .call((g) => { g.select('.domain').remove(); g.selectAll('line').remove(); g.selectAll('text').attr('text-anchor', 'end').attr('dx', '2.4em').style('font-size', '11px').style('fill', '#48566f'); });
    const step = Math.ceil(rows.length / Math.max(3, Math.floor(W / 60)));
    const g = svg.append('g').attr('transform', `translate(0,${H - m.b})`);
    rows.forEach((r, i) => { if (i % step) return; const cx = x.bandwidth ? x(r.m) + x.bandwidth() / 2 : x(r.m); g.append('text').attr('x', cx).attr('y', 16).attr('text-anchor', 'middle').style('font-size', '11px').style('fill', '#48566f').text(mshort(r.m)); });
    g.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('stroke', '#a7b1c2');
  }
  function bars(box, rows, key, colorFn, tipFn) {
    box.replaceChildren();
    const W = box.clientWidth || 500, H = 240, m = {t: 12, r: 52, b: 26, l: 6};
    const x = d3.scaleBand().domain(rows.map((r) => r.m)).range([W - m.r, m.l]).padding(0.2);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => r[key]) || 1]).range([H - m.b, m.t]).nice();
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img');
    axes(svg, x, y, W, H, m, rows);
    svg.selectAll('.b').data(rows).join('rect').attr('x', (r) => x(r.m)).attr('width', x.bandwidth()).attr('y', (r) => y(r[key])).attr('height', (r) => y(0) - y(r[key])).attr('rx', 3).attr('fill', colorFn);
    const t = tipFor(box);
    svg.selectAll('.h').data(rows).join('rect').attr('x', (r) => x(r.m)).attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev, r) => showTip(box, t, ev, tipFn(r))).on('mouseleave', () => { t.hidden = true; });
  }
  function pairBars(box, rows, a, b, labels) {
    box.replaceChildren();
    const W = box.clientWidth || 500, H = 240, m = {t: 12, r: 52, b: 26, l: 6};
    const x = d3.scaleBand().domain(rows.map((r) => r.m)).range([W - m.r, m.l]).padding(0.18);
    const x1 = d3.scaleBand().domain(['a', 'b']).range([x.bandwidth(), 0]).padding(0.08);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r[a], r[b])) || 1]).range([H - m.b, m.t]).nice();
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img');
    axes(svg, x, y, W, H, m, rows);
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r) => `translate(${x(r.m)},0)`);
    g.append('rect').attr('x', x1('a')).attr('width', x1.bandwidth()).attr('y', (r) => y(Math.max(0, r[a]))).attr('height', (r) => y(0) - y(Math.max(0, r[a]))).attr('fill', '#a7b1c2');
    g.append('rect').attr('x', x1('b')).attr('width', x1.bandwidth()).attr('y', (r) => y(Math.max(0, r[b]))).attr('height', (r) => y(0) - y(Math.max(0, r[b]))).attr('fill', '#1e8a3c');
    const t = tipFor(box);
    g.append('rect').attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent')
      .on('mousemove', (ev, r) => showTip(box, t, ev, [mshort(r.m), `${labels[0]} ${f0(r[a])} جم`, `${labels[1]} ${f0(r[b])} جم`])).on('mouseleave', () => { t.hidden = true; });
  }
  function lines(box, series, key, fmt, zero) {
    box.replaceChildren();
    const rows = series[0].rows; if (!rows.length) return;
    const W = box.clientWidth || 500, H = 240, m = {t: 12, r: 52, b: 26, l: 6};
    const x = d3.scalePoint().domain(rows.map((r) => r.m)).range([W - m.r - 16, m.l + 12]);
    const all = series.flatMap((s) => s.rows.map((r) => r[key]));
    const y = d3.scaleLinear().domain([Math.min(0, d3.min(all)), Math.max(1, d3.max(all))]).range([H - m.b, m.t]).nice();
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).attr('role', 'img');
    axes(svg, x, y, W, H, m, rows, fmt);
    if (zero) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#5d697e').attr('stroke-dasharray', '4 4');
    const t = tipFor(box);
    series.forEach((s) => {
      svg.append('path').datum(s.rows).attr('d', d3.line().x((r) => x(r.m)).y((r) => y(r[key]))).attr('fill', 'none').attr('stroke', s.color).attr('stroke-width', 2.5);
      svg.append('g').selectAll('circle').data(s.rows).join('circle').attr('cx', (r) => x(r.m)).attr('cy', (r) => y(r[key])).attr('r', 3.5).attr('fill', s.color)
        .on('mousemove', (ev, r) => showTip(box, t, ev, [mshort(r.m), `${s.name}: ${(fmt || f0)(r[key])}`])).on('mouseleave', () => { t.hidden = true; });
    });
  }
  function hbars(box, items, fmt, color, onClick) {
    box.replaceChildren();
    if (!items.length) { box.append(el('p', 'note', 'مفيش عملاء هنا.')); return; }
    const mx = d3.max(items, (i) => i.v) || 1;
    items.forEach((i) => {
      const row = el('div', 'hrow'); row.append(el('div', 'nm', i.label));
      const tr = el('div', 'htrack'); const b = el('i'); b.style.width = Math.max(1, i.v / mx * 100) + '%'; b.style.background = i.color || color; tr.append(b);
      row.append(tr, el('div', 'hval', fmt(i.v)));
      if (onClick) { row.style.cursor = 'pointer'; row.addEventListener('click', () => onClick(i)); }
      box.append(row);
    });
  }
  function donut(box, parts) {
    box.replaceChildren();
    const W = box.clientWidth || 300, H = 200, R = 80;
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H);
    const g = svg.append('g').attr('transform', `translate(${W / 2},${H / 2})`);
    const arcs = d3.pie().sort(null).value((p) => p.v)(parts);
    g.selectAll('path').data(arcs).join('path').attr('d', d3.arc().innerRadius(52).outerRadius(R)).attr('fill', (a) => a.data.c);
    const tot = d3.sum(parts, (p) => p.v);
    g.append('text').attr('text-anchor', 'middle').attr('y', 2).style('font-size', '26px').style('font-weight', '800').style('fill', '#0e192b').text(tot);
    g.append('text').attr('text-anchor', 'middle').attr('y', 22).style('font-size', '12px').style('fill', '#52617b').text('عميل');
    const lg = el('div', 'legend'); lg.style.justifyContent = 'center';
    parts.forEach((p) => { const s = el('span', null, `${p.l} ${p.v}`); s.style.setProperty('--sw', p.c); lg.append(s); });
    box.append(lg);
  }


  /* ---- visual helpers ---- */
  function gauge(box, value, max, zones, big, label, sub) {
    box.replaceChildren();
    const W = Math.min(box.clientWidth || 300, 320), H = W * 0.62, R = W * 0.42, cx = W / 2, cy = H * 0.86;
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H).style('direction', 'ltr');
    const ang = d3.scaleLinear().domain([0, max]).range([-Math.PI / 2, Math.PI / 2]).clamp(true);
    const arc = d3.arc().innerRadius(R * 0.72).outerRadius(R);
    zones.forEach(([a0, a1, c]) => svg.append('path').attr('transform', `translate(${cx},${cy})`).attr('d', arc({startAngle: ang(a0), endAngle: ang(a1)})).attr('fill', c).attr('opacity', 0.9));
    const a = ang(value), len = R * 0.92;
    svg.append('line').attr('x1', cx).attr('y1', cy).attr('x2', cx + len * Math.sin(a)).attr('y2', cy - len * Math.cos(a)).attr('stroke', '#15181e').attr('stroke-width', 4).attr('stroke-linecap', 'round');
    svg.append('circle').attr('cx', cx).attr('cy', cy).attr('r', 8).attr('fill', '#15181e');
    const t = el('div'); t.style.cssText = 'text-align:center;margin-top:-6px';
    const bb = el('div', null, big); bb.style.cssText = 'font-size:34px;font-weight:800;line-height:1.1;color:' + (zones.find(([z0, z1]) => value >= z0 && value <= z1) || zones[zones.length - 1])[2];
    t.append(bb, el('div', null, label)); if (sub) { const s = el('div', null, sub); s.style.cssText = 'font-size:12.5px;color:#5d6470'; t.append(s); }
    t.lastChild.style && (t.children[1].style.cssText = 'font-weight:700;font-size:15px');
    box.append(t);
  }
  const dpill = (a, b, goodUp, pts) => { const d = b - a; const good = goodUp == null ? null : (d > 0) === goodUp; const s = el('span', 'dp', (d > 0 ? '▲ ' : d < 0 ? '▼ ' : '') + (pts ? f1(Math.abs(d)) + ' نقطة' : (a ? Math.abs(Math.round(d / Math.abs(a) * 100)) + '%' : '—')));
    s.style.background = d === 0 || good == null ? '#5d6470' : good ? '#2f9e55' : '#b3262e'; return s; };
  function tile(label, v26, unit, v25txt, pill, color) {
    const t = el('div', 'tile'); t.style.setProperty('--tc', color || '#2b303a');
    t.append(el('div', 'tl', label)); const v = el('div', 'tv', v26); if (unit) { v.append(' '); v.append(el('small', null, unit)); } t.append(v);
    const f = el('div', 'tf'); f.append(el('span', null, v25txt)); if (pill) f.append(pill); t.append(f); return t;
  }
  function riskMap(box, rows) {
    box.replaceChildren();
    const W = box.clientWidth || 900, H = 420, m = {t: 16, r: 60, b: 34, l: 16};
    const xmax = Math.min(120, d3.max(rows, (r) => r.fifo_days) || 60);
    const x = d3.scaleLinear().domain([0, xmax]).range([m.l, W - m.r]).clamp(true);
    const y = d3.scaleSqrt().domain([0, d3.max(rows, (r) => Math.max(0, r.bal_g)) || 1]).range([H - m.b, m.t]).nice();
    const rr = d3.scaleSqrt().domain([0, d3.max(rows, (r) => r.mon_sales_g) || 1]).range([4, 26]);
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H);
    svg.append('rect').attr('x', x(30)).attr('y', m.t).attr('width', W - m.r - x(30)).attr('height', H - m.t - m.b).attr('fill', '#b3262e').attr('opacity', 0.05);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(6).tickFormat((d) => d + ' يوم')).call((g) => { g.selectAll('text').style('font-size', '11px').style('fill', '#5d6470'); g.select('.domain').attr('stroke', '#aeb3bc'); });
    svg.append('g').attr('transform', `translate(${W - m.r + 4},0)`).call(d3.axisRight(y).ticks(5).tickFormat((d) => f0(d))).call((g) => { g.select('.domain').remove(); g.selectAll('text').style('font-size', '11px').style('fill', '#5d6470'); });
    svg.append('line').attr('x1', x(30)).attr('x2', x(30)).attr('y1', m.t).attr('y2', H - m.b).attr('stroke', '#b3262e').attr('stroke-dasharray', '5 4').attr('stroke-width', 1.5);
    svg.append('text').attr('x', x(30) + 6).attr('y', m.t + 14).style('font-size', '12px').style('fill', '#b3262e').style('font-weight', '700').text('حد الـ 30 يوم');
    const t = tipFor(box);
    svg.append('g').selectAll('circle').data(rows.slice().sort((p, q) => q.mon_sales_g - p.mon_sales_g)).join('circle')
      .attr('cx', (r) => x(r.fifo_days)).attr('cy', (r) => y(Math.max(0, r.bal_g))).attr('r', (r) => rr(r.mon_sales_g))
      .attr('fill', (r) => GC[r.grade]).attr('fill-opacity', 0.55).attr('stroke', (r) => GC[r.grade]).attr('stroke-width', 1.5).style('cursor', 'pointer')
      .on('mousemove', (ev, r) => showTip(box, t, ev, [`${r.name} (${r.seg})`, `الحالة: ${GL[r.grade]}`, `عليه ${f0(r.bal_g)} جم · بيدفع بعد ${f0(r.fifo_days)} يوم`, `بيسحب ${f0(r.mon_sales_g)} جم في الشهر`]))
      .on('mouseleave', () => { t.hidden = true; }).on('click', (ev, r) => openCust(r.id));
    const top = rows.filter((r) => r.grade === 'عالي').sort((p, q) => q.bal_g - p.bal_g).slice(0, 6);
    svg.append('g').selectAll('text').data(top).join('text').attr('x', (r) => x(r.fifo_days)).attr('y', (r) => y(Math.max(0, r.bal_g)) - rr(r.mon_sales_g) - 4).attr('text-anchor', 'middle')
      .style('font-size', '11.5px').style('font-weight', '700').style('fill', '#15181e').style('paint-order', 'stroke').style('stroke', '#fff').style('stroke-width', '3px').text((r) => r.name.split(' (')[0]);
  }
  /* ---- data helpers ---- */
  const custs = () => D.cust.filter(inSeg);
  const scored = () => custs().filter((r) => r.score != null);
  const real = () => custs().filter((r) => !EXCL.includes(r.status));
  const months = () => D.tm.filter((r) => r.seg === S.seg).map((r) => ({m: r.month, ...r}));
  function arrow(a, b, goodUp, pts) {
    const s = el('span', 'ar');
    if (a == null || b == null || a === b) { s.textContent = '—'; return s; }
    const d = b - a, up = d > 0;
    s.classList.add(up ? 'up' : 'dn'); if (goodUp) s.classList.add('goodup');
    s.textContent = (up ? '▲ ' : '▼ ') + (pts ? f1(Math.abs(d)) + ' نقطة' : (a ? Math.abs(Math.round(d / Math.abs(a) * 100)) + '%' : ''));
    return s;
  }

  /* ---- pages ---- */
  function home() {
    const a = Y('2025'), b = Y('2026');
    $('k-recv').textContent = f0(b.recv_end_g); $('k-recv25').textContent = f0(a.recv_end_g);
    $('k-over').textContent = f0(b.over60_end_g); $('k-over25').textContent = f0(a.over60_end_g);
    $('k-pct').textContent = f1(b.over_pct_end) + '%'; $('k-pct25').textContent = f1(a.over_pct_end) + '%';
    $('k-days').textContent = f0(b.avg_days); $('k-days25').textContent = f0(a.avg_days);
    const sc = scored(); const n = (g) => sc.filter((r) => r.grade === g).length;
    const pct = b.over_pct_end, rising = b.over60_end_g > a.over60_end_g;
    const v = pct >= 30 ? ['خطر', '#b3262e'] : (pct >= 10 || rising) ? ['محتاج متابعة', '#d9991a'] : ['كويس', '#1e8a3c'];
    gauge($('g-branch'), pct, 50, [[0, 10, '#2f9e55'], [10, 30, '#e0a030'], [30, 50, '#b3262e']], f1(pct) + '%', 'من المديونية عدّت الـ 30 يوم', `التقييم: ${v[0]} · آخر 2025: ${f1(a.over_pct_end)}%`);
    const chip = (val, lab, col) => { const c = el('div', 'chip'); const bb = el('b', null, val); bb.style.color = col; c.append(bb, el('span', null, lab)); return c; };
    $('chips').replaceChildren(chip(f1(b.ontime_pct) + '%', 'بيتدفع في الميعاد', b.ontime_pct < 50 ? '#b3262e' : '#2f9e55'), chip(f0(b.avg_days) + ' يوم', 'بدل 30 يوم', b.avg_days > 30 ? '#b3262e' : '#2f9e55'), chip((b.over60_end_g > a.over60_end_g ? '+' : '') + Math.round((b.over60_end_g - a.over60_end_g) / a.over60_end_g * 100) + '%', 'المتأخر من آخر 2025', b.over60_end_g > a.over60_end_g ? '#b3262e' : '#2f9e55'));
    const ins = [
      `الدهب المتأخر أكتر من 30 يوم ${rising ? 'زاد' : 'قل'} من ${f0(a.over60_end_g)} لـ ${f0(b.over60_end_g)} جم.`,
      `نسبة المتأخر من المديونية ${f1(a.over_pct_end)}% ← ${f1(b.over_pct_end)}%.`,
      `بس ${f1(b.ontime_pct)}% من الدهب بيتدفع خلال الـ 30 يوم (2025: ${f1(a.ontime_pct)}%).`,
      `العملاء اللي عليهم متأخرات: ${b.n_over_end} بدل ${a.n_over_end}.`,
      `العملاء دفعوا ${f1(b.collect_pct)}% من اللي خدوه في 2026.`,
      `${n('عالي')} خطر · ${n('متوسط')} محتاج متابعة · ${n('منخفض')} كويس.`,
      (() => { const r5 = D.ry.find((x) => x.seg === S.seg && x.year === '2025'), r6 = D.ry.find((x) => x.seg === S.seg && x.year === '2026'); return `نسبة المرتجعات ${f1(r5.ret_pct)}% ← ${f1(r6.ret_pct)}% (${f0(r6.ret_g)} جم في 2026).`; })()
    ];
    if (S.seg === 'all') { const a18 = D.ty.find((r) => r.seg === '18' && r.year === '2025'), b18 = D.ty.find((r) => r.seg === '18' && r.year === '2026'), a21 = D.ty.find((r) => r.seg === '21' && r.year === '2025'), b21 = D.ty.find((r) => r.seg === '21' && r.year === '2026');
      ins.push(`عيار 18: ${f0(a18.over60_end_g)} ← ${f0(b18.over60_end_g)} جم متأخر · عيار 21: ${f0(a21.over60_end_g)} ← ${f0(b21.over60_end_g)} جم.`); }
    $('insights').replaceChildren(...ins.map((t) => el('li', null, t)));
    const ms = months();
    bars($('ch-over'), ms, 'over60_g', (r) => r.m >= '2026' ? '#b3262e' : '#aeb3bc', (r) => [mshort(r.m), `متأخر ${f0(r.over60_g)} جم`, `من ${f0(r.recv_g)} جم (${f1(r.over_pct)}%)`, `${r.n_over} عميل`]);
    donut($('ch-grades'), [{l: 'كويس', v: n('منخفض'), c: GC['منخفض']}, {l: 'محتاج متابعة', v: n('متوسط'), c: GC['متوسط']}, {l: 'خطر', v: n('عالي'), c: GC['عالي']}]);
    const rl = real(); const ages = [['أقل من شهر', 'age_0_30', '#1e8a3c'], ['شهر لشهرين', 'age_31_60', '#e0a030'], ['شهرين لـ3', 'age_61_90', '#d0602a'], ['أكتر من 3 شهور', 'age_90p', '#c0392b']];
    hbars($('aging'), ages.map(([l, k, c]) => ({label: l, v: d3.sum(rl, (r) => r[k] || 0), color: c})), (v) => f0(v) + ' جم');
    const risk = sc.filter((r) => r.grade === 'عالي' || (r.grade === 'متوسط' && r.bal_g > 300)).sort((p, q) => q.score - p.score).slice(0, 8);
    $('t-risk').replaceChildren(...risk.map((r) => { const tr = el('tr', 'click'); const td = (t, c) => { const x = el('td', c, t); tr.append(x); return x; };
      td(r.name + ' (' + r.seg + ')', 'name'); const g = el('td'); g.append(pill(r.grade)); tr.append(g); td(f0(r.bal_g), 'num'); const o = td(r.over60_g > 0.5 ? f0(r.over60_g) : '—', 'num'); if (r.over60_g > 0.5) o.style.color = '#c0392b'; td(f0(r.fifo_days), 'num');
      tr.addEventListener('click', () => openCust(r.id)); return tr; }));
    const hi = sc.filter((r) => r.grade === 'عالي');
    const big = real().slice().sort((p, q) => q.bal_g - p.bal_g)[0];
    const md = sc.filter((r) => r.grade === 'متوسط'); const o90 = real().filter((r) => r.age_90p > 5);
    const act = [
      [hi.length, 'عميل', `عملاء «خطر» يتعاملوا كاش لحد ما يقفلوا اللي عدّى الـ 30 يوم (عليهم ${f0(d3.sum(hi, (r) => r.over60_g))} جم متأخر).`, '#b3262e'],
      big ? [f0(big.bal_g), 'جم', `أكبر رصيد عند ${big.name}: جدول سداد أسبوعي.`, '#d0602a'] : null,
      [o90.length, 'عميل', `عليهم دهب عدّى 3 شهور (${f0(d3.sum(o90, (r) => r.age_90p))} جم): تحصيل قانوني أو تسوية.`, '#b3262e'],
      [md.length, 'عميل', 'محتاجين متابعة: تحصيل أسبوعي والالتزام بالحد المقترح.', '#e0a030'],
      ['30', 'يوم', 'أي فاتورة تعدّي 30 يوم توقف السحب الجديد لحد ما تتدفع.', '#2b303a']
    ].filter(Boolean);
    $('actions').replaceChildren(...act.map(([n, u, t, c]) => { const d = el('div', 'act'); d.style.setProperty('--ac', c); const nn = el('div', 'n', String(n)); nn.append(el('small', null, u)); d.append(nn, el('div', 't', t)); return d; }));
  }
  function yoy() {
    const a = Y('2025'), b = Y('2026');
    const L = [['الدهب اللي على العملاء (آخر السنة)', 'recv_end_g', ' جم', null], ['متأخر أكتر من 30 يوم (آخر السنة)', 'over60_end_g', ' جم', false], ['نسبة المتأخر من المديونية', 'over_pct_end', '%', false, true],
      ['عملاء عليهم متأخرات', 'n_over_end', ' عميل', false], ['اتدفع خلال الـ 30 يوم', 'ontime_pct', '%', true, true], ['العملاء خدوا في السنة', 'sales_g', ' جم', true], ['العملاء دفعوا في السنة', 'pay_g', ' جم', true], ['دفعوا كام من اللي خدوه', 'collect_pct', '%', true, true], ['بيدفعوا الفاتورة بعد', 'avg_days', ' يوم', false]];
    $('t-cmp').replaceChildren(...L.map(([l, k, u, goodUp, pts]) => { const tr = el('tr'); tr.append(el('td', null, l));
      const fm = (v) => v == null ? '—' : ((k.includes('pct') || k === 'avg_days') ? f1(v) : f0(v)) + u;
      tr.append(el('td', 'num', fm(a[k])), el('td', 'num', fm(b[k]))); const c = el('td', 'num'); const ar = arrow(a[k], b[k], goodUp === true, pts); if (goodUp === null) ar.style.color = '#0e192b'; c.append(ar); tr.append(c); return tr; }));
    const s18 = D.tm.filter((r) => r.seg === '18').map((r) => ({m: r.month, ...r})), s21 = D.tm.filter((r) => r.seg === '21').map((r) => ({m: r.month, ...r}));
    const ser = []; if (S.seg !== '21') ser.push({name: 'عيار 18', color: '#e0a030', rows: s18}); if (S.seg !== '18') ser.push({name: 'عيار 21', color: '#2b303a', rows: s21});
    lines($('ch-pct'), ser, 'over_pct', (v) => f1(v) + '%');
    const tc = D.tc.filter(inSeg);
    hbars($('worse'), tc.filter((r) => r.d > 5).sort((p, q) => q.d - p.d).slice(0, 10).map((r) => ({label: r.name + ' (' + r.seg + ')', v: r.d, id: r.id})), (v) => '+' + f0(v) + ' جم', '#b3262e', (i) => openCust(i.id));
    hbars($('better'), tc.filter((r) => r.d < -5).sort((p, q) => p.d - q.d).slice(0, 10).map((r) => ({label: r.name + ' (' + r.seg + ')', v: -r.d, id: r.id})), (v) => '−' + f0(v) + ' جم', '#1e8a3c', (i) => openCust(i.id));
    const ids = new Set(real().map((r) => r.id));
    const by = d3.rollup(D.mon.filter((r) => ids.has(r.id)), (v) => ({s: d3.sum(v, (r) => r.s), p: d3.sum(v, (r) => r.p)}), (r) => r.m);
    pairBars($('ch-flow'), Array.from(by, ([m, v]) => ({m, ...v})).sort((p, q) => p.m < q.m ? -1 : 1), 's', 'p', ['خدوا', 'دفعوا']);
    yoyDeep();
  }

  /* ---- deeper 2025 vs 2026 ---- */
  const MN = ['ينا','فبر','مار','أبر','ماي','يون','يول','أغس','سبت','أكت','نوف','ديس'];
  function groupBars(box, rows, a, b, ca, cb, fmt, tipf) {
    box.replaceChildren();
    const W = box.clientWidth || 500, H = 240, m = {t: 12, r: 52, b: 26, l: 6};
    const x = d3.scaleBand().domain(rows.map((r) => r.k)).range([W - m.r, m.l]).padding(0.18);
    const x1 = d3.scaleBand().domain(['a', 'b']).range([x.bandwidth(), 0]).padding(0.08);
    const y = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r[a], r[b])) || 1]).range([H - m.b, m.t]).nice();
    const svg = d3.select(box).append('svg').attr('width', W).attr('height', H);
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisRight(y).ticks(4).tickSize(W - m.l - m.r).tickFormat('')).call((g) => { g.select('.domain').remove(); g.selectAll('line').attr('stroke', '#e1e3e7'); });
    svg.append('g').attr('transform', `translate(${W - m.r + 6},0)`).call(d3.axisRight(y).ticks(4).tickFormat(fmt)).call((g) => { g.select('.domain').remove(); g.selectAll('line').remove(); g.selectAll('text').attr('text-anchor', 'end').attr('dx', '2.4em').style('font-size', '11px').style('fill', '#5d6470'); });
    const g = svg.append('g').selectAll('g').data(rows).join('g').attr('transform', (r) => `translate(${x(r.k)},0)`);
    g.append('rect').attr('x', x1('a')).attr('width', x1.bandwidth()).attr('y', (r) => y(r[a])).attr('height', (r) => y(0) - y(r[a])).attr('fill', ca);
    g.append('rect').attr('x', x1('b')).attr('width', x1.bandwidth()).attr('y', (r) => y(r[b])).attr('height', (r) => y(0) - y(r[b])).attr('fill', cb);
    g.append('text').attr('x', x.bandwidth() / 2).attr('y', H - m.b + 16).attr('text-anchor', 'middle').style('font-size', '11px').style('fill', '#5d6470').text((r) => r.k);
    const t = tipFor(box);
    g.append('rect').attr('width', x.bandwidth()).attr('y', m.t).attr('height', H - m.t - m.b).attr('fill', 'transparent').on('mousemove', (ev, r) => showTip(box, t, ev, tipf(r))).on('mouseleave', () => { t.hidden = true; });
  }
  function yoyDeep() {
    const Y5 = Y('2025'), Y6 = Y('2026'), yd = D.yd[S.seg];
    const pct = (a, b) => a ? Math.round((b - a) / a * 100) : 0;
    const sg = (v) => (v > 0 ? '+' : '') + v + '%';
    const dy = yd.dyn, dd = yd.dist;
    const sh = (arr) => { const t = d3.sum(arr) || 1; return arr.map((v) => v / t * 100); };
    const d5 = sh(dd['2025']), d6 = sh(dd['2026']);
    const q = yd.q;
    const bestQ = q.reduce((p, c) => (pct(c.s25, c.s26) > pct(p.s25, p.s26) ? c : p)), worstQ = q.reduce((p, c) => (pct(c.s25, c.s26) < pct(p.s25, p.s26) ? c : p));
    const T = [
      `المسحوب ${pct(Y5.sales_g, Y6.sales_g) >= 0 ? 'زاد' : 'قل'} ${Math.abs(pct(Y5.sales_g, Y6.sales_g))}% (${f0(Y5.sales_g)} ← ${f0(Y6.sales_g)} جم)، والمدفوع ${pct(Y5.pay_g, Y6.pay_g) >= 0 ? 'زاد' : 'قل'} ${Math.abs(pct(Y5.pay_g, Y6.pay_g))}%. يعني ${pct(Y5.pay_g, Y6.pay_g) < pct(Y5.sales_g, Y6.sales_g) ? 'التحصيل ماشي أبطأ من البيع' : 'التحصيل ماشي مع البيع'}.`,
      `أحسن ربع: ${bestQ.q} (${sg(pct(bestQ.s25, bestQ.s26))} في السحب) · أضعف ربع: ${worstQ.q} (${sg(pct(worstQ.s25, worstQ.s26))}).`,
      `الدهب اللي اتدفع خلال 30 يوم: ${f1(d5[0])}% في 2025 و${f1(d6[0])}% في 2026. والفواتير اللي عدّت 90 يوم: ${f1(d5[3])}% ← ${f1(d6[3])}%.`,
      `المتأخر آخر السنة ${f0(Y5.over60_end_g)} ← ${f0(Y6.over60_end_g)} جم، وده ${f1(Y5.over_pct_end)}% ← ${f1(Y6.over_pct_end)}% من المديونية.`,
      `حركة العملاء: ${dy.new[0]} عميل جديد (${f0(dy.new[1])} جم)، و${dy.lost[0]} وقفوا سحب (${f0(-dy.lost[1])} جم)، و${dy.grew[0]} زاد سحبهم، و${dy.shrank[0]} قل سحبهم.`,
      `التركّز: أكبر 10 عملاء بياخدوا ${f1(yd.conc.top26)}% من المسحوب (2025: ${f1(yd.conc.top25)}%)، وأكبر 5 عليهم ${f1(yd.conc.otop26)}% من المتأخرات.`,
      `المتأخرات: ${yd.mig.n.stayed} عميل كانوا متأخرين آخر 2025 ولسه متأخرين (${f0(yd.mig.g.stayed)} جم)، و${yd.mig.n.newly} اتأخروا جديد (${f0(yd.mig.g.newly)} جم)، و${yd.mig.n.cleared} سددوا متأخراتهم.`
    ];
    $('yd-text').replaceChildren(...T.map((t) => el('li', null, t)));
    const tl = $('yd-tiles'); tl.replaceChildren(
      tile('المسحوب', f0(Y6.sales_g), 'جم', '2025: ' + f0(Y5.sales_g), dpill(Y5.sales_g, Y6.sales_g, true), '#2b303a'),
      tile('المدفوع', f0(Y6.pay_g), 'جم', '2025: ' + f0(Y5.pay_g), dpill(Y5.pay_g, Y6.pay_g, true), '#2f9e55'),
      tile('متأخر آخر السنة', f0(Y6.over60_end_g), 'جم', '2025: ' + f0(Y5.over60_end_g), dpill(Y5.over60_end_g, Y6.over60_end_g, false), '#b3262e'),
      tile('نسبة المتأخر', f1(Y6.over_pct_end) + '%', '', '2025: ' + f1(Y5.over_pct_end) + '%', dpill(Y5.over_pct_end, Y6.over_pct_end, false, true), '#b3262e'),
      tile('اتدفع خلال 30 يوم', f1(Y6.ontime_pct) + '%', '', '2025: ' + f1(Y5.ontime_pct) + '%', dpill(Y5.ontime_pct, Y6.ontime_pct, true, true), '#2f9e55'),
      tile('بيدفعوا الفاتورة بعد', f0(Y6.avg_days), 'يوم', '2025: ' + f0(Y5.avg_days) + ' يوم', dpill(Y5.avg_days, Y6.avg_days, false), '#e0a030'),
      tile('عملاء عليهم متأخرات', Y6.n_over_end, 'عميل', '2025: ' + Y5.n_over_end, dpill(Y5.n_over_end, Y6.n_over_end, false), '#d0602a'),
      tile('عملاء جداد / وقفوا', dy.new[0] + ' / ' + dy.lost[0], 'عميل', `+${f0(dy.new[1])} / −${f0(-dy.lost[1])} جم`, null, '#2b303a'));
    const qrows = q.map((r) => ({k: r.q.replace('الربع ', 'ر'), ...r}));
    groupBars($('yd-qchart'), qrows, 's25', 's26', '#aeb3bc', '#2b303a', f0, (r) => [r.q, `سحب 2025: ${f0(r.s25)} جم`, `سحب 2026: ${f0(r.s26)} جم (${sg(pct(r.s25, r.s26))})`, `دفع: ${f0(r.p25)} ← ${f0(r.p26)} جم`, `متأخر آخر الربع: ${f0(r.o25)} ← ${f0(r.o26)} جم`]);
    (function () { const box = $('yd-qchart'); const svg = d3.select(box).select('svg'); if (svg.empty()) return; const W = +svg.attr('width'), H = +svg.attr('height'), m = {t: 12, r: 52, b: 26, l: 6};
      const x = d3.scaleBand().domain(qrows.map((r) => r.k)).range([W - m.r, m.l]).padding(0.18); const y2 = d3.scaleLinear().domain([0, d3.max(qrows, (r) => Math.max(r.o25, r.o26)) * 1.2]).range([H - m.b, m.t]);
      const ln = d3.line().x((r) => x(r.k) + x.bandwidth() / 2).y((r) => y2(r.o26));
      svg.append('path').datum(qrows).attr('d', ln).attr('fill', 'none').attr('stroke', '#b3262e').attr('stroke-width', 3);
      svg.append('g').selectAll('circle').data(qrows).join('circle').attr('cx', (r) => x(r.k) + x.bandwidth() / 2).attr('cy', (r) => y2(r.o26)).attr('r', 5).attr('fill', '#b3262e');
      svg.append('g').selectAll('text').data(qrows).join('text').attr('x', (r) => x(r.k) + x.bandwidth() / 2).attr('y', (r) => y2(r.o26) - 10).attr('text-anchor', 'middle').style('font-size', '11.5px').style('font-weight', '700').style('fill', '#b3262e').style('paint-order', 'stroke').style('stroke', '#fff').style('stroke-width', '3px').text((r) => f0(r.o26)); })();
    $('yd-q').replaceChildren(...q.map((r) => { const tr = el('tr'); tr.append(el('td', null, r.q), el('td', 'num', f0(r.s25)), el('td', 'num', f0(r.s26)));
      const c = el('td', 'num'); c.append(arrow(r.s25, r.s26, true)); tr.append(c);
      tr.append(el('td', 'num', f0(r.p25)), el('td', 'num', f0(r.p26)), el('td', 'num', f0(r.o25)));
      const o = el('td', 'num', f0(r.o26)); o.style.color = r.o26 > r.o25 ? '#b3262e' : '#1e8a3c'; tr.append(o); return tr; }));
    const dist = $('yd-dist'); dist.replaceChildren();
    const cols = ['#2f9e55', '#e0a030', '#d0602a', '#b3262e'], labs = ['خلال 30 يوم', '31–60', '61–90', 'أكتر من 90'];
    [['2025', d5], ['2026', d6]].forEach(([y, arr]) => {
      const row = el('div'); row.style.cssText = 'display:grid;grid-template-columns:48px 1fr;gap:10px;align-items:center;margin:10px 0';
      row.append(el('b', null, y)); const bar = el('div'); bar.style.cssText = 'display:flex;height:34px;border-radius:6px;overflow:hidden;direction:rtl';
      arr.forEach((v, i) => { const s = el('div', null, v >= 6 ? f0(v) + '%' : ''); s.style.cssText = `width:${v}%;background:${cols[i]};color:#fff;font-size:12.5px;font-weight:700;display:flex;align-items:center;justify-content:center`; s.title = labs[i] + ': ' + f1(v) + '%'; bar.append(s); });
      row.append(bar); dist.append(row); });
    const lg = el('div', 'legend'); labs.forEach((l, i) => { const s = el('span', null, l); s.style.setProperty('--sw', cols[i]); lg.append(s); }); dist.append(lg);
    const rows = yd.moy.map((r) => ({...r, k: MN[r.m - 1]}));
    groupBars($('yd-sales'), rows, 's25', 's26', '#aeb3bc', '#2b303a', f0, (r) => [r.k, `2025: ${f0(r.s25)} جم`, `2026: ${f0(r.s26)} جم`, r.s25 ? `التغيير ${sg(pct(r.s25, r.s26))}` : '']);
    groupBars($('yd-over'), rows, 'op25', 'op26', '#aeb3bc', '#b3262e', (v) => v + '%', (r) => [r.k, `2025: ${f1(r.op25)}% (${f0(r.o25)} جم)`, `2026: ${f1(r.op26)}% (${f0(r.o26)} جم)`]);
    const card = (l, n, g, cls, ico) => { const k = el('div', 'kpi'); const b = el('div'); b.append(el('div', 'l', l)); const v = el('div', 'v' + (cls ? ' ' + cls : ''), String(n)); b.append(v, el('div', 's', (g >= 0 ? '+' : '−') + f0(Math.abs(g)) + ' جم سحب')); k.append(b); return k; };
    $('yd-dyn').replaceChildren(card('عملاء جداد في 2026', dy.new[0], dy.new[1], 'good'), card('وقفوا سحب في 2026', dy.lost[0], dy.lost[1], 'bad'), card('زاد سحبهم', dy.grew[0], dy.grew[1], 'good'), card('قل سحبهم', dy.shrank[0], dy.shrank[1], 'warn'));
    const nm = (id) => { const c = D.cust.find((x) => x.id === id); return c ? c.name + ' (' + c.seg + ')' : id; };
    hbars($('yd-up'), yd.movers.up.filter((r) => r.s26 > r.s25).map((r) => ({label: nm(r.id), v: r.s26 - r.s25, id: r.id})), (v) => '+' + f0(v) + ' جم', '#2f9e55', (i) => openCust(i.id));
    hbars($('yd-down'), yd.movers.down.filter((r) => r.s26 < r.s25).map((r) => ({label: nm(r.id), v: r.s25 - r.s26, id: r.id})), (v) => '−' + f0(v) + ' جم', '#b3262e', (i) => openCust(i.id));
  }
  function clients() {
    const rl = real();
    riskMap($('riskmap'), scored().filter((r) => r.fifo_days != null && r.activity === 'نشط'));
    hbars($('top-bal'), rl.slice().sort((p, q) => q.bal_g - p.bal_g).slice(0, 10).map((r) => ({label: r.name + ' (' + r.seg + ')', v: r.bal_g, color: GC[r.grade] || '#a7b1c2', id: r.id})), (v) => f0(v) + ' جم', null, (i) => openCust(i.id));
    hbars($('slow'), scored().filter((r) => r.activity === 'نشط').sort((p, q) => q.fifo_days - p.fifo_days).slice(0, 10).map((r) => ({label: r.name + ' (' + r.seg + ')', v: r.fifo_days, color: GC[r.grade], id: r.id})), (v) => f0(v) + ' يوم', null, (i) => openCust(i.id));
    const rows = custs().filter((r) => !S.grade || r.grade === S.grade).sort((p, q) => (q.score ?? -1) - (p.score ?? -1));
    $('t-all').replaceChildren(...rows.map((r) => { const tr = el('tr', 'click'); const td = (t, c) => { const x = el('td', c, t); tr.append(x); return x; };
      td(r.name, 'name'); td(r.seg); const g = el('td'); g.append(pill(r.grade, r.status)); tr.append(g);
      td(f0(r.bal_g), 'num'); td(f0(r.bal_egp), 'num'); const fd = td(r.fifo_days == null ? '—' : f0(r.fifo_days), 'num'); if (r.fifo_days > 30) fd.style.color = '#b3262e';
      td(r.ontime_pct == null ? '—' : f1(r.ontime_pct) + '%', 'num');
      const o = td(r.over60_g > 0.5 ? f0(r.over60_g) : '—', 'num'); if (r.over60_g > 0.5) o.style.color = '#c0392b';
      const rp = td(r.rp == null ? '—' : f1(r.rp) + '%', 'num'); if (r.rp > 10) rp.style.color = '#b3262e';
      td(f0(r.mon_sales_g), 'num'); td(r.limit_g == null ? '—' : f0(r.limit_g), 'num');
      tr.addEventListener('click', () => openCust(r.id)); return tr; }));
  }
  function one() {
    const list = custs().filter((r) => r.score != null);
    if (!list.some((r) => r.id === S.sel)) S.sel = list[0] && list[0].id;
    const sel = $('csel'); sel.replaceChildren(...list.map((r) => new Option(`${r.name} · ${GL[r.grade]}`, r.id))); sel.value = S.sel;
    const r = D.cust.find((c) => c.id === S.sel); if (!r) return;
    const p = $('c-pill'); p.className = 'pill ' + GP[r.grade]; p.textContent = GL[r.grade];
    const card = (l, v, s, cls) => { const k = el('div', 'kpi'); const b = el('div'); b.append(el('div', 'l', l)); const vv = el('div', 'v' + (cls ? ' ' + cls : ''), v); b.append(vv, el('div', 's', s)); k.append(b); return k; };
    $('c-kpis').replaceChildren(
      card('عليه دهب', f0(r.bal_g), r.bal_g < 0 ? 'جم · إحنا اللي علينا له' : 'جم · أعلى رصيد ' + f0(r.max_bal_g)),
      card('عليه فلوس', f0(r.bal_egp), 'جنيه مصنعية'),
      card('بيدفع الفاتورة بعد', f0(r.fifo_days), 'يوم · المفروض 30', r.fifo_days > 45 ? 'bad' : r.fifo_days > 30 ? 'warn' : 'good'),
      card('بيدفع في الميعاد', r.ontime_pct == null ? '—' : f1(r.ontime_pct) + '%', 'من الدهب اتدفع خلال 30 يوم', r.ontime_pct < 40 ? 'bad' : r.ontime_pct < 70 ? 'warn' : 'good'),
      card('متأخر أكتر من 30 يوم', f0(r.over60_g), 'جم', r.over60_g > 5 ? 'bad' : 'good'),
      card('بيسحب في الشهر', f0(r.mon_sales_g), 'جم في المتوسط'),
      card('المرتجعات', r.rp == null ? '—' : f1(r.rp) + '%', `رجّع ${f0(r.rr)} من ${f0(r.rs)} جم`, r.rp > 10 ? 'bad' : r.rp > 5 ? 'warn' : 'good'));
    gauge($('g-cust'), r.score, 100, [[0, 30, '#2f9e55'], [30, 50, '#e0a030'], [50, 100, '#b3262e']], String(r.score), GL[r.grade], 'من 100 · كل ما تقل كل ما أحسن');
    gauge($('g-ontime'), r.ontime_pct || 0, 100, [[0, 40, '#b3262e'], [40, 70, '#e0a030'], [70, 100, '#2f9e55']], r.ontime_pct == null ? '—' : f1(r.ontime_pct) + '%', 'من الدهب اتدفع خلال 30 يوم', 'بيدفع الفاتورة بعد ' + f0(r.fifo_days) + ' يوم في المتوسط');
    hbars($('c-aging'), [['أقل من شهر', 'age_0_30', '#2f9e55'], ['شهر لشهرين', 'age_31_60', '#e0a030'], ['شهرين لـ3', 'age_61_90', '#d0602a'], ['أكتر من 3 شهور', 'age_90p', '#b3262e']].map(([l, k, c]) => ({label: l, v: Math.max(0, r[k] || 0), color: c})), (v) => f0(v) + ' جم');
    const ms = D.mon.filter((x) => x.id === r.id);
    lines($('c-bal'), [{name: 'عليه', color: '#b3262e', rows: ms}], 'b', (v) => f0(v) + ' جم', true);
    pairBars($('c-flow'), ms, 's', 'p', ['خد', 'دفع']);
    const L = [];
    L.push(r.fifo_days > 30 ? `بيعدّي مدة الآجل: بيدفع الفاتورة بعد حوالي ${f0(r.fifo_days)} يوم بدل 30 (متأخر ${f0(r.fifo_days - 30)} يوم في المتوسط).` : `ملتزم بمدة الآجل: بيدفع الفاتورة خلال حوالي ${f0(r.fifo_days)} يوم.`);
    if (r.over60_g > 5) L.push(`عليه ${f0(r.over60_g)} جم فات عليهم أكتر من 30 يوم.`);
    if (r.bal_g > 0 && r.mon_sales_g > 0) L.push(`اللي عليه يساوي سحب ${f1(r.bal_g / r.mon_sales_g)} شهر.`);
    if (r.days_since_pay > 30 && r.bal_g > 20) L.push(`آخر مرة دفع من ${r.days_since_pay} يوم وعليه رصيد.`);
    if (r.activity !== 'نشط') L.push('بطّل يسحب من أكتر من 4 شهور.');
    if (r.rp > 10) L.push(`نسبة المرتجع عالية: بيرجّع ${f1(r.rp)}% من اللي بيسحبه (${f0(r.rr)} جم). محتاج نعرف السبب (موديلات، جودة، ولا بيسحب زيادة عن احتياجه).`);
    L.push((r.grade === 'عالي' ? 'نصيحتي: يتعامل كاش لحد ما يقفل كل اللي فات عليه 30 يوم.' : r.grade === 'متوسط' ? 'نصيحتي: متابعة تحصيل كل أسبوع والالتزام بالـ 30 يوم.' : 'نصيحتي: عميل منتظم، نكمل معاه عادي.') + ` أقصى حد ${f0(r.limit_g)} جم` + (r.terms_days ? ` ويدفع خلال ${r.terms_days} يوم.` : '.'));
    $('c-rec').replaceChildren(...L.map((t) => el('li', null, t)));
  }

  function retPage() {
    const ry = (y) => D.ry.find((r) => r.seg === S.seg && r.year === y);
    const a = ry('2025'), b = ry('2026');
    $('r-g26').textContent = f0(b.ret_g); $('r-g25').textContent = f0(a.ret_g);
    $('r-p26').textContent = f1(b.ret_pct) + '%'; $('r-p25').textContent = f1(a.ret_pct) + '%';
    $('r-p26').parentElement.className = 'v ' + (b.ret_pct > a.ret_pct ? 'bad' : 'good');
    const sc = scored().filter((r) => r.rs >= 300);
    $('r-n10').textContent = sc.filter((r) => r.rp > 10).length;
    $('r-tot').textContent = f0(a.ret_g + b.ret_g);
    const ms = D.rm.filter((r) => r.seg === S.seg).map((r) => ({m: r.month, ...r}));
    bars($('ch-ret'), ms, 'ret_g', (r) => r.m >= '2026' ? '#e0a030' : '#aeb3bc', (r) => [mshort(r.m), `رجع ${f0(r.ret_g)} جم`, `من ${f0(r.sales_g)} جم مسحوب (${f1(r.ret_pct)}%)`]);
    const ser = []; if (S.seg !== '21') ser.push({name: 'عيار 18', color: '#e0a030', rows: D.rm.filter((r) => r.seg === '18').map((r) => ({m: r.month, ...r}))});
    if (S.seg !== '18') ser.push({name: 'عيار 21', color: '#2b303a', rows: D.rm.filter((r) => r.seg === '21').map((r) => ({m: r.month, ...r}))});
    lines($('ch-retp'), ser, 'ret_pct', (v) => f1(v) + '%');
    const pc = (v) => v == null ? '—' : f1(v) + '%';
    hbars($('r-toppct'), sc.slice().sort((p, q) => q.rp - p.rp).slice(0, 10).map((r) => ({label: r.name + ' (' + r.seg + ')', v: r.rp, color: r.rp > 10 ? '#b3262e' : '#e0a030', id: r.id})), (v) => f1(v) + '%', null, (i) => openCust(i.id));
    hbars($('r-topg'), custs().filter((r) => !EXCL.includes(r.status) && r.rr > 0).sort((p, q) => q.rr - p.rr).slice(0, 10).map((r) => ({label: r.name + ' (' + r.seg + ')', v: r.rr, color: '#2b303a', id: r.id})), (v) => f0(v) + ' جم', null, (i) => openCust(i.id));
    const rows = custs().filter((r) => !EXCL.includes(r.status) && r.rs > 0).sort((p, q) => (q.rp ?? -1) - (p.rp ?? -1));
    $('t-ret').replaceChildren(...rows.map((r) => { const tr = el('tr', 'click'); const td = (t, c) => { const x = el('td', c, t); tr.append(x); return x; };
      td(r.name, 'name'); td(r.seg); td(f0(r.rs), 'num'); td(f0(r.rr), 'num');
      const p = td(pc(r.rp), 'num'); if (r.rp > 10) { p.style.color = '#b3262e'; p.style.fontWeight = '700'; }
      td(pc(r.rp25), 'num'); td(pc(r.rp26), 'num');
      const c = el('td', 'num'); if (r.rp25 != null && r.rp26 != null) c.append(arrow(r.rp25, r.rp26, false, true)); else c.textContent = '—'; tr.append(c);
      if (r.score != null) tr.addEventListener('click', () => openCust(r.id)); return tr; }));
  }
  function openCust(id) { S.sel = id; showTab('one'); }

  /* ---- tabs & controls ---- */
  const R = {home, yoy, clients, one, ret: retPage};
  const track = (o) => { try { (window.dataLayer = window.dataLayer || []).push(o); } catch (x) {} };
  function showTab(t) {
    S.tab = t; track({event: 'risk_tab_view', risk_tab: t});
    document.querySelectorAll('.sd .tab').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
    document.querySelectorAll('.sd .page').forEach((p) => { p.hidden = p.id !== t; });
    R[t](); window.scrollTo({top: 0, behavior: 'smooth'});
  }
  document.querySelectorAll('.sd .tab').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.tab)));
  document.querySelectorAll('[data-goto]').forEach((b) => b.addEventListener('click', () => showTab(b.dataset.goto)));
  $('seg').addEventListener('change', (e) => { S.seg = e.target.value; R[S.tab](); });
  $('csel').addEventListener('change', (e) => { S.sel = e.target.value; one(); });
  document.querySelectorAll('#gsel button').forEach((b) => b.addEventListener('click', () => { S.grade = b.dataset.g; document.querySelectorAll('#gsel button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); clients(); }));
  $('print-page').addEventListener('click', () => window.print());
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => R[S.tab](), 200); });

  /* ---- names unlock (AES-GCM, key from passphrase) ---- */
  const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const norm = (pw) => String(pw || '').trim().toUpperCase().replace(/\s+/g, '').replace(/[‐-―−ـ]/g, '-');
  async function unlock(pw) {
    pw = norm(pw);
    if (!(window.crypto && crypto.subtle)) throw new Error('nocrypto');
    const e = D.enc, enc = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey({name: 'PBKDF2', salt: b64(e.salt), iterations: e.iter, hash: 'SHA-256'}, base, {name: 'AES-GCM', length: 256}, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({name: 'AES-GCM', iv: b64(e.iv)}, key, b64(e.ct));
    const map = JSON.parse(new TextDecoder().decode(plain));
    D.cust.forEach((c) => { if (map[c.id]) c.name = map[c.id]; });
    D.tc.forEach((c) => { if (map[c.id]) c.name = map[c.id]; });
    try { localStorage.setItem('rm-pw', pw); } catch (x) {}
    track({event: 'risk_names_unlocked'});
    const hide = (id, v) => { const x = $(id); if (x) x.hidden = v; }; hide('unlock-form', true); hide('unlock-btn', true); hide('lock-btn', false);
    const n = $('names-note'); if (n) n.textContent = 'الأسماء ظاهرة';
    R[S.tab]();
  }
  $('unlock-btn').addEventListener('click', () => { $('unlock-btn').hidden = true; $('unlock-form').hidden = false; $('unlock-pw').focus(); });
  $('unlock-form').addEventListener('submit', (ev) => { ev.preventDefault(); $('unlock-msg').textContent = '...';
    unlock($('unlock-pw').value).catch((err) => { $('unlock-msg').textContent = err && err.message === 'nocrypto' ? 'المتصفح ده مش بيدعم فتح الأسماء، افتح اللينك من Chrome أو Safari' : 'كلمة السر غلط'; }); });

  /* ---- per-card PDF ---- */
  (function () {
    const box = document.createElement('div'); box.id = 'print-one'; document.body.appendChild(box);
    const st = document.createElement('style');
    st.textContent = '#print-one{display:none}.sd .cardpdf{appearance:none;border:1px solid rgba(255,255,255,.55);background:rgba(255,255,255,.1);color:#fff;font:inherit;font-size:12px;font-weight:700;padding:3px 10px;border-radius:999px;cursor:pointer;margin-inline-start:auto}.sd .cardpdf:hover{background:#b3262e}' +
      '@media print{body.one > .sd{display:none!important}body.one #print-one{display:block!important;direction:rtl}body.one #print-one .panel{break-inside:auto}body.one #print-one .cardpdf{display:none}@page{size:A4 landscape;margin:10mm}}';
    document.head.appendChild(st);
    document.querySelectorAll('.sd .panel > .ph').forEach((h) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'cardpdf'; b.textContent = 'PDF ⬇'; b.title = 'اطبع أو احفظ الكارت ده لوحده PDF';
      b.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const panel = h.parentElement; const wrap = document.createElement('div'); wrap.className = 'sd'; wrap.setAttribute('dir', 'rtl');
        wrap.style.cssText = 'display:block;background:#fff;min-height:0';
        const c = panel.cloneNode(true); const pw = panel.offsetWidth; c.style.boxShadow = 'none'; c.style.width = pw + 'px'; c.style.margin = '0 auto'; c.style.zoom = String(Math.min(1.6, 1020 / pw)); wrap.appendChild(c);
        box.replaceChildren(wrap); document.body.classList.add('one');
        const t0 = document.title; document.title = (h.firstChild && h.firstChild.textContent || 'كارت').trim();
        setTimeout(() => window.print(), 50);
        const done = () => { document.body.classList.remove('one'); box.replaceChildren(); document.title = t0; window.removeEventListener('afterprint', done); };
        window.addEventListener('afterprint', done);
      });
      h.appendChild(b);
    });
  })();
  showTab('home');
  try { const p = localStorage.getItem('rm-pw'); if (p) unlock(p).catch(() => { try { localStorage.removeItem('rm-pw'); } catch (y) {} }); } catch (x) {}
  if ($('lock-btn')) $('lock-btn').addEventListener('click', () => { try { localStorage.removeItem('rm-pw'); } catch (x) {} location.reload(); });
})();
