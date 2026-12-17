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
  function esc(s) { return String(s).replace(/[&<>\"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  /* Money fields are typed and shown with thousand separators ($80,000, not 80000). */
  var MONEY_IDS = ['qbi2026', 'other2026', 'itemized2026', 'itemized2027', 'wages', 'ubia', 'qbi2027', 'other2027', 'price'];
  function moneyValue(v) { var n = Number(String(v).replace(/[^0-9.]/g, '')); return isFinite(n) ? n : 0; }
  function moneyText(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function setMoney(el, n) { if (typeof el === 'string') el = $(el); if (el) el.value = moneyText(n); }
  /* Re-formats a money field in place and keeps the caret where the user was typing. */
  function formatMoneyField(el) {
    var raw = el.value;
    var digits = raw.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
    if (digits.length > 12) digits = digits.slice(0, 12);
    var caret = el.selectionStart == null ? raw.length : el.selectionStart;
    var digitsBefore = raw.slice(0, caret).replace(/[^0-9]/g, '').length;
    var text = digits ? Number(digits).toLocaleString('en-US') : '';
    if (text === raw) return false;
    el.value = text;
    var pos = 0, seen = 0;
    if (digitsBefore > 0) {
      while (pos < text.length && seen < digitsBefore) { if (/[0-9]/.test(text.charAt(pos))) seen++; pos++; }
    }
    try { el.setSelectionRange(pos, pos); } catch (e) { /* ignore */ }
    return true;
  }

  function num(id) { var el = $(id); return el ? moneyValue(el.value) : 0; }
  function windowName(r) { return r.endYear === 2028 ? '2026–2028' : '2026–' + r.endYear; }

  /* Years 2026, 2027, 2028 are always shown one by one; anything after 2028 is folded into a
   * single "2029 and later" line so the tables stay readable when a big loss or a MACRS tail runs on. */
  var HEAD_YEARS = [2026, 2027, 2028];

  /* ----------------------------------------------------------- input */
  var edited27 = { qbi: false, other: false };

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
    setMoney('#qbi2026', o.qbi2026);
    setMoney('#other2026', o.other2026);
    $('#stdToggle').checked = !!o.useStd;
    setMoney('#itemized2026', o.itemized2026);
    setMoney('#itemized2027', o.itemized2027);
    setMoney('#wages', o.wages);
    setMoney('#ubia', o.ubia);
    $('#outlook').value = o.sameNextYear ? 'same' : 'custom';
    setMoney('#qbi2027', o.qbi2027);
    setMoney('#other2027', o.other2027);
    setMoney('#price', o.price);
    $('#propNew').value = o.isNew ? 'new' : 'used';
    $('#method').value = o.method;
    $('#rate').value = o.rate;
    edited27 = { qbi: false, other: false };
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
      : 'With 100% bonus depreciation the full cost is deducted in the year the equipment is placed in service. December 31, 2026 vs. January 1, 2027 is the whole game.';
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

  function sumYears(sim, from, to, key) {
    var t = 0;
    for (var y = from; y <= to; y++) { if (sim.byYear[y]) t += sim.byYear[y][key]; }
    return t;
  }

  function seriesPerYear(sim, endYear, fn) {
    var parts = HEAD_YEARS.map(function (y) { return fn(sim.byYear[y] || null, y); });
    if (endYear > 2028) parts.push(fn(null, null));
    return parts.join(' / ');
  }

  /* Writes the verdict line and pulses the panel when the text actually changes, so a recalculation
   * is visible even when the headline total lands on the same dollar figure. */
  function setVerdict(big, sub) {
    var bigEl = $('#verdictBig'), subEl = $('#verdictSub'), box = $('#verdict');
    var changed = bigEl.textContent !== big || subEl.textContent !== sub;
    bigEl.textContent = big;
    subEl.textContent = sub;
    if (box && changed) {
      box.classList.remove('bump');
      void box.offsetWidth;
      box.classList.add('bump');
    }
  }

  function renderSticky(r, inp) {
    var bar = $('#stickyBar');
    if (!bar) return;
    if (!r || r.error) { bar.hidden = true; return; }
    var label, cls = '';
    if (r.winner === 'dec') { label = 'Dec 2026 saves ' + fmt(r.diffTotal); }
    else if (r.winner === 'jan') { label = 'Jan 2027 saves ' + fmt(-r.diffTotal); cls = 'jan'; }
    else { label = 'Federal tax ties'; }
    $('#sbVerdict').textContent = label;
    $('#sbPv').textContent = 'PV ' + fmtSigned(r.pvDiff);
    bar.className = 'sticky-bar' + (cls ? ' ' + cls : '');
    bar.hidden = false;
  }

  function render(r, inp) {
    renderSticky(r, inp);
    if (r.error) {
      setVerdict('Pick a different write-off method',
        'Used equipment cannot use 100% bonus depreciation. Choose Section 179 or MACRS.');
      return;
    }
    var dec = r.dec, jan = r.jan;
    var win = windowName(r);
    var v = $('#verdict');
    v.classList.remove('jan', 'tie');
    var big, sub;
    /* The equipment amount and the 2026 figures are part of the copy, so the line visibly follows
     * the inputs. Left out, the total difference can land on the same dollar figure for very
     * different prices and the answer looks frozen. */
    var on = inp.price > 0 ? ' on ' + fmt(inp.price) + ' of equipment' : '';
    var y26 = '2026 alone: December ' + fmt(dec.byYear[2026].tax) + ' vs. January ' + fmt(jan.byYear[2026].tax) + '.';
    var pvPart = 'Present value at ' + pct(inp.rate) + ' is ' + fmtSigned(r.pvDiff) +
      (r.pvDiff >= 0 ? ' for December.' : ' for January.');
    if (r.winner === 'dec') {
      big = 'December 2026 saves ' + fmt(r.diffTotal) + ' more federal tax' + on;
      sub = 'Total federal income tax over ' + win + ': December ' + fmt(dec.totalTax) + ' vs. January ' + fmt(jan.totalTax) + '. ' + y26 + ' ' + pvPart;
    } else if (r.winner === 'jan') {
      v.classList.add('jan');
      big = 'January 2027 saves ' + fmt(-r.diffTotal) + ' more federal tax' + on;
      sub = 'Total federal income tax over ' + win + ': January ' + fmt(jan.totalTax) + ' vs. December ' + fmt(dec.totalTax) + '. ' + y26 + ' ' + pvPart;
    } else {
      v.classList.add('tie');
      big = Math.abs(r.pvDiff) < 0.5
        ? 'No federal tax difference either way' + on
        : 'Federal tax is a tie' + on + ': ' + fmt(Math.abs(r.pvDiff)) + ' in timing value decides';
      sub = 'Federal income tax over ' + win + ' comes to ' + fmt(dec.totalTax) + ' either way. ' + y26 + ' ' +
        (Math.abs(r.pvDiff) < 0.5
          ? 'Present value at ' + pct(inp.rate) + ' makes no difference either.'
          : 'Present value at ' + pct(inp.rate) + ' favors ' + (r.pvDiff >= 0 ? 'buying in December 2026.' : 'waiting until January 2027.'));
    }
    setVerdict(big, sub);
    var chead = $('#compareHead');
    if (chead) chead.textContent = 'Federal income tax, ' + win;

    var diffCls = r.diffTotal > 0.5 ? 'pos' : (r.diffTotal < -0.5 ? 'neg' : '');
    var pvCls = r.pvDiff > 0.5 ? 'pos' : (r.pvDiff < -0.5 ? 'neg' : '');
    $('#statGrid').innerHTML = [
      { k: 'Federal tax ' + win + ' · Dec 2026', v: fmt(dec.totalTax), s: '2026 ' + fmt(dec.byYear[2026].tax) + ' + 2027 ' + fmt(dec.byYear[2027].tax) + ' + 2028 ' + fmt(dec.byYear[2028].tax), c: '' },
      { k: 'Federal tax ' + win + ' · Jan 2027', v: fmt(jan.totalTax), s: '2026 ' + fmt(jan.byYear[2026].tax) + ' + 2027 ' + fmt(jan.byYear[2027].tax) + ' + 2028 ' + fmt(jan.byYear[2028].tax), c: '' },
      { k: 'December advantage', v: (r.diffTotal >= 0 ? '+' : '−') + fmt(Math.abs(r.diffTotal)), s: r.winner === 'dec' ? 'December costs less' : (r.winner === 'jan' ? 'January costs less' : 'No tax difference'), c: diffCls },
      { k: 'Present value @ ' + pct(inp.rate), v: (r.pvDiff >= 0 ? '+' : '−') + fmt(Math.abs(r.pvDiff)), s: 'Dec 31, 2026 dollars, incl. cash timing', c: pvCls }
    ].map(function (t) {
      return '<div class="stat ' + t.c + '"><div class="k">' + t.k + '</div><div class="v">' + t.v + '</div><div class="s">' + t.s + '</div></div>';
    }).join('');

    // compare table
    function tri(label, a, b, d, cls) {
      return '<tr' + (cls ? ' class="' + cls + '"' : '') + '><td>' + label + '</td>' +
        '<td data-k="Dec">' + a + '</td><td data-k="Jan">' + b + '</td><td data-k="Diff">' + d + '</td></tr>';
    }
    var rows = '';
    HEAD_YEARS.forEach(function (y) {
      rows += tri(y + ' federal income tax', fmt(dec.byYear[y].tax), fmt(jan.byYear[y].tax), fmtSigned(jan.byYear[y].tax - dec.byYear[y].tax), 'hl');
    });
    if (r.endYear > 2028) {
      var n = r.endYear - 2028;
      var ld = sumYears(dec, 2029, r.endYear, 'tax'), lj = sumYears(jan, 2029, r.endYear, 'tax');
      rows += tri('2029–' + r.endYear + ' federal income tax (' + n + ' year' + (n > 1 ? 's' : '') + ')', fmt(ld), fmt(lj), fmtSigned(lj - ld), 'sub-row');
    }
    rows += tri('<strong>Total federal income tax ' + win + '</strong>', fmt(dec.totalTax), fmt(jan.totalTax), fmtSigned(r.diffTotal), 'hl win');
    rows += tri('Present value at ' + pct(inp.rate) + ' (Dec 31, 2026)', fmt(r.pvDec), fmt(r.pvJan), fmtSigned(r.pvDiff), 'sub-row');
    rows += tri('Equipment deduction taken' + (r.endYear > 2028 ? ': 2026 / 2027 / 2028 / 2029+' : ': 2026 / 2027 / 2028'),
      seriesPerYear(dec, r.endYear, function (row, y) { return y ? fmt(row.equipDed) : fmt(sumYears(dec, 2029, r.endYear, 'equipDed')); }),
      seriesPerYear(jan, r.endYear, function (row, y) { return y ? fmt(row.equipDed) : fmt(sumYears(jan, 2029, r.endYear, 'equipDed')); }), '–', 'multi');
    rows += tri('QBI deduction (§199A)' + (r.endYear > 2028 ? ': 2026 / 2027 / 2028 / 2029+' : ': 2026 / 2027 / 2028'),
      seriesPerYear(dec, r.endYear, function (row, y) { return y ? fmt(row.qbiDed) : fmt(sumYears(dec, 2029, r.endYear, 'qbiDed')); }),
      seriesPerYear(jan, r.endYear, function (row, y) { return y ? fmt(row.qbiDed) : fmt(sumYears(jan, 2029, r.endYear, 'qbiDed')); }),
      fmtSigned((jan.byYear[2026].qbiDed + jan.byYear[2027].qbiDed + jan.byYear[2028].qbiDed + sumYears(jan, 2029, r.endYear, 'qbiDed')) -
                (dec.byYear[2026].qbiDed + dec.byYear[2027].qbiDed + dec.byYear[2028].qbiDed + sumYears(dec, 2029, r.endYear, 'qbiDed'))), 'multi');
    if (dec.carryOut < -0.5 || jan.carryOut < -0.5) {
      rows += tri('Unused loss still carried after ' + r.endYear + ' (not counted above)', fmt(dec.carryOut), fmt(jan.carryOut), '–', 'sub-row');
    }
    rows += tri('Total tax saved vs. buying nothing', fmt(r.benefitDec), fmt(r.benefitJan), fmtSigned(r.benefitJan - r.benefitDec));
    rows += tri('Effective benefit per $1 of equipment', pct(r.effectiveRateDec), pct(r.effectiveRateJan), '–', 'sub-row');
    rows += '<tr class="sub-row"><td>“Naive” saving = price × 2026 marginal bracket (' + pct(r.base.byYear[2026].marginal) + ')</td><td colspan="3">' + fmt(r.naiveSavings) + ' (ignoring the §199A side effect)</td></tr>';
    $('#compareBody').innerHTML = rows;

    // detail table
    var cols = [dec.byYear[2026], dec.byYear[2027], dec.byYear[2028], jan.byYear[2026], jan.byYear[2027], jan.byYear[2028]];
    function col(fn) { return cols.map(fn); }
    var d = '';
    d += detailRow('Loss carried in from the prior year', col(function (x) { return x.carryIn < -0.5 ? fmt(x.carryIn) : '$0'; }), 'sub-row');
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

  function yearPhaseLine(sim, years) {
    return years.map(function (y) {
      var x = sim.byYear[y];
      return y + ' ' + pct(x.qbiDetail.applicablePct) + ' (taxable income ' + fmt(x.tiBefore) + ' before QBI)';
    }).join(', ');
  }

  function renderWhy(r, inp) {
    var cards = [];
    var dec = r.dec, jan = r.jan;
    var years = HEAD_YEARS.filter(function (y) { return y <= r.endYear; });
    var naiveGap = r.naiveSavings - r.benefitDec;
    cards.push({
      t: 'The §199A side effect',
      d: 'Your 2026 bracket is ' + pct(r.base.byYear[2026].marginal) + ', so price × bracket looks like ' + fmt(r.naiveSavings) + '. But the equipment deduction also cuts QBI, and 20% of it disappears from your QBI deduction. Buying in December really saves ' + fmt(r.benefitDec) + ', an effective ' + pct(r.effectiveRateDec) + ' of the price' + (naiveGap > 1 ? ' (' + fmt(naiveGap) + ' less).' : '.')
    });
    if (inp.isSSTB) {
      cards.push({
        t: 'SSTB phase-out, year by year',
        d: 'As an SSTB your QBI deduction fades between the threshold ($403,500 joint / $201,750 other for 2026, $416,600 / $208,300 for 2027) and $150,000 ($75,000) above it, then disappears. The percentages below are the same ones the table shows in the §199A phase-in row. December plan: ' +
          yearPhaseLine(dec, years) + '. January plan: ' + yearPhaseLine(jan, years) +
          '. At 0% the full 20% is allowed; at 100% the wage limit or the SSTB rule has taken all of it.'
      });
    } else if (dec.byYear[2026].qbiDetail.wageLimit < dec.byYear[2026].qbiDetail.tentative || jan.byYear[2027].qbiDetail.wageLimit < jan.byYear[2027].qbiDetail.tentative) {
      cards.push({
        t: 'W-2 wage / UBIA limit is binding',
        d: 'Above the threshold your QBI deduction is capped at the greater of 50% of W-2 wages or 25% of W-2 wages + 2.5% of UBIA. The new equipment adds its full cost to UBIA once placed in service. With limited wages, pushing 2026 taxable income back under the threshold can be worth far more than the bracket difference.'
      });
    }
    if (dec.byYear[2026].qbiAfter < -0.5 || jan.byYear[2027].qbiAfter < -0.5) {
      var d26 = dec.byYear[2026].qbiAfter, d27 = jan.byYear[2027].qbiAfter;
      var trail = 'December plan: 2026 QBI after the write-off is ' + fmt(d26) + ', which carries into 2027' +
        (dec.byYear[2027].qbiAfter < -0.5 ? ' and on into 2028' : ' and is used up there') + '. ' +
        'January plan: 2027 QBI after the write-off is ' + fmt(d27) + ', which carries into 2028' +
        (jan.byYear[2028] && jan.byYear[2028].qbiAfter < -0.5 ? ' and beyond' : ' and is used up there') + '.';
      var big = Math.max(-d26, -d27);
      cards.push({
        t: 'Both plans now run until the loss is used',
        d: trail + ' The comparison covers ' + windowName(r) + ' so neither plan loses part of its deduction at the edge of the window.' +
          (big > 313000 ? ' One caveat: a business loss above the §461(l) limit ($313,000 single / $626,000 joint for 2026) is only usable in later years, and this calculator does not model that, so treat the benefit of a loss that large as an upper bound.' : '')
      });
    }
    if (inp.method === 'macrs' || (inp.method === 's179' && !inp.isNew)) {
      cards.push({
        t: '5-year MACRS on all six years',
        d: 'MACRS uses 20%, 32%, 19.2%, 11.52%, 11.52% and 5.76% over six tax years, so the window runs to ' + r.endYear + ' and every remaining percentage is counted for both plans. December plan total deductions ' + fmt(dec.equipTotal) + ', January plan ' + fmt(jan.equipTotal) + ', each on a ' + fmt(inp.price) + ' purchase. Later years are taxed with the 2027 table.'
      });
    }
    cards.push({
      t: 'Time value of money',
      d: 'A December purchase takes the deduction one tax year earlier, so the tax saving arrives with the 2026 return (paid around April 2027) instead of the 2027 return (April 2028). At ' + pct(inp.rate) + ' that timing is worth ' + fmtSigned(r.pvDiff - (jan.totalTax - dec.totalTax)) + ' in present value, net of the January buyer keeping the cash one extra month.'
    });
    if (inp.sameNextYear) {
      cards.push({
        t: 'Bracket creep slightly favors the later year',
        d: '2027 brackets and thresholds are inflation-adjusted (the 24% bracket ends at ' + fmt(inp.status === 'MFJ' ? 416650 : 208325) + ' instead of ' + fmt(inp.status === 'MFJ' ? 403550 : 201775) + '). All else equal, that makes the same deduction slightly cheaper in 2027, so only the §199A and bracket effects decide which year wins.'
      });
    } else {
      cards.push({
        t: '2026 vs 2027 rates',
        d: 'Your 2026 marginal bracket is ' + pct(dec.byYear[2026].marginal) + ' (after the write-off) and your 2027 bracket is ' + pct(jan.byYear[2027].marginal) + '. A higher 2027 rate favors waiting; a lower one favors buying in December.'
      });
    }
    $('#why').innerHTML = cards.map(function (c) {
      return '<div class="whycard"><div class="t">' + esc(c.t) + '</div><div class="d">' + esc(c.d) + '</div></div>';
    }).join('');

    var msg = '';
    if (inp.price > 0) {
      msg = '<strong>Quick check:</strong> a $1,000 write-off in your situation is worth about ' + fmt(r.effectiveRateDec * 1000) + ' (' + pct(r.effectiveRateDec) + ') in December' +
        (r.winner === 'dec' ? ', and the December timing adds ' + fmt(r.diffTotal) + ' over waiting.' : (r.winner === 'jan' ? ', but waiting for 2027 is ' + fmt(Math.abs(r.diffTotal)) + ' better on your numbers.' : ', the same as waiting.'));
    } else {
      msg = 'Enter an equipment cost to compare the two timing options.';
    }
    $('#naiveBox').innerHTML = msg;
  }

  /* ----------------------------------------------------------- outputs */
  function summaryText(r, inp) {
    if (r.error) return '';
    var win = windowName(r);
    var L = [];
    L.push('QBI × 100% Bonus Depreciation · December 2026 vs January 2027');
    L.push('Filing: ' + E.FILING_LABEL[inp.status] + (inp.isSSTB ? ' · SSTB' : ' · qualified business'));
    L.push('Equipment: ' + fmt(inp.price) + ' · ' + (inp.isNew ? 'new' : 'used') + ' · ' + E.METHOD_LABEL[inp.method]);
    L.push('2026 QBI ' + fmt(inp.qbi2026) + ' · other income ' + fmt(inp.other2026) + ' · 2027 QBI ' + fmt(inp.qbi2027));
    L.push('Buy in Dec 2026: federal tax ' + win + ' ' + fmt(r.dec.totalTax) + ' (' + HEAD_YEARS.map(function (y) { return y + ' ' + fmt(r.dec.byYear[y].tax); }).join(' + ') + ')');
    L.push('Buy in Jan 2027: federal tax ' + win + ' ' + fmt(r.jan.totalTax) + ' (' + HEAD_YEARS.map(function (y) { return y + ' ' + fmt(r.jan.byYear[y].tax); }).join(' + ') + ')');
    L.push(r.winner === 'dec' ? 'December 2026 saves ' + fmt(r.diffTotal) + ' more' : (r.winner === 'jan' ? 'January 2027 saves ' + fmt(-r.diffTotal) + ' more' : 'Tax is a tie; PV favors ' + (r.pvDiff >= 0 ? 'December' : 'January')));
    L.push('Effective benefit per $1 of equipment: ' + pct(r.effectiveRateDec) + ' (naive price × bracket = ' + fmt(r.naiveSavings) + ')');
    L.push('Present value @ ' + pct(inp.rate) + ': December advantage ' + fmtSigned(r.pvDiff));
    if (r.endYear > 2028) L.push('Window extended to ' + r.endYear + ' to carry the loss / depreciation tail to the end.');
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
    var title = r.winner === 'dec' ? 'Buy in December 2026: saves ' + fmt(r.diffTotal) + ' more'
      : (r.winner === 'jan' ? 'Wait until January 2027: saves ' + fmt(-r.diffTotal) + ' more' : 'A federal tax tie: timing value decides');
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
      ctx.fillText('federal income tax, ' + windowName(r), x + 30, 362);
      ctx.fillStyle = '#4fd1c5'; ctx.font = '700 19px Arial, sans-serif';
      HEAD_YEARS.forEach(function (y, i) {
        ctx.fillText(y + ': ' + fmt(sim.byYear[y].tax), x + 30, 398 + i * 26);
      });
      ctx.fillStyle = '#93a4bd'; ctx.font = '400 18px Arial, sans-serif';
      ctx.fillText('QBI deduction: ' + HEAD_YEARS.map(function (y) { return fmt(sim.byYear[y].qbiDed); }).join(' / '), x + 30, 488);
      ctx.fillStyle = '#e7eef8'; ctx.font = '700 18px Arial, sans-serif';
      ctx.fillText('Equipment deduction: ' + HEAD_YEARS.map(function (y) { return fmt(sim.byYear[y].equipDed); }).join(' / '), x + 30, 514);
    }
    panel(56, 'Buy in December 2026', r.dec, '#4fd1c5', 'Placed in service Dec 31, 2026');
    panel(620, 'Wait → January 2027', r.jan, '#60a5fa', 'Placed in service Jan 2027');

    ctx.fillStyle = '#93a4bd'; ctx.font = '400 20px Arial, sans-serif';
    ctx.fillText('Effective benefit: ' + pct(r.effectiveRateDec) + ' per $1 of equipment (naive price × bracket = ' + fmt(r.naiveSavings) + ')', 56, 572);
    ctx.fillText('Present value @ ' + pct(inp.rate) + ': December advantage ' + fmtSigned(r.pvDiff) + '  ·  Federal tax estimate only, not tax advice', 56, 604);
    ctx.fillStyle = '#4fd1c5'; ctx.font = '700 19px Arial, sans-serif';
    ctx.fillText('loodatools.com/qbi-bonus-depreciation/', 56, 646);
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

    // 'Different' 2027 outlook starts from the numbers already on screen, so the verdict does not
    // flip the moment the field appears. Once the user edits a 2027 field, their number wins.
    $('#outlook').addEventListener('change', function () {
      if (this.value === 'custom') {
        if (!edited27.qbi) $('#qbi2027').value = $('#qbi2026').value;
        if (!edited27.other) $('#other2027').value = $('#other2026').value;
      }
      recalc();
    });
    $('#qbi2027').addEventListener('input', function () { edited27.qbi = true; });
    $('#other2027').addEventListener('input', function () { edited27.other = true; });

    $$('#calculator input, #calculator select').forEach(function (el) {
      el.addEventListener('input', function () {
        if (el.type === 'text' && MONEY_IDS.indexOf(el.id) >= 0) formatMoneyField(el);
        recalc();
      });
      el.addEventListener('change', function () {
        if (el.type === 'text' && MONEY_IDS.indexOf(el.id) >= 0) {
          if (!/[0-9]/.test(el.value)) el.value = '0';
          formatMoneyField(el);
        }
        recalc();
      });
    });
    $('#resetBtn').addEventListener('click', function () { applyInput(E.defaults()); recalc(); });

    var bar = $('#stickyBar');
    if (bar) {
      bar.addEventListener('click', function () {
        var target = document.getElementById('results');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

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
