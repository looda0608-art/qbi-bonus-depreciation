/* QBI × 100% Bonus Depreciation "December vs January" engine (2026–2027)
 * Pure calculation, no DOM. Runs in the browser (window.QBIEngine) and in Node (module.exports).
 *
 * Sources (verified 2026-12-16):
 *  - 100% bonus depreciation permanent for qualified property acquired & placed in service after 1/19/2025
 *    (OBBBA §70301, IRC §168(k); IRS Notice 2026-11)
 *  - §179: 2026 $2,560,000 / phase-out $4,090,000; 2027 $2,640,000 / $4,230,000 (Rev. Proc. 2025-32 §4.24; 2026-35 §3.26)
 *  - §199A thresholds: 2026 $403,500 MFJ / $201,750 others / $201,775 MFS; phase-in $150,000 MFJ / $75,000 others
 *    2027 $416,600 MFJ / $208,300 others / $208,325 MFS (Rev. Proc. 2025-32 §4.26; 2026-35 §3.28)
 *  - §199A minimum deduction $400 (2026) / $415 (2027) if active QBI ≥ $1,000 / $1,030 (OBBBA §70105)
 *  - Brackets & standard deduction: Rev. Proc. 2025-32 (2026); Rev. Proc. 2026-35 (2027)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QBIEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var INF = Infinity;

  function br(upper, rate, base, start) { return { upper: upper, rate: rate, base: base, start: start }; }

  var CFG = {
    2026: {
      std: { MFJ: 32200, HoH: 24150, Single: 16100, MFS: 16100 },
      brackets: {
        MFJ: [br(24800, 0.10, 0, 0), br(100800, 0.12, 2480, 24800), br(211400, 0.22, 11600, 100800), br(403550, 0.24, 35932, 211400),
              br(512450, 0.32, 82048, 403550), br(768700, 0.35, 116896, 512450), br(INF, 0.37, 206583.5, 768700)],
        Single: [br(12400, 0.10, 0, 0), br(50400, 0.12, 1240, 12400), br(105700, 0.22, 5800, 50400), br(201775, 0.24, 17966, 105700),
                 br(256225, 0.32, 41024, 201775), br(640600, 0.35, 58448, 256225), br(INF, 0.37, 192979.25, 640600)],
        HoH: [br(17700, 0.10, 0, 0), br(67450, 0.12, 1770, 17700), br(105700, 0.22, 7740, 67450), br(201750, 0.24, 16155, 105700),
              br(256200, 0.32, 39207, 201750), br(640600, 0.35, 56631, 256200), br(INF, 0.37, 191171, 640600)],
        MFS: [br(12400, 0.10, 0, 0), br(50400, 0.12, 1240, 12400), br(105700, 0.22, 5800, 50400), br(201775, 0.24, 17966, 105700),
              br(256225, 0.32, 41024, 201775), br(384350, 0.35, 58448, 256225), br(INF, 0.37, 103291, 384350)]
      },
      qbi: { MFJ: { thr: 403500, range: 150000 }, MFS: { thr: 201775, range: 75000 }, Single: { thr: 201750, range: 75000 }, HoH: { thr: 201750, range: 75000 } },
      s179: { cap: 2560000, phaseStart: 4090000, suv: 32000 },
      minDed: 400, minQBI: 1000
    },
    2027: {
      std: { MFJ: 33200, HoH: 24925, Single: 16600, MFS: 16600 },
      brackets: {
        MFJ: [br(25600, 0.10, 0, 0), br(104050, 0.12, 2560, 25600), br(218250, 0.22, 11974, 104050), br(416650, 0.24, 37098, 218250),
              br(529100, 0.32, 84714, 416650), br(793650, 0.35, 120698, 529100), br(INF, 0.37, 213290.5, 793650)],
        Single: [br(12800, 0.10, 0, 0), br(52025, 0.12, 1280, 12800), br(109125, 0.22, 5987, 52025), br(208325, 0.24, 18549, 109125),
                 br(264550, 0.32, 42357, 208325), br(661375, 0.35, 60349, 264550), br(INF, 0.37, 199237.75, 661375)],
        HoH: [br(18250, 0.10, 0, 0), br(69650, 0.12, 1825, 18250), br(109100, 0.22, 7993, 69650), br(208300, 0.24, 16672, 109100),
              br(264550, 0.32, 40480, 208300), br(661350, 0.35, 58480, 264550), br(INF, 0.37, 197360, 661350)],
        MFS: [br(12800, 0.10, 0, 0), br(52025, 0.12, 1280, 12800), br(109125, 0.22, 5987, 52025), br(208325, 0.24, 18549, 109125),
              br(264550, 0.32, 42357, 208325), br(396825, 0.35, 60349, 264550), br(INF, 0.37, 106645.25, 396825)]
      },
      qbi: { MFJ: { thr: 416600, range: 150000 }, MFS: { thr: 208325, range: 75000 }, Single: { thr: 208300, range: 75000 }, HoH: { thr: 208300, range: 75000 } },
      s179: { cap: 2640000, phaseStart: 4230000, suv: 33100 },
      minDed: 415, minQBI: 1030
    }
  };

  var FILING_LABEL = { MFJ: 'Married filing jointly', Single: 'Single', HoH: 'Head of household', MFS: 'Married filing separately' };
  var METHOD_LABEL = {
    bonus: '100% bonus depreciation (§168(k))',
    s179: 'Section 179 expensing',
    macrs: 'Elect out → 5-year MACRS'
  };

  function bracketTax(year, status, taxable) {
    var t = CFG[year].brackets[status];
    if (taxable <= 0) return 0;
    for (var i = 0; i < t.length; i++) {
      if (taxable <= t[i].upper) return t[i].base + (taxable - t[i].start) * t[i].rate;
    }
    return 0;
  }

  function marginalRate(year, status, taxable) {
    var t = CFG[year].brackets[status];
    for (var i = 0; i < t.length; i++) {
      if (taxable <= t[i].upper) return t[i].rate;
    }
    return t[t.length - 1].rate;
  }

  /* §199A deduction.
   * qbi          : qualified business income after the equipment deduction for this business (may be ≤ 0)
   * tiBeforeQBI  : taxable income before the §199A deduction (no net capital gain assumed)
   * wages, ubia  : W-2 wages and UBIA of qualified property of the business (UBIA includes the new equipment once placed in service)
   * isSSTB       : specified service trade or business
   */
  function qbiDeduction(year, status, qbi, tiBeforeQBI, wages, ubia, isSSTB) {
    var c = CFG[year];
    var out = {
      deduction: 0, component: 0, applicablePct: 0, effectiveQBI: 0, wageLimit: 0,
      tentative: 0, cappedByIncome: false, minimumApplied: false, phaseIn: false
    };
    if (!(qbi > 0)) return out;
    var thr = c.qbi[status].thr, range = c.qbi[status].range;
    var ap = 0;
    if (tiBeforeQBI > thr) ap = Math.min(1, (tiBeforeQBI - thr) / range);
    out.applicablePct = ap;
    out.phaseIn = ap > 0 && ap < 1;
    var q = qbi, w = wages, u = ubia;
    if (isSSTB) { var f = 1 - ap; q = q * f; w = w * f; u = u * f; }
    out.effectiveQBI = q;
    if (!(q > 0)) return out;
    var tentative = 0.20 * q;
    out.tentative = tentative;
    var wageLimit = Math.max(0.5 * w, 0.25 * w + 0.025 * u);
    out.wageLimit = wageLimit;
    var component;
    if (ap <= 0 || tentative <= wageLimit) component = tentative;
    else component = tentative - (tentative - wageLimit) * ap;
    out.component = component;
    var cap = 0.20 * Math.max(0, tiBeforeQBI);
    var ded = Math.min(component, cap);
    if (component > cap + 1e-9) out.cappedByIncome = true;
    if (qbi >= c.minQBI && ded < c.minDed) { ded = c.minDed; out.minimumApplied = true; }
    ded = Math.min(ded, Math.max(0, tiBeforeQBI));
    out.deduction = ded;
    return out;
  }

  /* Depreciation / expensing deduction for the placed-in-service year and the next year. */
  function equipSchedule(method, isNew, price, year, businessIncome) {
    var c = CFG[year];
    if (method === 'bonus') {
      if (!isNew) return null;
      return { y0: price, y1: 0, s179: 0, macrs: 0 };
    }
    if (method === 'macrs') {
      // 5-year property, 200% declining balance, half-year convention: 20%, 32%
      return { y0: price * 0.20, y1: price * 0.32, s179: 0, macrs: price * 0.20 };
    }
    if (method === 's179') {
      var cap = Math.max(0, c.s179.cap - Math.max(0, price - c.s179.phaseStart));
      var incomeLimit = Math.max(0, businessIncome);
      var s179 = Math.min(price, cap, incomeLimit);
      var rest = price - s179;
      if (isNew) {
        // the remainder stays eligible for 100% bonus depreciation
        return { y0: price, y1: 0, s179: s179, macrs: 0 };
      }
      // used property: remainder is 5-year MACRS (20% / 32%)
      return { y0: s179 + rest * 0.20, y1: rest * 0.32, s179: s179, macrs: rest * 0.20 };
    }
    return null;
  }

  function taxYear(year, s) {
    var qbiAfter = s.qbiBefore - s.equipDed;
    var tiBefore = Math.max(0, qbiAfter + s.otherIncome - s.dedAmount);
    var q = qbiDeduction(year, s.status, qbiAfter, tiBefore, s.wages, s.ubia, s.isSSTB);
    var taxable = Math.max(0, tiBefore - q.deduction);
    var tax = bracketTax(year, s.status, taxable);
    return {
      year: year, qbiBefore: s.qbiBefore, equipDed: s.equipDed, qbiAfter: qbiAfter,
      otherIncome: s.otherIncome, dedAmount: s.dedAmount, tiBefore: tiBefore,
      qbiDed: q.deduction, qbiDetail: q, taxable: taxable, tax: tax,
      marginal: marginalRate(year, s.status, taxable), ubia: s.ubia, wages: s.wages
    };
  }

  /* Run one timing scenario: 'dec' (placed in service Dec 2026) or 'jan' (placed in service Jan 2027). */
  function runScenario(scn, inp) {
    var isDec = scn === 'dec';
    var year = isDec ? 2026 : 2027;
    var price = inp.price;
    var baseFor179 = isDec ? inp.qbi2026 : inp.qbi2027;
    var sched = equipSchedule(inp.method, inp.isNew, price, year, baseFor179);
    if (!sched) return null;
    var ded2026 = isDec ? sched.y0 : 0;
    var ded2027 = isDec ? sched.y1 : sched.y0;

    var y26 = taxYear(2026, {
      status: inp.status, isSSTB: inp.isSSTB, qbiBefore: inp.qbi2026, otherIncome: inp.other2026,
      dedAmount: inp.ded2026, wages: inp.wages, ubia: inp.ubia + (isDec ? price : 0), equipDed: ded2026
    });
    var carry = Math.min(0, y26.qbiAfter); // negative QBI carries forward
    var y27 = taxYear(2027, {
      status: inp.status, isSSTB: inp.isSSTB, qbiBefore: inp.qbi2027 + carry, otherIncome: inp.other2027,
      dedAmount: inp.ded2027, wages: inp.wages, ubia: inp.ubia + price, equipDed: ded2027
    });
    var totalTax = y26.tax + y27.tax;
    var schedUsed = isDec ? { y2026: sched.y0, y2027: sched.y1 } : { y2026: 0, y2027: sched.y0 };
    return {
      scenario: scn, year2026: y26, year2027: y27, totalTax: totalTax,
      equip2026: schedUsed.y2026, equip2027: schedUsed.y2027,
      s179Used: sched.s179, carryForward: carry < 0 ? carry : 0
    };
  }

  function baseline(inp) {
    var y26 = taxYear(2026, {
      status: inp.status, isSSTB: inp.isSSTB, qbiBefore: inp.qbi2026, otherIncome: inp.other2026,
      dedAmount: inp.ded2026, wages: inp.wages, ubia: inp.ubia, equipDed: 0
    });
    var y27 = taxYear(2027, {
      status: inp.status, isSSTB: inp.isSSTB, qbiBefore: inp.qbi2027, otherIncome: inp.other2027,
      dedAmount: inp.ded2027, wages: inp.wages, ubia: inp.ubia, equipDed: 0
    });
    return { year2026: y26, year2027: y27, totalTax: y26.tax + y27.tax };
  }

  function presentValue(tax2026, tax2027, rate, price, isDec, includeCashTiming) {
    // Valuation date: Dec 31, 2026. 2026 tax paid ~Apr 15, 2027 (3.5 months); 2027 tax ~Apr 15, 2028 (15.5 months).
    var r = Math.max(0, rate);
    var pv = tax2026 / Math.pow(1 + r, 3.5 / 12) + tax2027 / Math.pow(1 + r, 15.5 / 12);
    if (includeCashTiming && isDec) {
      // buying in Jan 2027 keeps the purchase price one extra month (valued at Dec 31, 2026)
      return pv + price - price / Math.pow(1 + r, 1 / 12);
    }
    return pv;
  }

  function compare(inp) {
    var dec = runScenario('dec', inp);
    var jan = runScenario('jan', inp);
    var base = baseline(inp);
    if (!dec || !jan) return { error: 'bonus_requires_new' };
    var diff = jan.totalTax - dec.totalTax; // positive → December is cheaper
    var winner = Math.abs(diff) < 0.5 ? 'tie' : (diff > 0 ? 'dec' : 'jan');
    var r = Math.max(0, inp.rate || 0);
    var pvDec = presentValue(dec.year2026.tax, dec.year2027.tax, r, inp.price, true, true);
    var pvJan = presentValue(jan.year2026.tax, jan.year2027.tax, r, inp.price, false, true);
    var pvDiff = pvJan - pvDec; // positive → Dec better in PV

    var baseMarginal2026 = base.year2026.marginal;
    var naive = inp.price * baseMarginal2026; // ignoring §199A: price × 2026 marginal bracket
    var benefitDec = base.totalTax - dec.totalTax;
    var benefitJan = base.totalTax - jan.totalTax;

    return {
      inp: inp, dec: dec, jan: jan, base: base,
      diffTotal: diff, winner: winner,
      pvDec: pvDec, pvJan: pvJan, pvDiff: pvDiff,
      naiveSavings: naive, benefitDec: benefitDec, benefitJan: benefitJan,
      effectiveRateDec: inp.price > 0 ? benefitDec / inp.price : 0,
      effectiveRateJan: inp.price > 0 ? benefitJan / inp.price : 0,
      savingsVsNaiveDec: naive - benefitDec
    };
  }

  function defaults() {
    return {
      status: 'MFJ', isSSTB: false,
      qbi2026: 350000, other2026: 0, useStd: true, itemized2026: 30000, itemized2027: 31000,
      wages: 80000, ubia: 50000,
      sameNextYear: true, qbi2027: 350000, other2027: 0,
      price: 120000, isNew: true, method: 'bonus', rate: 5
    };
  }

  function finalize(inp) {
    var o = {};
    for (var k in inp) o[k] = inp[k];
    o.isSSTB = !!inp.isSSTB;
    o.isNew = !!inp.isNew;
    o.useStd = !!inp.useStd;
    o.sameNextYear = !!inp.sameNextYear;
    ['qbi2026', 'other2026', 'itemized2026', 'itemized2027', 'wages', 'ubia', 'qbi2027', 'other2027', 'price', 'rate'].forEach(function (k) {
      o[k] = Number(inp[k]);
      if (!isFinite(o[k])) o[k] = 0;
    });
    o.rate = o.rate / 100;
    if (o.sameNextYear) { o.qbi2027 = o.qbi2026; o.other2027 = o.other2026; }
    if (o.useStd) {
      o.ded2026 = CFG[2026].std[o.status];
      o.ded2027 = CFG[2027].std[o.status];
    } else {
      o.ded2026 = o.itemized2026;
      o.ded2027 = o.itemized2027;
    }
    return o;
  }

  return {
    CFG: CFG, FILING_LABEL: FILING_LABEL, METHOD_LABEL: METHOD_LABEL,
    bracketTax: bracketTax, marginalRate: marginalRate, qbiDeduction: qbiDeduction,
    equipSchedule: equipSchedule, taxYear: taxYear, runScenario: runScenario,
    baseline: baseline, compare: compare, defaults: defaults, finalize: finalize
  };
});
