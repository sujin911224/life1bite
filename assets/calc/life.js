// 생활한입 계산기 공통 로직 (DOM 없음, 순수 함수). 숫자 기준은 RATES 에만 둔다.
// 기준을 바꿀 때는 값·기준 연도·출처·확인 날짜를 함께 고치고 tests/tools/index.html 을 다시 돌린다.

export const RATES = {
  checked: "2026-12-05",
  // 4대보험 (근로자 부담)
  insurance: {
    2026: {
      pension: 0.095,          // 국민연금 9.5% (근로자 4.75%) — 2025년 연금개혁, 2026.1 시행
      pensionMin: 410000,      // 기준소득월액 하한 (2026.7~2027.6)
      pensionMax: 6590000,     // 기준소득월액 상한 (2026.7~2027.6)
      health: 0.0719,          // 건강보험 7.19% (근로자 3.595%)
      ltc: 0.009448,           // 장기요양 소득 대비 0.9448% (건강보험료 대비 약 13.14%)
      employment: 0.009,       // 고용보험(실업급여) 근로자 0.9%
      note: "2026년 기준",
    },
    2027: {
      pension: 0.10,           // 국민연금 10.0% — 매년 0.5%p 인상 일정(2033년 13%)
      pensionMin: 410000,      // 2027.6 까지 같은 상·하한 (7월에 다시 조정)
      pensionMax: 6590000,
      health: 0.0719,          // 2027 건강보험료율 동결 (2026.9.8 건정심)
      ltc: 0.009994,           // 2027 장기요양 0.9994% (2026.10.30 장기요양위원회)
      employment: 0.009,       // 2027 고용보험 요율 변경 발표 확인 전 — 2026 값 유지
      note: "2027년 1월 적용 예정 기준 (고용보험은 2026년 값)",
    },
  },
  minimumWage: { 2026: 10320, 2027: 10700 },
  // 주택용 전력(저압) — 한전 전기요금표(2023.11.9 시행 이후 주택용 단가 변동 없음)
  electricity: {
    basic: [910, 1600, 7300],             // 원/호
    energy: [120.0, 214.6, 307.3],        // 원/kWh
    tiersOther: [200, 400],               // 기타 계절 구간 경계
    tiersSummer: [300, 450],              // 하계(7~8월) 구간 경계
    superUser: { over: 1000, price: 736.2, months: [7, 8, 12, 1, 2] },
    climate: 9.0,                          // 기후환경요금 원/kWh
    fuel: 5.0,                             // 연료비조정요금 원/kWh (분기마다 바뀔 수 있음)
    vat: 0.10,
    fund: 0.027,                           // 전력산업기반기금 2.7% (2025.7~)
  },
  // 이자소득 원천징수 — 소득세법 제129조①1호라목 14%, 지방세법 제103조의13① 소득세의 10%(=1.4%),
  // 끝수: 국고금 관리법 제47조 10원 미만 버림. (2026-12-05 law.go.kr 확인)
  interestTax: { income: 0.14, localOfIncome: 0.10 },
  // 연차 유급휴가 — 근로기준법 제60조 ①15일 ②1년 미만 1개월 개근 시 1일 ④3년 이상 매 2년 1일 가산, 한도 25일
  annualLeave: { base: 15, max: 25, firstYearMax: 11 },
};

// 소수 계산 오차(예: 307.3*600 = 184379.99999…)로 1원이 덜 나오지 않게 0.001 단위로 먼저 반올림한 뒤 버린다.
const clean = (n) => Math.round(n * 1000) / 1000;
const floor10 = (n) => Math.floor(clean(n) / 10) * 10;
const won = (n) => Math.floor(clean(n));

/** 4대보험 근로자 부담. pay: 월 급여(비과세 제외, 원) */
export function fourInsurance(pay, year = 2026) {
  const r = RATES.insurance[year];
  const p = Math.max(0, Number(pay) || 0);
  const base = Math.min(Math.max(Math.floor(p / 1000) * 1000, r.pensionMin), r.pensionMax);
  const pension = p > 0 ? floor10(base * r.pension / 2) : 0;
  const health = floor10(p * r.health / 2);
  const ltc = floor10(health * (r.ltc / r.health));
  const employment = floor10(p * r.employment);
  const total = pension + health + ltc + employment;
  return { pension, health, ltc, employment, total, pensionBase: p > 0 ? base : 0, net: p - total };
}

/** 주휴수당. wage: 시급, hours: 1주 소정근로시간 */
export function weeklyHolidayPay(wage, hours) {
  const w = Math.max(0, Number(wage) || 0);
  const h = Math.max(0, Number(hours) || 0);
  if (h < 15) return { eligible: false, hours: 0, weekly: 0, monthly: 0 };
  const holidayHours = Math.min(h, 40) / 40 * 8;
  const weekly = won(holidayHours * w);
  const monthly = won(weekly * 365 / 7 / 12);
  return { eligible: true, hours: holidayHours, weekly, monthly };
}

/** 시급 ↔ 월급. 월 환산 시간 = (주 근로 + 주휴) × 365/7/12 를 반올림 (주 40시간이면 209시간) */
export function monthlyHours(hoursPerWeek) {
  const h = Math.max(0, Number(hoursPerWeek) || 0);
  const holiday = h >= 15 ? Math.min(h, 40) / 40 * 8 : 0;
  return Math.round((h + holiday) * 365 / 7 / 12);
}
export function hourlyToMonthly(wage, hoursPerWeek = 40) {
  const mh = monthlyHours(hoursPerWeek);
  return { hours: mh, monthly: won((Number(wage) || 0) * mh) };
}
export function monthlyToHourly(monthly, hoursPerWeek = 40) {
  const mh = monthlyHours(hoursPerWeek);
  return { hours: mh, hourly: mh ? won((Number(monthly) || 0) / mh) : 0 };
}

function dayDiff(a, b) { return Math.round((b - a) / 86400000); }
function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
}

/**
 * 퇴직금. start: 입사일, end: 퇴직일(마지막 근무일 다음 날), 'YYYY-MM-DD'.
 * pay3: 퇴직 전 3개월 임금 총액, bonusYear: 직전 1년 상여금, leaveYear: 직전 1년 연차수당
 */
export function severancePay(start, end, pay3, bonusYear = 0, leaveYear = 0) {
  const s = parseDate(start), e = parseDate(end);
  if (!s || !e || e <= s) return { ok: false, reason: "날짜를 확인해 주세요." };
  const days = dayDiff(s, e);
  const before = new Date(e); before.setUTCMonth(before.getUTCMonth() - 3);
  const days3 = dayDiff(before, e);
  const wage3 = (Number(pay3) || 0) + (Number(bonusYear) || 0) * 3 / 12 + (Number(leaveYear) || 0) * 3 / 12;
  const avgDaily = wage3 / days3;
  const amount = won(avgDaily * 30 * days / 365);
  return { ok: true, eligible: days >= 365, days, days3, avgDaily: Math.round(avgDaily * 100) / 100, amount };
}

/** 주택용 저압 전기요금. kwh: 월 사용량, month: 1~12 */
export function electricityBill(kwh, month, opts = {}) {
  const E = RATES.electricity;
  const k = Math.max(0, Math.floor(Number(kwh) || 0));
  const m = Number(month) || 1;
  const summer = m === 7 || m === 8;
  const [t1, t2] = summer ? E.tiersSummer : E.tiersOther;
  const tier = k <= t1 ? 0 : k <= t2 ? 1 : 2;
  const basic = E.basic[tier];
  const u1 = Math.min(k, t1), u2 = Math.min(Math.max(k - t1, 0), t2 - t1), u3 = Math.max(k - t2, 0);
  let energy = u1 * E.energy[0] + u2 * E.energy[1];
  const su = E.superUser;
  if (su.months.includes(m) && k > su.over) {
    energy += (su.over - t2) * E.energy[2] + (k - su.over) * su.price;
  } else {
    energy += u3 * E.energy[2];
  }
  energy = won(energy);
  const climate = won(k * (opts.climate ?? E.climate));
  const fuel = won(k * (opts.fuel ?? E.fuel));
  const subtotal = basic + energy + climate + fuel;
  const vat = Math.round(subtotal * E.vat);
  const fund = floor10(subtotal * E.fund);
  const total = floor10(subtotal + vat + fund);
  return { kwh: k, summer, tier: tier + 1, basic, energy, climate, fuel, subtotal, vat, fund, total };
}

/** 가전 하나가 늘린 전기요금. watt: 소비전력(W), hours: 하루 사용 시간, days: 한 달 사용 일수,
 *  baseKwh: 그 가전 없이 우리 집 한 달 사용량, month: 1~12. 누진제라서 "늘어난 청구액" 으로 본다. */
export function applianceCost(watt, hours, days, baseKwh, month) {
  const w = Math.max(0, Number(watt) || 0), h = Math.min(24, Math.max(0, Number(hours) || 0));
  const d = Math.min(31, Math.max(0, Number(days) || 0));
  const add = Math.round(w * h * d / 1000 * 10) / 10;              // kWh, 0.1 단위
  const base = Math.max(0, Math.floor(Number(baseKwh) || 0));
  const before = electricityBill(base, month);
  const after = electricityBill(base + Math.round(add), month);
  return { addKwh: add, before: before.total, after: after.total, extra: after.total - before.total,
           tierBefore: before.tier, tierAfter: after.tier };
}

/** 이자소득세(원천징수). taxType: 'normal'(15.4%) | 'free'(비과세) */
export function interestTax(interest, taxType = "normal") {
  const i = Math.max(0, Math.floor(clean(Number(interest) || 0)));
  if (taxType === "free") return { income: 0, local: 0, total: 0, net: i };
  const T = RATES.interestTax;
  const income = floor10(i * T.income);
  const local = floor10(income * T.localOfIncome);
  return { income, local, total: income + local, net: i - income - local };
}

/** 정기예금. principal: 맡긴 돈, ratePct: 연 이율(%), months: 기간(개월), compound: 월복리 여부 */
export function depositInterest(principal, ratePct, months, compound = false, taxType = "normal") {
  const P = Math.max(0, Number(principal) || 0), r = Math.max(0, Number(ratePct) || 0) / 100;
  const n = Math.max(0, Math.floor(Number(months) || 0));
  const interest = Math.floor(clean(compound ? P * (Math.pow(1 + r / 12, n) - 1) : P * r * n / 12));
  const tax = interestTax(interest, taxType);
  return { principal: P, interest, ...tax, receive: P + tax.net };
}

/** 정기적금. monthly: 매달 넣는 돈, 매달 같은 날 넣는다고 본다. 단리: 각 회차 돈이 남은 개월만큼 이자 */
export function savingsInterest(monthly, ratePct, months, compound = false, taxType = "normal") {
  const M = Math.max(0, Number(monthly) || 0), r = Math.max(0, Number(ratePct) || 0) / 100;
  const n = Math.max(0, Math.floor(Number(months) || 0));
  let raw = 0;
  if (compound) { for (let k = 1; k <= n; k++) raw += M * (Math.pow(1 + r / 12, k) - 1); }
  else raw = M * (r / 12) * n * (n + 1) / 2;
  const interest = Math.floor(clean(raw));
  const tax = interestTax(interest, taxType);
  const principal = M * n;
  return { principal, interest, ...tax, receive: principal + tax.net };
}

/** 대출 상환. method: 'equal'(원리금균등) | 'principal'(원금균등) | 'bullet'(만기일시). 매달 이자 = 남은 원금 × 연이율/12, 원 단위 반올림 */
export function loanSchedule(amount, ratePct, months, method = "equal") {
  const P = Math.max(0, Math.round(Number(amount) || 0)), r = Math.max(0, Number(ratePct) || 0) / 100 / 12;
  const n = Math.max(0, Math.floor(Number(months) || 0));
  const rows = [];
  if (!P || !n) return { rows, first: 0, last: 0, totalInterest: 0, totalPay: 0 };
  let bal = P;
  const fixed = r ? P * r / (1 - Math.pow(1 + r, -n)) : P / n;
  for (let k = 1; k <= n; k++) {
    const interest = Math.round(clean(bal * r));
    let principal;
    if (method === "bullet") principal = k === n ? bal : 0;
    else if (method === "principal") principal = k === n ? bal : Math.round(P / n);
    else principal = k === n ? bal : Math.round(clean(fixed)) - interest;
    bal -= principal;
    rows.push({ k, pay: principal + interest, principal, interest, balance: bal });
  }
  const totalInterest = rows.reduce((s, x) => s + x.interest, 0);
  return { rows, first: rows[0].pay, last: rows[n - 1].pay, totalInterest, totalPay: P + totalInterest };
}

/** 연차 개수 (5명 이상 사업장, 매달 개근·매년 80% 이상 출근 가정). start: 입사일, asOf: 기준일 'YYYY-MM-DD' */
export function annualLeave(start, asOf) {
  const s = parseDate(start), e = parseDate(asOf);
  if (!s || !e || e < s) return { ok: false, reason: "날짜를 확인해 주세요." };
  const A = RATES.annualLeave;
  let months = (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth());
  if (e.getUTCDate() < s.getUTCDate()) months -= 1;
  const years = Math.floor(months / 12);
  const forYears = (y) => y < 1 ? 0 : Math.min(A.max, A.base + Math.floor((y - 1) / 2));
  let now, kind;
  if (years < 1) { now = Math.min(months, A.firstYearMax); kind = "monthly"; }
  else { now = forYears(years); kind = "yearly"; }
  const next = new Date(s); next.setUTCFullYear(s.getUTCFullYear() + years + 1);
  const table = [];
  for (let y = 1; y <= 21; y++) table.push({ year: y, days: forYears(y) });
  return { ok: true, months, years, now, kind, nextDate: next.toISOString().slice(0, 10), nextDays: forYears(years + 1), table };
}

export const fmt = (n) =>Math.round(Number(n) || 0).toLocaleString("ko-KR");
