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
  // 두루누리 사회보험료 지원 2026 — 근로복지공단 두루누리 누리집 '2026년 달라지는 두루누리' (2026-12-05 확인)
  // 10명 미만 사업장, 월평균보수 270만 원 미만, 직전 1년 고용보험·국민연금 취득 이력 없는 신규가입자.
  // 근로자 부담 고용보험·국민연금의 80%, 230만~270만 원 미만은 230만 원 기준(근로자 월 최대 고용 16,560 / 연금 87,400).
  durunuri: { 2026: { payUnder: 2700000, capBase: 2300000, ratio: 0.8 } },
  // 가입 제외 나이 — 국민연금법 제8조①(18세 이상 60세 미만 당연가입), 고용보험법 제10조②(65세 이후 새로 고용 시 실업급여 제외)
  insuranceAge: { pensionUntil: 60, employmentFrom: 65 },
  // 주택 중개보수 상한요율 — 공인중개사법 시행규칙 제20조·별표 1 (시행 2026.8.28 판, 2026-12-05 law.go.kr 확인)
  // [미만 금액, 상한요율, 한도액(없으면 0)]. 거래금액: 월세는 보증금 + 월세×100, 5천만 원 미만이면 ×70 (제20조⑤1).
  brokerHousing: {
    sale: [[50e6, 0.006, 250000], [200e6, 0.005, 800000], [900e6, 0.004, 0], [1200e6, 0.005, 0], [1500e6, 0.006, 0], [Infinity, 0.007, 0]],
    rent: [[50e6, 0.005, 200000], [100e6, 0.004, 300000], [600e6, 0.003, 0], [1200e6, 0.004, 0], [1500e6, 0.005, 0], [Infinity, 0.006, 0]],
    rentMul: 100, rentMulSmall: 70, smallUnder: 50e6,
  },
  // 평 — 법정 계량 단위는 ㎡. 관례상 1평 = 6자×6자, 1자 = 10/33 m → 400/121 ㎡ (약 3.3058㎡)
  pyeong: 400 / 121,
};

// 소수 계산 오차(예: 307.3*600 = 184379.99999…)로 1원이 덜 나오지 않게 0.001 단위로 먼저 반올림한 뒤 버린다.
const clean = (n) => Math.round(n * 1000) / 1000;
const floor10 = (n) => Math.floor(clean(n) / 10) * 10;
const won = (n) => Math.floor(clean(n));

/** 4대보험 근로자 부담. pay: 월 급여(비과세 제외, 원) */
// opt: { noPension: 국민연금 미가입(60세 이상 등), noEmployment: 고용보험 실업급여 제외(65세 이후 고용 등),
//        durunuri: 두루누리 신규가입 지원 대상 } — 지원액은 보험료에서 뺀 값으로 보여준다.
export function fourInsurance(pay, year = 2026, opt = {}) {
  const r = RATES.insurance[year];
  const p = Math.max(0, Number(pay) || 0);
  const base = Math.min(Math.max(Math.floor(p / 1000) * 1000, r.pensionMin), r.pensionMax);
  const fullPension = p > 0 ? floor10(base * r.pension / 2) : 0;
  const fullEmployment = floor10(p * r.employment);
  const pension0 = opt.noPension ? 0 : fullPension;
  const employment0 = opt.noEmployment ? 0 : fullEmployment;
  const health = floor10(p * r.health / 2);
  const ltc = floor10(health * (r.ltc / r.health));
  // 두루누리: 해당 연도 기준이 있고 월 보수가 기준 미만일 때만
  const d = RATES.durunuri[year];
  let durunuri = "off", supPension = 0, supEmployment = 0;
  if (opt.durunuri) {
    if (!d) durunuri = "noRule";
    else if (p <= 0 || p >= d.payUnder) durunuri = "over";
    else {
      durunuri = "on";
      const capBase = Math.min(base, d.capBase), capPay = Math.min(p, d.capBase);
      supPension = pension0 ? Math.min(pension0, floor10(capBase * r.pension / 2 * d.ratio)) : 0;
      supEmployment = employment0 ? Math.min(employment0, floor10(capPay * r.employment * d.ratio)) : 0;
    }
  }
  const pension = pension0 - supPension, employment = employment0 - supEmployment;
  const total = pension + health + ltc + employment;
  return { pension, health, ltc, employment, total, pensionBase: p > 0 && !opt.noPension ? base : 0, net: p - total,
           durunuri, support: supPension + supEmployment, supPension, supEmployment };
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

// ── 나이·띠 (민법 제158조: 출생일을 산입해 만 나이로 계산, 2026-12-05 law.go.kr 확인) ──
const GAN = ["갑", "을", "병", "정", "무", "기", "경", "신", "임", "계"];
const JI = ["자", "축", "인", "묘", "진", "사", "오", "미", "신", "유", "술", "해"];
const TTI = ["쥐", "소", "호랑이", "토끼", "용", "뱀", "말", "양", "원숭이", "닭", "개", "돼지"];
/** 출생 연도의 띠(양력 연도 기준). 설날·입춘 전 출생은 앞 해 띠로 보기도 한다. */
export function zodiac(year) {
  const y = Number(year);
  const g = ((y - 4) % 10 + 10) % 10, j = ((y - 4) % 12 + 12) % 12;
  return { animal: TTI[j], ganji: GAN[g] + JI[j] };
}
// 그 해의 생일. 2월 29일생은 평년엔 3월 1일로 본다.
function birthdayIn(y, m, d) {
  if (m === 1 && d === 29 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) return new Date(Date.UTC(y, 2, 1));
  return new Date(Date.UTC(y, m, d));
}
/** 만 나이·연 나이·세는 나이·띠·다음 생일 */
export function ageInfo(birth, asOf) {
  const b = parseDate(birth), e = parseDate(asOf);
  if (!b || !e || e < b) return { ok: false, reason: "날짜를 확인해 주세요." };
  const by = b.getUTCFullYear(), bm = b.getUTCMonth(), bd = b.getUTCDate(), ey = e.getUTCFullYear();
  const thisBday = birthdayIn(ey, bm, bd);
  const age = ey - by - (e < thisBday ? 1 : 0);
  let months = (ey - by) * 12 + (e.getUTCMonth() - bm) - (e.getUTCDate() < bd ? 1 : 0);
  const next = e <= thisBday ? thisBday : birthdayIn(ey + 1, bm, bd);
  const z = zodiac(by);
  return { ok: true, age, months: Math.max(0, months), yearAge: ey - by, koreanAge: ey - by + 1,
           animal: z.animal, ganji: z.ganji, earlyYear: bm <= 1,
           prevAnimal: zodiac(by - 1).animal,
           isBirthday: dayDiff(e, thisBday) === 0, daysToBirthday: dayDiff(e, next),
           nextBirthday: next.toISOString().slice(0, 10), nextAge: next.getUTCFullYear() - by,
           livedDays: dayDiff(b, e) + 1 };
}

// ── 3차 (2026-12-05) ──
/** 주택 중개보수 상한(한쪽이 내는 최대). kind: "sale" 매매·교환 | "rent" 전세·월세 */
export function brokerFee(kind, price, monthly = 0) {
  const B = RATES.brokerHousing;
  const p = Math.max(0, Number(price) || 0), m = Math.max(0, Number(monthly) || 0);
  let amount = p;
  if (kind === "rent" && m > 0) {
    amount = p + m * B.rentMul;
    if (amount < B.smallUnder) amount = p + m * B.rentMulSmall;
  }
  const table = kind === "rent" ? B.rent : B.sale;
  const i = table.findIndex((r) => amount < r[0]);
  const [, rate, cap] = table[i];
  const raw = won(amount * rate);
  const fee = cap ? Math.min(raw, cap) : raw;
  return { amount, rate, cap, fee, capped: !!cap && raw > cap, vat: won(fee * 0.1), withVat: fee + won(fee * 0.1), tier: i };
}
/** 평 ↔ ㎡ */
export function pyeongToSqm(p) { return Math.round((Number(p) || 0) * RATES.pyeong * 100) / 100; }
export function sqmToPyeong(m) { return Math.round((Number(m) || 0) / RATES.pyeong * 100) / 100; }
/** D-day: 기준일→목표일. 남은 날(D-n), 지난 날(D+n), 기념일 방식(시작일=1일째) */
export function dday(base, target) {
  const b = parseDate(base), t = parseDate(target);
  if (!b || !t) return { ok: false, reason: "날짜를 확인해 주세요." };
  const diff = dayDiff(b, t);
  return { ok: true, diff, label: diff > 0 ? "D-" + diff : diff < 0 ? "D+" + (-diff) : "D-DAY",
           countDay: diff <= 0 ? -diff + 1 : 0, weeks: Math.floor(Math.abs(diff) / 7), restDays: Math.abs(diff) % 7 };
}
/** 시작일 기준 N일째 되는 날 (시작일 = 1일째) */
export function nthDay(start, n) {
  const s = parseDate(start);
  if (!s) return null;
  const d = new Date(s); d.setUTCDate(d.getUTCDate() + Number(n) - 1);
  return d.toISOString().slice(0, 10);
}
/** 할인가: 정가, 할인율(%) → 할인액·할인가. 추가 할인율이 있으면 할인가에 다시 적용 */
export function discount(price, pct, extraPct = 0) {
  const p = Math.max(0, Number(price) || 0);
  const a = won(p * (1 - (Number(pct) || 0) / 100));
  const b = won(a * (1 - (Number(extraPct) || 0) / 100));
  return { first: a, final: b, saved: p - b, totalPct: p ? Math.round((p - b) / p * 10000) / 100 : 0 };
}
/** 정가와 판매가로 할인율 */
export function discountRate(price, sale) {
  const p = Number(price) || 0, s = Number(sale) || 0;
  return p > 0 ? Math.round((p - s) / p * 10000) / 100 : 0;
}
