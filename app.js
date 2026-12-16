/* QBI × 100% Bonus Depreciation — UI layer */
(function () {
  'use strict';
  var E = window.QBIEngine;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function fmt(n) {
    var neg = n < 0;
    var s = Math.round(Math.abs(n)).toLocaleString('en-US');
    return (neg ? '−$' : '$') + s;
  }
  function fmtSigned(n) {
    if (Math.abs(n) < 0.5) return '$0';
    return (n > 0 ? '+$' : '−$') + Math.round(Math.abs(n)).toLocaleString('en-US');
  }
  function pct(r) { return (Math.round(r * 1000) / 10) + '%'; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function num(id) { var v = Number($(id).value); return isFinite(v) ? v : 0; }

  /* ----------------------------------------------------------- input */
  function readInput() {
    var newProp = $('#propNew').value === 'new';
    var method = $('#method').value;
    if (!newProp && method === 'bonus') method = 's179';
    return {
      status: $('#status').value,
      isSSTB: $('#bizType').value === 'sstb',
      qbi2026: num('#qbi2026'),
      other2026: num('#other2026'),
      useStd: $('#stdToggle').checked,
      itemized2026: num('#itemized2026'),
      itemized2027: num('#itemized2027'),
      wages: num('#wages'),
      ubia: num('#ubia'),
      sameNextYear: $('#outlook').value === 'same',
      qbi2027: num('#qbi2027'),
      other2027: num('#other2027'),
      price: num('#price'),
      isNew: newProp,
      method: method,
      rate: num('#rate')
    };
  }

  function applyInput(o) {
    $('#status').value = o.status;
    $('#bizType').value = o.isSSTB ? 'sstb' : 'qual';
    $('#qbi2026').value = o.qbi2026;
    $('#other2026').value = o.other2026;
    $('#stdToggle').checked = !!o.useStd;
    $('#itemized2026').value = o.itemized2026;
    $('#itemized2027').value = o.itemized2027;
    $('#wages').value = o.wages;
    $('#ubia').value = o.ubia;
    $('#outlook').value = o.sameNextYear ? 'same' : 'custom';
    $('#qbi2027').value = o.qbi2027;
    $('#other2027').value = o.other2027;
    $('#price').value = o.price;
    $('#propNew').value = o.isNew ? 'new' : 'used';
    $('#method').value = o.method;
    $('#rate').value = o.rate;
    toggleRows();
  }

  function toggleRows() {
    $('#itemizedRow').classList.toggle('hidden', $('#stdToggle').checked);
    $('#outlookRow').classList.toggle('hidden', $('#outlook').value === 'same');
    var used = $('#propNew').value !== 'new';
    var bonusOpt = $('#method option[value="bonus"]');
    bonusOpt.disabled = used;
    if (used && $('#method').value === 'bonus') $('#method').value = 's179';
    $('#methodHint').textContent = used
      ? 'Used equipment cannot take 100% bonus depreciation. §179 works for qualifying used property (up to the limit and your business income), with 5-year MACRS on the rest.'
      : 'With 100% bonus depreciation the full cost is deducted in the year the equipment is placed in service — December 31, 2026 vs. January 1, 2027 is the whole game.';
  }

  function toQuery(o) {
    var p = new URLSearchParams();
    p.set('st', o.status); p.set('sstb', o.isSSTB ? '1' : '0');
    p.set('q26', o.qbi2026); p.set('o26', o.other2026);
    p.set('std', o.useStd ? '1' : '0'); p.set('i26', o.itemized2026); p.set('i27', o.itemized2027);
    p.set('w', o.wages); p.set('u', o.ubia);
    p.set('same', o.sameNextYear ? '1' : '0'); p.set('q27', o.qbi2027); p.set('o27', o.other2027);
    p.set('p', o.price); p.set('new', o.isNew ? '1' : '0'); p.set('m', o.method); p.set('r', o.rate);
    return p.toString();
  }

  function fromQuery() {
    var q = new URLSearchParams(location.search);
    var o = E.defaults();
    if (!q.get('st')) return o;
    o.status = q.get('st'); o.isSSTB = q.get('sstb') === '1';
    o.qbi2026 = Number(q.get('q26')); o.other2026 = Number(q.get('o26'));
    o.useStd = q.get('std') !== '0'; o.itemized2026 = Number(q.get('i26')); o.itemized2027 = Number(q.get('i27'));
    o.wages = Number(q.get('w')); o.ubia = Number(q.get('u'));
    o.sameNextYear = q.get('same') !== '0'; o.qbi2027 = Number(q.get('q27')); o.other2027 = Number(q.get('o27'));
    o.price = Number(q.get('p')); o.isNew = q.get('new') !== '0'; o.method = q.get('m') || 'bonus';
    o.rate = q.get('r') !== null ? Number(q.get('r')) : 5;
    return o;
  }

  function syncUrl(o) {
    try { history.replaceState(null, '', location.pathname + '?' + toQuery(o)); } catch (e) { /* ignore */ }
  }

  /* ----------------------------------------------------------- render */
  function detailRow(label, cells, cls) {
    return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td>' + cells.map(function (c) {
      return '<td>' + (c && c.html !== undefined ? c.html : c) + '</td>';
    }).join('') + '</tr>';
  }

  function render(r, inp) {
    if (r.error) {
      $('#verdictBig').textContent = 'Pick a different write-off method';
      $('#verdictSub').textContent = 'Used equipment cannot use 100% bonus depreciation. Choose Section 179 or MACRS.';
      return;
    }
    var dec = r.dec, jan = r.jan;
    var v = $('#verdict');
    v.classList.remove('jan', 'tie');
    var big, sub;
    if (r.winner === 'dec') {
      big = 'Buy by December 31, 2026 — saves ' + fmt(Math.abs(r.diffTotal)) + ' more';
      sub = 'Two-year federal income tax: December ' + fmt(dec.totalTax) + ' vs. January ' + fmt(jan.totalTax) + '. ' +
            'Present value at ' + pct(inp.rate) + ': ' + fmtSigned(r.pvDiff) + (r.pvDiff >= 0 ? ' for December.' : ' — waiting wins in present value.');
    } else if (r.winner === 'jan') {
      v.classList.add('jan');
      big = 'Wait until January 2027 — saves ' + fmt(Math.abs(r.diffTotal)) + ' more';
      sub = 'Two-year federal income tax: January ' + fmt(jan.totalTax) + ' vs. December ' + fmt(dec.totalTax) + '. ' +
            'Present value at ' + pct(inp.rate) + ': ' + fmtSigned(r.pvDiff) + (r.pvDiff >= 0 ? ' for December.' : ' — waiting wins in present value too.');
    } else {
      v.classList.add('tie');
      big = 'Federal tax is a tie — ' + fmt(Math.abs(r.pvDiff)) + ' in timing value decides';
      sub = 'Two-year federal income tax is ' + fmt(dec.totalTax) + ' either way. Present value at ' + pct(inp.rate) + ' favors ' +
            (r.pvDiff >= 0 ? 'buying in December 2026.' : 'waiting until January 2027.');
    }
    $('#verdictBig').textContent = big;
    $('#verdictSub').textContent = sub;

    var diffCls = r.diffTotal > 0.5 ? 'pos' : (r.diffTotal < -0.5 ? 'neg' : '');
    var pvCls = r.pvDiff > 0.5 ? 'pos' : (r.pvDiff < -0.5 ? 'neg' : '');
    $('#statGrid').innerHTML = [
      { k: '2-yr federal tax — Dec 2026', v: fmt(dec.totalTax), s: '2026 ' + fmt(dec.year2026.tax) + ' + 2027 ' + fmt(dec.year2027.tax), c: '' },
      { k: '2-yr federal tax — Jan 2027', v: fmt(jan.totalTax), s: '2026 ' + fmt(jan.year2026.tax) + ' + 2027 ' + fmt(jan.year2027.tax), c: '' },
      { k: 'December advantage', v: (r.diffTotal >= 0 ? '+' : '−') + fmt(Math.abs(r.diffTotal)), s: r.winner === 'dec' ? 'December costs less' : (r.winner === 'jan' ? 'January costs less' : 'No tax difference'), c: diffCls },
      { k: 'Present value @ ' + pct(inp.rate), v: (r.pvDiff >= 0 ? '+' : '−') + fmt(Math.abs(r.pvDiff)), s: 'Dec 31, 2026 dollars, incl. cash timing', c: pvCls }
    ].map(function (t) {
      return '<div class="stat ' + t.c + '"><div class="k">' + t.k + '</div><div class="v">' + t.v + '</div><div class="s">' + t.s + '</div></div>';
    }).join('');

    // compare table
    var rows = '';
    rows += '<tr class="hl"><td>2026 federal income tax</td><td>' + fmt(dec.year2026.tax) + '</td><td>' + fmt(jan.year2026.tax) + '</td><td>' + fmtSigned(jan.year2026.tax - dec.year2026.tax) + '</td></tr>';
    rows += '<tr class="hl"><td>2027 federal income tax</td><td>' + fmt(dec.year2027.tax) + '</td><td>' + fmt(jan.year2027.tax) + '</td><td>' + fmtSigned(jan.year2027.tax - dec.year2027.tax) + '</td></tr>';
    rows += '<tr class="hl win"><td>Total 2026 + 2027 federal income tax</td><td>' + fmt(dec.totalTax) + '</td><td>' + fmt(jan.totalTax) + '</td><td>' + fmtSigned(r.diffTotal) + '</td></tr>';
    rows += '<tr class="sub-row"><td>Present value at ' + pct(inp.rate) + ' (Dec 31, 2026)</td><td>' + fmt(r.pvDec) + '</td><td>' + fmt(r.pvJan) + '</td><td>' + fmtSigned(r.pvDiff) + '</td></tr>';
    rows += '<tr><td>Equipment deduction taken — 2026 / 2027</td><td>' + fmt(dec.equip2026) + ' / ' + fmt(dec.equip2027) + '</td><td>' + fmt(jan.equip2026) + ' / ' + fmt(jan.equip2027) + '</td><td>—</td></tr>';
    rows += '<tr><td>QBI deduction (§199A) — 2026 / 2027</td><td>' + fmt(dec.year2026.qbiDed) + ' / ' + fmt(dec.year2027.qbiDed) + '</td><td>' + fmt(jan.year2026.qbiDed) + ' / ' + fmt(jan.year2027.qbiDed) + '</td><td>' + fmtSigned((jan.year2026.qbiDed + jan.year2027.qbiDed) - (dec.year2026.qbiDed + dec.year2027.qbiDed)) + '</td></tr>';
    rows += '<tr><td>Total tax saved vs. buying nothing</td><td>' + fmt(r.benefitDec) + '</td><td>' + fmt(r.benefitJan) + '</td><td>' + fmtSigned(r.benefitJan - r.benefitDec) + '</td></tr>';
    rows += '<tr class="sub-row"><td>Effective benefit per $1 of equipment</td><td>' + pct(r.effectiveRateDec) + '</td><td>' + pct(r.effectiveRateJan) + '</td><td>—</td></tr>';
    rows += '<tr class="sub-row"><td>“Naive” saving = price × 2026 marginal bracket (' + pct(r.base.year2026.marginal) + ')</td><td colspan="3">' + fmt(r.naiveSavings) + ' — ignoring the §199A side effect</td></tr>';
    $('#compareBody').innerHTML = rows;

    // detail table
    var y = [dec.year2026, dec.year2027, jan.year2026, jan.year2027];
    function col(fn) { return y.map(fn); }
    var d = '';
    d += detailRow('Equipment deduction', col(function (x) { return fmt(x.equipDed); }), 'hl');
    d += detailRow('QBI before equipment deduction', col(function (x) { return fmt(x.qbiBefore); }));
    d += detailRow('QBI after equipment deduction', col(function (x) { return fmt(x.qbiAfter); }));
    d += detailRow('Other income', col(function (x) { return fmt(x.otherIncome); }), 'sub-row');
    d += detailRow('Deduction (standard / itemized)', col(function (x) { return fmt(x.dedAmount); }), 'sub-row');
    d += detailRow('Taxable income before QBI deduction', col(function (x) { return fmt(x.tiBefore); }));
    d += detailRow('§199A QBI deduction', col(function (x) { return fmt(x.qbiDed); }), 'hl');
    d += detailRow('· §199A phase-in applied', col(function (x) { return pct(x.qbiDetail.applicablePct); }), 'sub-row');
    d += detailRow('· QBI taken into account (SSTB reduced)', col(function (x) { return fmt(x.qbiDetail.effectiveQBI); }), 'sub-row');
    d += detailRow('· W-2 wage / UBIA limit', col(function (x) { return fmt(x.qbiDetail.wageLimit); }), 'sub-row');
    d += detailRow('Taxable income after QBI deduction', col(function (x) { return fmt(x.taxable); }));
    d += detailRow('Marginal bracket', col(function (x) { return pct(x.marginal); }), 'sub-row');
    d += detailRow('Federal income tax', col(function (x) { return fmt(x.tax); }), 'hl');
    $('#detailBody').innerHTML = d;

    // bars
    var mx = Math.max(dec.totalTax, jan.totalTax, 1);
    $('#barChart').innerHTML =
      '<div class="bar"><div class="val">' + fmt(dec.totalTax) + '</div><div class="col" style="height:' + Math.max(4, Math.round(dec.totalTax / mx * 86)) + '%"></div><div class="lbl">Buy in Dec 2026</div></div>' +
      '<div class="bar b2"><div class="val">' + fmt(jan.totalTax) + '</div><div class="col" style="height:' + Math.max(4, Math.round(jan.totalTax / mx * 86)) + '%"></div><div class="lbl">Wait → Jan 2027</div></div>';

    renderWhy(r, inp);
  }

  function renderWhy(r, inp) {
    var cards = [];
    var dec = r.dec, jan = r.jan;
    var naiveGap = r.naiveSavings - r.benefitDec;
    cards.push({
      t: 'The §199A side effect',
      d: 'Your 2026 bracket is ' + pct(r.base.year2026.marginal) + ', so price × bracket looks like ' + fmt(r.naiveSavings) + '. But the equipment deduction also cuts QBI, and 20% of it disappears from your QBI deduction. Buying in December really saves ' + fmt(r.benefitDec) + ' — an effective ' + pct(r.effectiveRateDec) + ' of the price' + (naiveGap > 1 ? ' (' + fmt(naiveGap) + ' less).' : '.')
    });
    if (inp.isSSTB) {
      var ap26 = dec.year2026.qbiDetail.applicablePct, ap27 = jan.year2027.qbiDetail.applicablePct;
      cards.push({
        t: 'SSTB phase-out check',
        d: 'As an SSTB your QBI deduction starts to disappear once taxable income passes the threshold ($403,500 joint / $201,750 other for 2026; $416,600 / $208,300 for 2027) and is gone $150,000 ($75,000) later. In the December plan, 2026 taxable income before QBI is ' + fmt(dec.year2026.tiBefore) + ' (' + pct(ap26) + ' through the phase-in); in the January plan, 2026 is ' + fmt(jan.year2026.tiBefore) + ' (' + pct(ap27) + ').'
      });
    } else if (dec.year2026.qbiDetail.wageLimit < dec.year2026.qbiDetail.tentative || jan.year2027.qbiDetail.wageLimit < jan.year2027.qbiDetail.tentative) {
      cards.push({
        t: 'W-2 wage / UBIA limit is binding',
        d: 'Above the threshold your QBI deduction is capped at the greater of 50% of W-2 wages or 25% of W-2 wages + 2.5% of UBIA. The new equipment adds its full cost to UBIA once placed in service. With limited wages, pushing 2026 taxable income back under the threshold can be worth far more than the bracket difference.'
      });
    }
    var carry = dec.carryForward;
    if (carry < 0) {
      cards.push({ t: 'Negative QBI carries forward', d: 'The December write-off pushes 2026 QBI to a loss of ' + fmt(carry) + ', which reduces 2027 QBI by the same amount. The deduction is not lost — it shifts into 2027.' });
    }
    if (inp.sameNextYear) {
      cards.push({
        t: 'Bracket creep slightly favors the later year',
        d: '2027 brackets and thresholds are inflation-adjusted (24% bracket ends at ' + fmt(inp.status === 'MFJ' ? 416650 : 208325) + ' instead of ' + fmt(inp.status === 'MFJ' ? 403550 : 201775) + '). All else equal, that makes the same deduction slightly cheaper in 2027 — only the §199A and bracket effects decide which year wins.'
      });
    } else {
      cards.push({
        t: '2026 vs 2027 rates',
        d: 'Your 2026 marginal bracket is ' + pct(dec.year2026.marginal) + ' (after the write-off) and your 2027 bracket is ' + pct(jan.year2027.marginal) + '. A higher 2027 rate favors waiting; a lower one favors buying in December.'
      });
    }
    cards.push({
      t: 'Time value of money',
      d: 'A December purchase takes the deduction one tax year earlier — the tax saving arrives with the 2026 return (paid around April 2027) instead of the 2027 return (April 2028). At ' + pct(inp.rate) + ' that timing is worth ' + fmtSigned(r.pvDiff - (jan.totalTax - dec.totalTax)) + ' in present value, net of the January buyer keeping the cash one extra month.'
    });
    $('#why').innerHTML = cards.slice(0, 4).map(function (c) {
      return '<div class="whycard"><div class="t">' + esc(c.t) + '</div><div class="d">' + esc(c.d) + '</div></div>';
    }).join('');

    var msg = '';
    if (inp.price > 0) {
      msg = '<strong>Quick check:</strong> a $1,000 write-off in your situation is worth about ' + fmt(r.effectiveRateDec * 1000) + ' (' + pct(r.effectiveRateDec) + ') in December' +
        (r.winner === 'dec' ? ' — and the December timing adds ' + fmt(r.diffTotal) + ' over waiting.' : (r.winner === 'jan' ? ' — but waiting for 2027 is ' + fmt(Math.abs(r.diffTotal)) + ' better on your numbers.' : ' — the same as waiting.'));
    } else {
      msg = 'Enter an equipment cost to compare the two timing options.';
    }
    $('#naiveBox').innerHTML = msg;
  }

  /* ----------------------------------------------------------- outputs */
  function summaryText(r, inp) {
    if (r.error) return '';
    var L = [];
    L.push('QBI × 100% Bonus Depreciation — December 2026 vs January 2027');
    L.push('Filing: ' + E.FILING_LABEL[inp.status] + (inp.isSSTB ? ' · SSTB' : ' · qualified business'));
    L.push('Equipment: ' + fmt(inp.price) + ' · ' + (inp.isNew ? 'new' : 'used') + ' · ' + E.METHOD_LABEL[inp.method]);
    L.push('2026 QBI ' + fmt(inp.qbi2026) + ' · other income ' + fmt(inp.other2026) + ' · 2027 QBI ' + fmt(inp.qbi2027));
    L.push('— Buy in Dec 2026: 2-year federal tax ' + fmt(r.dec.totalTax) + ' (2026 ' + fmt(r.dec.year2026.tax) + ' + 2027 ' + fmt(r.dec.year2027.tax) + ')');
    L.push('— Buy in Jan 2027: 2-year federal tax ' + fmt(r.jan.totalTax) + ' (2026 ' + fmt(r.jan.year2026.tax) + ' + 2027 ' + fmt(r.jan.year2027.tax) + ')');
    L.push(r.winner === 'dec' ? '→ December 2026 saves ' + fmt(r.diffTotal) + ' more' : (r.winner === 'jan' ? '→ January 2027 saves ' + fmt(-r.diffTotal) + ' more' : '→ Tax is a tie; PV favors ' + (r.pvDiff >= 0 ? 'December' : 'January')));
    L.push('Effective benefit per $1 of equipment: ' + pct(r.effectiveRateDec) + ' (naive price × bracket = ' + fmt(r.naiveSavings) + ')');
    L.push('Present value @ ' + pct(inp.rate) + ': December advantage ' + fmtSigned(r.pvDiff));
    L.push('Estimate only, not tax advice · ' + location.origin + '/qbi-bonus-depreciation/');
    return L.join('\n');
  }

  function copyText(text, msgEl, label) {
    function done() { if (msgEl) { msgEl.textContent = label || 'Copied!'; setTimeout(function () { msgEl.textContent = ''; }, 2200); } }
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else fallback();
  }

  /* ----------------------------------------------------------- canvas card */
  function fitText(ctx, text, maxWidth, size, weight, family) {
    var s = size;
    while (s > 12 && ctx.measureText(text).width > maxWidth) { s -= 1; ctx.font = (weight || 700) + ' ' + s + 'px ' + (family || 'Arial, sans-serif'); }
    return s;
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function drawCard(r, inp) {
    var cv = document.createElement('canvas'); cv.width = 1200; cv.height = 675;
    var ctx = cv.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 1200, 675); g.addColorStop(0, '#071322'); g.addColorStop(1, '#0c2233');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 1200, 675);
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 22px Arial, sans-serif';
    ctx.fillText('QBI × 100% BONUS DEPRECIATION · 2026–2027', 56, 66);
    ctx.fillStyle = '#e7eef8'; ctx.font = '800 46px Arial, sans-serif';
    var title = r.winner === 'dec' ? 'Buy in December 2026 — saves ' + fmt(r.diffTotal) + ' more'
      : (r.winner === 'jan' ? 'Wait until January 2027 — saves ' + fmt(-r.diffTotal) + ' more' : 'A federal tax tie — timing value decides');
    fitText(ctx, title, 1088, 46, 800); ctx.fillText(title, 56, 126);
    ctx.fillStyle = '#93a4bd'; ctx.font = '400 21px Arial, sans-serif';
    ctx.fillText(E.FILING_LABEL[inp.status] + (inp.isSSTB ? ' · SSTB' : ' · qualified business') + ' · Equipment ' + fmt(inp.price) + ' · ' + (inp.isNew ? 'new' : 'used'), 56, 166);

    function panel(x, titleTxt, sim, accent, tag) {
      roundRect(ctx, x, 206, 524, 322, 22); ctx.fillStyle = '#0f1c2f'; ctx.fill();
      ctx.strokeStyle = '#22344f'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = accent; ctx.font = '700 22px Arial, sans-serif'; ctx.fillText(titleTxt, x + 30, 252);
      ctx.fillStyle = '#6b7c96'; ctx.font = '400 18px Arial, sans-serif'; ctx.fillText(tag, x + 30, 280);
      ctx.fillStyle = '#e7eef8'; ctx.font = '800 40px Arial, sans-serif'; ctx.fillText(fmt(sim.totalTax), x + 30, 334);
      ctx.fillStyle = '#93a4bd'; ctx.font = '400 18px Arial, sans-serif';
      ctx.fillText('2-year federal income tax', x + 30, 362);
      ctx.fillStyle = '#4fd1c5'; ctx.font = '700 19px Arial, sans-serif';
      ctx.fillText('2026: ' + fmt(sim.year2026.tax), x + 30, 412);
      ctx.fillText('2027: ' + fmt(sim.year2027.tax), x + 30, 442);
      ctx.fillStyle = '#93a4bd'; ctx.font = '400 18px Arial, sans-serif';
      ctx.fillText('QBI deduction: ' + fmt(sim.year2026.qbiDed) + ' / ' + fmt(sim.year2027.qbiDed), x + 30, 478);
      ctx.fillStyle = '#e7eef8'; ctx.font = '700 18px Arial, sans-serif';
      ctx.fillText('Equipment deduction: ' + fmt(sim.equip2026) + ' (2026) / ' + fmt(sim.equip2027) + ' (2027)', x + 30, 506);
    }
    panel(56, 'Buy in December 2026', r.dec, '#4fd1c5', 'Placed in service Dec 31, 2026');
    panel(620, 'Wait → January 2027', r.jan, '#60a5fa', 'Placed in service Jan 2027');

    ctx.fillStyle = '#93a4bd'; ctx.font = '400 20px Arial, sans-serif';
    ctx.fillText('Effective benefit: ' + pct(r.effectiveRateDec) + ' per $1 of equipment (naive price × bracket = ' + fmt(r.naiveSavings) + ')', 56, 572);
    ctx.fillText('Present value @ ' + pct(inp.rate) + ': December advantage ' + fmtSigned(r.pvDiff) + '  ·  Federal tax estimate only — not tax advice', 56, 604);
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 19px Arial, sans-serif';
    ctx.fillText('looda0608-art.github.io/qbi-bonus-depreciation/', 56, 646);
    return cv;
  }

  function downloadUrl(url, revoke, name) {
    var a = document.createElement('a'); a.href = url; a.download = name || 'qbi-bonus-depreciation-result.png';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    if (revoke) setTimeout(function () { URL.revokeObjectURL(url); }, 3000);
    if (window.gtag) { try { window.gtag('event', 'card_download', { source: 'qbi_bonus_depreciation' }); } catch (e) { /* ignore */ } }
  }

  /* ----------------------------------------------------------- main */
  var current = null;

  function recalc(sync) {
    toggleRows();
    var raw = readInput();
    var inp = E.finalize(raw);
    var r = E.compare(inp);
    current = { r: r, inp: inp, raw: raw };
    render(r, inp);
    if (sync !== false) syncUrl(raw);
  }

  function init() {
    var q = fromQuery();
    applyInput(q);
    recalc(false);

    $$('#calculator input, #calculator select').forEach(function (el) {
      el.addEventListener('input', function () { recalc(); });
      el.addEventListener('change', function () { recalc(); });
    });
    $('#resetBtn').addEventListener('click', function () { applyInput(E.defaults()); recalc(); });

    $('#copyBtn').addEventListener('click', function () {
      if (current) copyText(summaryText(current.r, current.inp), $('#copyMsg'), 'Summary copied!');
    });
    $('#linkBtn').addEventListener('click', function () {
      var url = location.origin + location.pathname + '?' + toQuery(current.raw);
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(function () { $('#copyMsg').textContent = 'Link copied!'; setTimeout(function () { $('#copyMsg').textContent = ''; }, 2200); }).catch(function () { prompt('Copy this link', url); });
      else prompt('Copy this link', url);
    });
    $('#pngBtn').addEventListener('click', function () {
      if (!current || current.r.error) return;
      var cv = drawCard(current.r, current.inp);
      if (cv.toBlob) {
        cv.toBlob(function (blob) { if (blob) downloadUrl(URL.createObjectURL(blob), true); else downloadUrl(cv.toDataURL('image/png'), false); }, 'image/png');
      } else downloadUrl(cv.toDataURL('image/png'), false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
