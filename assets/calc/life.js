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

export const fmt = (n) => Math.round(Number(n) || 0).toLocaleString("ko-KR");
