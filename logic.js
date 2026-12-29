// 계산만 담당 (화면과 분리)
const POINTS = { "A+": 4.5, A0: 4, "B+": 3.5, B0: 3, "C+": 2.5, C0: 2, "D+": 1.5, D0: 1, F: 0 };
const GE = ["언어와 철학", "예술과 디자인", "과학과 컴퓨터", "사회와 경제", "법과 생활", "역사와 문화", "제2외국어와 한문"];
const CATS = ["전공필수", "전공선택", "전공기초", "교양필수", "특성화교양", ...GE, "일반교양", "일반선택"];
// 2026 교과과정 책자 기준: 디자인경영전공 전공필수와 편성 학기
const REQUIRED = ["경제학원론", "디자인론", "기업과경영", "인간공학", "기업법"];
const TERMS = { 경제학원론: "1학년 1학기", 디자인론: "1학년 1학기", 기업과경영: "1학년 2학기", 인간공학: "2학년 1학기", 기업법: "3학년 2학기" };
// SW·데이터활용역량인증 교과목 (381801 E-비지니스는 디자인경영 심화 대체인정)
const SW_CODES = {
  심화: ["012316", "012317", "012315", "002653", "002654", "002658", "101810", "002580", "012305", "012313", "012306", "381801"],
  기초: ["002534", "002579", "002618", "012208", "004176", "002682", "002822"],
  소양: ["008754", "961823", "002641"],
};
const swOf = (c) => c.sw || Object.keys(SW_CODES).find((k) => SW_CODES[k].includes(String(c.code || "").split("-")[0])) || "";
// 상위 모듈 과목은 남으면 아래 모듈을 채운다
function swFill(list) {
  const n = (k) => list.filter((c) => swOf(c) === k).length;
  const high = Math.min(1, n("심화"));
  const mid = n("기초") + n("심화") - high;
  const low = n("소양") + mid - Math.min(1, mid);
  return { 심화: high, 기초: Math.min(1, mid), 소양: Math.min(1, low) };
}
const LIBERAL = ["교양필수", "특성화교양", "일반교양", ...GE];

function graduation(courses) {
  const done = courses.filter((c) => c.grade && c.grade !== "F");
  const planned = courses.filter((c) => !c.grade);
  const sum = (list, f) => list.filter(f).reduce((s, c) => s + c.credits, 0);
  const total = (list) => sum(list, (c) => !LIBERAL.includes(c.cat)) + Math.min(50, sum(list, (c) => LIBERAL.includes(c.cat)));
  const both = [...done, ...planned];
  const row = (label, need, f, unit = "학점") => {
    const count = (l) => (unit === "학점" ? sum(l, f) : l.filter(f).length);
    return { label, need, unit, done: count(done), planned: count(planned) };
  };
  const rows = [
    { label: "총 졸업학점", need: 132, unit: "학점", done: total(done), planned: total(both) - total(done) },
    row("전공 (필수+선택)", 50, (c) => c.cat === "전공필수" || c.cat === "전공선택"),
    row("전공기초영어", 2, (c) => c.cat === "전공기초"),
    row("교양필수", 2, (c) => c.cat === "교양필수", "과목"),
    row("특성화교양", 1, (c) => c.cat === "특성화교양", "과목"),
    ...["소양", "기초", "심화"].map((k) => ({ label: `SW·데이터 ${k}모듈`, need: 1, unit: "과목", done: swFill(done)[k], planned: swFill(both)[k] - swFill(done)[k] })),
    row("졸업논문", 1, (c) => c.name === "졸업논문", "과목"),
  ];
  const has = (list, f) => list.some(f);
  const state = (f) => (has(done, f) ? "done" : has(planned, f) ? "planned" : "none");
  const required = REQUIRED.map((n) => ({ name: n, state: state((c) => c.name === n), term: TERMS[n] }));
  const areas = GE.map((a) => ({ name: a, must: a === "예술과 디자인" || a === "제2외국어와 한문", state: state((c) => c.cat === a) }));
  return { rows, required, areas };
}

function gpa(list) {
  const g = list.filter((c) => c.grade in POINTS);
  const cr = g.reduce((s, c) => s + c.credits, 0);
  return cr ? g.reduce((s, c) => s + POINTS[c.grade] * c.credits, 0) / cr : null;
}

// 표준정규 누적분포 (근사)
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const p = 0.39894228 * Math.exp((-z * z) / 2) * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
const num = (v) => (v === "" || v == null || isNaN(+v) ? null : +v);

// items: {pct, score, max, avg, std, rank}
function estimate(items, enrolled, totalRank, dist) {
  const scored = items.filter((i) => num(i.score) != null && num(i.max) > 0);
  const entered = scored.reduce((s, i) => s + +i.pct, 0);
  const earned = scored.reduce((s, i) => s + (i.pct * i.score) / i.max, 0);
  const out = { entered, earned, score: entered ? (earned / entered) * 100 : null, top: null, basis: "", grades: null };
  const N = num(enrolled), R = num(totalRank);
  const clamp = (x) => Math.min(1, Math.max(0, x));
  // 표준편차가 없어도 '상위 40%·80% 점수'가 있으면 정규분포로 거꾸로 구한다 (z = 0.2533, -0.8416)
  const spread = (i) => {
    const hi = num(i.q40), lo = num(i.q80);
    if (num(i.std) > 0 || !(hi > lo)) return i;
    const std = (hi - lo) / (0.2533 + 0.8416);
    return { ...i, std, avg: num(i.avg) ?? hi - 0.2533 * std };
  };
  const stat = scored.map(spread).filter((i) => num(i.avg) != null && num(i.std) > 0);
  const ranked = scored.filter((i) => num(i.rank) > 0);
  const weight = (l) => l.reduce((s, i) => s + +i.pct, 0);
  if (N > 0 && R > 0) {
    out.top = [clamp(R / N), clamp(R / N)];
    out.basis = "입력한 전체 석차";
  } else if (weight(stat) > 0) {
    let diff = 0, sq = 0, lin = 0;
    stat.forEach((i) => {
      diff += (i.pct * (i.score - i.avg)) / i.max;
      const s = (i.pct * i.std) / i.max;
      sq += s * s; lin += s;
    });
    // 항목 간 상관을 모르므로 0(독립)~1(완전 상관) 범위로 잡고 ±5%p 여유
    const t = [1 - phi(diff / Math.sqrt(sq)), 1 - phi(diff / lin)].sort((a, b) => a - b);
    out.top = [clamp(t[0] - 0.05), clamp(t[1] + 0.05)];
    out.basis = `평균·분포 점수 (반영 비율 ${weight(stat)}%, 정규분포 가정)`;
  } else if (N > 0 && weight(ranked) > 0) {
    const t = ranked.reduce((s, i) => s + i.pct * clamp(i.rank / N), 0) / weight(ranked);
    out.top = [clamp(t - 0.15), clamp(t + 0.1)];
    out.basis = `항목별 석차 (반영 비율 ${weight(ranked)}%, 거친 추정)`;
  }
  if (out.top && dist && dist.A) {
    const bands = [dist.A, dist.B].filter(Boolean);
    const grade = (p, k) => { // k=1: 비율을 후하게 줄 때, k=0: 빡빡하게 줄 때
      let cum = 0;
      for (let i = 0; i < bands.length; i++) { cum += bands[i][k] / 100; if (p <= cum + 1e-9) return i; }
      return bands.length;
    };
    const L = ["A", "B", "C 이하"];
    const best = grade(out.top[0], 1), worst = grade(out.top[1], 0);
    out.grades = best === worst ? L[best] : `${L[best]} ~ ${L[worst]}`;
  }
  return out;
}
// 출결: 지각 3번은 결석 1번. 결석이 기준(limit)에 닿으면 F. 출석 점수는 결석 1번당 cut% 감점.
function attendance(att, limit = 3) {
  const absent = +att?.absent || 0, late = +att?.late || 0;
  const max = num(att?.limit) ?? limit, cut = num(att?.cut) ?? 10;
  const counted = absent + Math.floor(late / 3);
  return { absent, late, limit: max, cut, counted, failed: max > 0 && counted >= max, rate: Math.max(0, 1 - (counted * cut) / 100) };
}
if (typeof module !== "undefined") module.exports = { graduation, gpa, estimate, attendance };

// 클래스넷 화면에서 복사한 글자를 읽는다 (전체성적조회 표, 첫 화면의 수강과목 표)
const CN_GRADE = /^(A\+|A0|B\+|B0|C\+|C0|D\+|D0|F|P|NP)$/;
function parseClassnet(text) {
  const rows = [];
  let sem = "";
  for (const line of String(text).split(/\r?\n/)) {
    const head = line.match(/\d{4}\s*학년도\s*(\d)\s*학년\s*(\d)\s*학기/);
    if (head) { sem = `${head[1]}-${head[2]}`; continue; }
    const now = line.match(/\[(\d{6})-(\d+)\]\s*([^\t]+)/);
    if (now) { rows.push({ kind: "now", code: `${now[1]}-${now[2]}`, name: now[3].replace(/\s+[A-Z]\d{3}\b.*$/, "").trim() }); continue; }
    if (!sem || !/^\s*\d{6}\s/.test(line)) continue;
    let code, name, credits, grade;
    const cols = line.trim().split("\t").map((v) => v.trim());
    const at = cols.findIndex((v, i) => i >= 2 && /^\d(\.\d)?$/.test(v));
    if (at > 0) [code, name, credits, grade] = [cols[0], cols[1], +cols[at], cols[at + 1] || ""];
    else {
      const m = line.trim().match(/^(\d{6})\s+(.+?)\s+(\d)(?:\s+(A\+|A0|B\+|B0|C\+|C0|D\+|D0|F|NP|P))?(?:\s|$)/);
      if (!m) continue;
      [code, name, credits, grade] = [m[1], m[2].replace(/\s+[A-Z][^가-힣]*$/, ""), +m[3], m[4] || ""];
    }
    const cyber = /\(C\)/.test(name);
    // 클래스넷은 일반 과목의 F 를 빈칸으로 보여준다
    rows.push({ kind: "grade", sem, code, name: name.replace(/\((C|\*)\)/g, "").trim(), credits, grade: CN_GRADE.test(grade) ? grade : "F", cyber });
  }
  return rows;
}
