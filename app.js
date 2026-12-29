const KEY = "grad-grade-v1";
const SEMS = ["1-1", "1-2", "2-1", "2-2", "3-1", "3-2", "4-1", "4-2"];
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[m]);
const opts = (list, cur, blank) => (blank != null ? `<option value="">${blank}</option>` : "") + list.map((v) => `<option ${v === cur ? "selected" : ""}>${esc(v)}</option>`).join("");

function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(s?.courses)) return s; } catch {}
  return { courses: [] };
}
let state = load(), tab = "home", openId = null, demo = false, query = "", addSem = "1-2";
const THEME = "grad-theme";
// 저장값: hongik | light | dark (예전의 system 은 light 로 본다)
const theme = () => { try { const t = localStorage.getItem(THEME); return t === "hongik" || t === "dark" ? t : "light"; } catch { return "light"; } };
function applyTheme(t = theme()) {
  document.documentElement.dataset.theme = t === "dark" ? "dark" : "light";
  document.documentElement.dataset.skin = t === "hongik" ? "hongik" : t === "dark" ? "" : "white";
  document.querySelector('meta[name="theme-color"]').content = { dark: "#050607", hongik: "#0013de" }[t] || "#ffffff";
}
const top_ = (title, back) => `<header class="bar-top">${back ? `<button class="back" data-back aria-label="뒤로"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6 8.5 12l6 6"/></svg></button>` : ""}${title}${demo ? `<span class="badge">예시 화면<button data-exit>종료</button></span>` : ""}</header>`;
const openItems = new Set();
let view = "shelf", kind = "";
const KINDS = [["전필", "전공필수", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19V5l14 14zM8.5 15.5V13l2.500 2.5z"/></svg>'], ["전선", "전공선택", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4a8 8 0 1 0 0 16c1.500 0 1.500-1.200 1-2s0-2 1.500-2H17a3 3 0 0 0 3-3c0-5-3.600-9-8-9zM8 12h.01M10 8h.01M14.500 8h.01"/></svg>'], ["교필", "교양필수", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19l1-4L16 5l3 3L9 18zM14 7l3 3"/></svg>'], ["전기", "전공기초", '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.500C9.500 5 6.500 5 4 6v12c2.500-1 5.500-1 8 .5 2.500-1.500 5.500-1.500 8-.5V6c-2.500-1-5.500-1-8 .5zm0 0v12"/></svg>']]; // 펼쳐 둔 평가 항목
const save = () => { if (!demo) { localStorage.setItem(KEY, JSON.stringify(state)); window.onSaved?.(); } };
const find = (id) => state.courses.find((c) => c.id === id);

const CAT_OF = { 전필: "전공필수", 전선: "전공선택", 전기: "전공기초", 교필: "교양필수" };
// 공통교양은 영역 이름이 곧 이수구분
const areaName = (a) => GE.find((g) => g.replace(/\s/g, "") === a) || "";
const MY_DEPT = (d) => !d || d.includes("디자인경영");
const SPECIAL = ["008750", "008751", "008752", "008754"]; // 특성화교양
function catOf(x) {
  if (!x) return "전공선택";
  if (areaName(x.area)) return areaName(x.area);
  if (SPECIAL.includes(x.code.split("-")[0])) return "특성화교양";
  if (x.name.startsWith("전공기초영어")) return "전공기초";
  if (x.type === "교필") return "교양필수";
  if (x.type === "교선") return "일반교양";
  return MY_DEPT(x.dept) ? CAT_OF[x.type] || "일반선택" : "일반선택";
}
// 싸강: 학기당 2개, 4년 동안 8개
const CYBER = { sem: 2, all: 24 }; // 학기당 2과목, 졸업까지 누적 24학점 (2022학년도 입학생부터)
const isCyber = (c) => (c.cyber !== undefined ? !!c.cyber : !!window.COURSES.find((x) => x.code === c.code)?.cyber);
const cyberCount = (sem) => state.courses.filter((c) => (!sem || c.sem === sem) && isCyber(c)).length;
const blank = (name, pct) => ({ name, pct, score: "", max: 100, avg: "", std: "", rank: "", q40: "", q80: "" });
const newId = () => "c" + Date.now() + Math.random().toString(36).slice(2, 6);
const fmt = (v) => (v == null ? "–" : v.toFixed(2));
const credits = (l) => l.reduce((s, c) => s + c.credits, 0);

function makeCourse(picked, over = {}) {
  const syl = picked && window.SYLLABI[picked.code];
  return {
    id: newId(), code: picked?.code || "", name: picked?.name || "", sem: addSem,
    cat: catOf(picked), cyber: picked?.cyber ? "싸강" : "", credits: picked?.credits ?? 3, sw: "", grade: "",
    enrolled: picked?.enrolled ?? "", rank: "", raw: syl?.raw || "", dist: syl?.dist ? structuredClone(syl.dist) : null,
    items: syl?.weights ? syl.weights.map(([n, p]) => blank(n, p)) : [blank("중간고사", 40), blank("기말고사", 40), blank("과제·출석", 20)],
    ...over,
  };
}

// 예시: 실제 사람의 성적이 아닌 지어낸 숫자
function sample() {
  const past = [["경제학원론", "전공필수", "A0"], ["디자인론", "전공필수", "A+"], ["대학영어", "교양필수", "B+"], ["미술의이해", "예술과 디자인", "A0"], ["현대사회와법", "법과 생활", "A+"], ["회계원리", "전공선택", "B+"]]
    .map(([name, cat, grade]) => makeCourse(null, { name, cat, grade, sem: "1-1" }));
  const now = ["381202-1", "381201-4", "001013-11"].map((code) => makeCourse(window.COURSES.find((c) => c.code === code), { sem: "1-2" }));
  const fill = (c, rows) => rows.forEach(([score, avg, std], i) => Object.assign(c.items[i], { score, avg, std }));
  fill(now[0], [["82", "64", "12"], ["88", "66", "13"], ["95", "86", "6"]]);
  fill(now[1], [["90", "85", "7"], ["68", "63", "14"]]);
  return { courses: [...past, ...now] };
}

const nowSem = () => {
  const open = state.courses.filter((c) => !c.grade).map((c) => c.sem);
  return (open.length ? open : state.courses.map((c) => c.sem)).sort().pop();
};
const attOf = (c) => attendance(c.att, window.SYLLABI[c.code]?.absentLimit);
const guess = (c) => {
  const r = estimate(c.items, c.enrolled, c.rank, c.dist);
  return attOf(c).failed ? { ...r, grades: "F", failed: true } : r;
};
// 출결 횟수를 바로 점수로 옮길 수 있는 항목 (과제와 묶인 항목은 건드리지 않음)
const attItem = (c) => c.items.findIndex((i) => /출석|출결|attendance/i.test(i.name) && !/과제|assignment/i.test(i.name));
function attHtml(c) {
  const a = attOf(c), i = attItem(c);
  const step = (k, label) => `<div class="att-row"><b>${label}</b><button data-att="${k}" data-by="-1" aria-label="${label} 줄이기" ${a[k] ? "" : "disabled"}>−</button><output>${a[k]}</output><button data-att="${k}" data-by="1" aria-label="${label} 늘리기">+</button></div>`;
  return `${step("absent", "결석")}${step("late", "지각")}
    <p class="att-state ${a.failed ? "over" : ""}">${a.failed ? `결석 ${a.counted}회라 F예요` : `결석 ${a.counted}회 · ${a.limit - a.counted}번 더 빠지면 F`}${a.late >= 3 ? ` <small>지각 ${a.late}번 포함</small>` : ""}</p>
    <p class="hint">${i < 0 ? "출석만 따로 매기는 항목이 없어서 F 여부만 계산해요." : `'${esc(c.items[i].name)}' 점수에 자동으로 들어가요.`}</p>`;
}
// 과목마다 정해지는 색 (책등과 시간표가 같은 색)
// 색은 이수 구분: 전필 파랑, 전선 남색, 전공기초 초록, 교양필수 주황, 일반선택 아이보리, 그 밖의 교양은 노랑
const HUE = { 전공필수: 0, 전공선택: 4, 전공기초: 5, 교양필수: 2, 일반선택: 3 };
const hue = (c) => HUE[c.cat || catOf(c)] ?? 1;
const timeOf = (c) => window.COURSES.find((x) => x.code === c.code)?.time || "";
// "111213" → [11,12,13], "8910" → [8,9,10]
function periods(s) {
  for (const len of [1, 2]) {
    const out = []; let n = +s.slice(0, len), built = "";
    while (built.length < s.length) { built += n; out.push(n++); }
    if (built === s) return out;
  }
  return [];
}
function timetable(list) {
  const blocks = [], rest = [];
  list.forEach((c) => {
    const found = [...timeOf(c).matchAll(/([월화수목금토일])(\d+)/g)].map((m) => ({ c, day: m[1], p: periods(m[2]) })).filter((b) => b.p.length);
    found.length ? blocks.push(...found) : rest.push(c);
  });
  if (!blocks.length) return `<p class="card empty">시간 정보가 있는 과목이 없어요. 과목 담기에서 검색해 담으면 시간표가 채워져요.</p>`;
  const days = [..."월화수목금", ..."토일".split("").filter((d) => blocks.some((b) => b.day === d))];
  const used = new Set(blocks.flatMap((b) => b.p)), first = Math.min(...used), last = Math.max(...used);
  // 3교시 넘게 비는 구간은 한 줄로 접는다
  const lines = [], rowOf = {};
  for (let p = first; p <= last; p++) {
    let q = p;
    while (!used.has(q)) q++;
    if (q - p >= 3) { lines.push({ gap: `${p}–${q - 1}교시 비어 있어요` }); p = q - 1; continue; }
    rowOf[p] = lines.push({ p }) + 1;
  }
  const today = "일월화수목금토"[new Date().getDay()];
  const grid = lines.map((l, r) => l.gap ? `<span class="gap" style="grid-row:${r + 2}">${l.gap}</span>`
    : `<span class="period" style="grid-row:${r + 2}">${l.p}</span>${days.map((d, i) => `<span class="cell${d === today ? " today" : ""}" style="grid-area:${r + 2}/${i + 2}"></span>`).join("")}`).join("");
  const prof = (c) => window.COURSES.find((x) => x.code === c.code)?.prof || "";
  return `<div class="tt" style="--days:${days.length};grid-template-rows:32px ${lines.map((l) => (l.gap ? "30px" : "48px")).join(" ")}">
      ${days.map((d, i) => `<span class="day${d === today ? " today" : ""}" style="grid-column:${i + 2}">${d}</span>`).join("")}
      ${grid}
      ${blocks.map((b) => `<button class="block h${hue(b.c)}" data-open="${esc(b.c.id)}" style="grid-column:${days.indexOf(b.day) + 2};grid-row:${rowOf[b.p[0]]}/span ${b.p.length}"><b>${esc(b.c.name.replace(/\(.*?\)/g, "") || b.c.name)}</b><small class="t">${b.p[0]}${b.p.length > 1 ? `\u2060–\u2060${b.p.at(-1)}` : ""}</small><small>${esc(prof(b.c))}</small></button>`).join("")}
    </div>${rest.length ? `<p class="hint">시간 미정: ${rest.map((c) => esc(c.name)).join(", ")}</p>` : ""}`;
}

// 점으로 찍는 숫자 (5×7). 글자표에 없는 문자가 있으면 그냥 글자로 보여준다
const GLYPH = { 0: "01110 10001 10001 10001 10001 10001 01110", 1: "00100 01100 00100 00100 00100 00100 01110", 2: "01110 10001 00001 00010 00100 01000 11111", 3: "11110 00001 00001 01110 00001 00001 11110",
  4: "00010 00110 01010 10010 11111 00010 00010", 5: "11111 10000 11110 00001 00001 10001 01110", 6: "00110 01000 10000 11110 10001 10001 01110", 7: "11111 00001 00010 00100 01000 01000 01000",
  8: "01110 10001 10001 01110 10001 10001 01110", 9: "01110 10001 10001 01111 00001 00010 01100", A: "01110 10001 10001 11111 10001 10001 10001", B: "11110 10001 10001 11110 10001 10001 11110",
  C: "01110 10001 10000 10000 10000 10001 01110", D: "11100 10010 10001 10001 10001 10010 11100", F: "11111 10000 10000 11110 10000 10000 10000", P: "11110 10001 10001 11110 10000 10000 10000",
  "+": "01000 11100 01000 00000 00000 00000 00000", "~": "00000 00000 01000 10101 00010 00000 00000", "↓": "00100 00100 00100 00100 10101 01110 00100", "–": "00000 00000 00000 11111 00000 00000 00000", ".": "0 0 0 0 0 0 1" };
function dots(v) {
  const s = String(v);
  if (![...s].every((ch) => GLYPH[ch])) return esc(s);
  let x = 0, out = "";
  for (const ch of s) {
    const rows = GLYPH[ch].split(" ");
    rows.forEach((row, y) => [...row].forEach((on, i) => { out += `<rect${on === "1" ? "" : ' class="off"'} x="${x + i + 0.05}" y="${y + 0.05}" width=".9" height=".9"/>`; }));
    x += rows[0].length + 1;
  }
  return `<svg class="dm" viewBox="0 0 ${x - 1} 7" role="img" aria-label="${esc(s)}">${out}</svg>`;
}

// 책장: 과목 = 책 한 권. 두께는 학점, 색은 과목마다 고정
const picked = {};
const mark = (c) => c.grade || planOf(c) || "–";
const status = (c) => c.grade ? `받은 성적 ${c.grade}` : guess(c).grades ? `${guess(c).grades} 예상` : guess(c).entered ? `지금까지 ${Math.round(guess(c).score)}점` : "점수 입력 전";
// 책 안쪽: 꽂혀 있을 때는 책등, 뽑히면 표지
const bookInner = (c) => {
  const title = c.name.replace(/\(.*?\)/g, "") || c.name, g = mark(c);
  return `<span class="g">${dots(g)}</span><span class="t">${esc(title)}</span><span class="cover" aria-hidden="true"><small>${esc(c.cat)} · ${c.credits}학점</small><b>${esc(title)}</b><strong class="${g === "–" ? "none" : ""}">${dots(g)}</strong><span>${esc(status(c))}</span></span>`;
};
const spine = (c, on) => {
  const n = [...c.name].reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return `<button class="book h${hue(c)}${on ? " on" : ""}" data-spine="${esc(c.id)}" aria-pressed="${on}" aria-label="${esc(c.name)}, ${esc(status(c))}" style="--w:${40 + Math.min(4, c.credits) * 8}px;--t:${220 + (n % 4) * 10}px">${bookInner(c)}</button>`;
};
// flat: 지난 학기는 표지를 펼치지 않고 책등만 꽂는다
function shelf(sem, list, foot = "", flat = false) {
  const on = flat ? null : list.find((c) => c.id === picked[sem]) || list[0];
  return `<div class="shelf${flat ? " flat" : ""}" data-shelf="${sem}"${flat ? " data-flat" : ""}><div class="books">${list.map((c) => spine(c, c === on)).join("")}<button class="slot" data-addto="${sem}" aria-label="${sem} 과목 담기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg></button></div>${flat ? "" : semSum(sem, list)}${foot}</div>`;
}

// 첫 화면의 흐르는 과목 이름: 전공은 모두, 교양은 몇 개 섞는다
function courseRoll() {
  const short = (list) => [...new Set(list.map((c) => c.name.replace(/\(.*?\)/g, "")))].filter((n) => n && n.length <= 9);
  const major = short(window.COURSES.filter((c) => /^전/.test(c.type || ""))), ge = short(window.COURSES.filter((c) => c.type === "교선")).filter((_, i) => i % 7 === 0);
  const names = [];
  for (let i = 0; i < 24; i++) { const n = i % 3 === 2 ? ge[i % ge.length] : major[i % major.length]; if (n && !names.includes(n)) names.push(n); }
  const ul = `<ul>${names.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
  return `<div class="roll" aria-hidden="true">${["soft", "sharp", "hi"].map((k) => `<div class="track ${k}"><div>${ul}${ul}</div></div>`).join("")}</div>`;
}

function welcome() {
  return `<section class="welcome">
    ${courseRoll()}
    <h1>졸업까지<br>몇 학점 남았지.</h1>
    <p>과목을 담고 점수만 적으면<br>남은 학점과 예상 학점을 알려줘요.</p>
    <div class="actions">
      <button class="start" data-tab="add">시작하기<i aria-hidden="true">→</i></button>
      <button data-demo>예시 보기</button>
      <button data-import>백업 불러오기</button>
    </div>
    <p class="fine">디자인경영전공 2026학번 기준 · 학교 공식 서비스가 아니에요</p>
  </section>`;
}

// 평점: 책마다 고른(또는 점수로 추정한) 성적으로 계산
const PLAN = ["A+", "A0", "B+", "B0", "C+", "C0"];
// 점수로 추정한 구간을 평점 계산용 성적 하나로 (걸쳐 있으면 중간값)
const suggested = (c) => ({ A: "A0", "A ~ B": "B+", B: "B0", "A ~ C 이하": "B0", "B ~ C 이하": "C+", "C 이하": "C+" })[guess(c).grades] || "";
const planOf = (c) => attOf(c).failed ? "F" : c.plan ?? suggested(c);
// 학점 지도: 졸업 132학점 = 132칸. 진한 칸은 들은 학점, 옅은 칸은 수강 중
function creditMap(r) {
  const done = Math.min(r.need, r.done), now = Math.min(r.need - done, r.planned), rest = r.need - done - now;
  const cells = Array.from({ length: r.need }, (_, i) => `<i${i < done ? ' class="done"' : i < done + now ? ' class="now"' : ""}></i>`).join("");
  return `<button class="cmap" data-tab="grad" aria-label="학점 지도: 수강 완료 ${done}학점, 수강 중 ${now}학점, 수강 전 ${rest}학점. 졸업요건 보기"><span class="cells" aria-hidden="true">${cells}</span><span class="key" aria-hidden="true"><span><i class="done"></i>수강 완료 ${done}</span><span><i class="now"></i>수강 중 ${now}</span><span><i></i>수강 전 ${rest}</span></span></button>`;
}
function headHtml(sem) {
  const g = graduation(state.courses);
  const left = Math.max(0, 132 - g.rows[0].done);
  const inSem = state.courses.filter((c) => c.sem === sem);
  const open = inSem.some((c) => !c.grade);
  // 이번 학기에 이미 받은 성적도 예상 평점에 같이 넣는다
  const avg = gpa(open ? inSem.map((c) => ({ ...c, grade: c.grade || planOf(c) })) : inSem);
  const req = g.required.filter((x) => x.state === "none").map((x) => x.name);
  return `${creditMap(g.rows[0])}<p class="say"><span>졸업까지</span> <button data-tab="grad"><b data-count="${left}">${dots(left)}</b><b>학점</b></button><br>
    <span>남았고,</span> <span>${open ? "이번 학기 평점은" : "지난 학기 평점은"}</span><br>
    ${avg == null ? "<b>아직 몰라요.</b>" : `<b class="accent">${dots(fmt(avg))}</b> <span>${open ? "예상이에요." : "이었어요."}</span>`}
    ${req.length ? `<br><span>남은 전공필수는</span> <button data-tab="grad"><b>${req.join(" · ")}</b></button>` : ""}</p>`;
}

// 지난 학기도 이번 학기와 같은 틀: 제목 줄 + 책장 + 아래 칸
let pastPick = "";
function pastBlock(past) {
  const s = past.includes(pastPick) ? pastPick : past[0];
  const l = state.courses.filter((c) => c.sem === s), avg = gpa(l);
  const tabs = past.length > 1 ? `<span class="views" role="group" aria-label="지난 학기 고르기">${[...past].reverse().map((p) => `<button data-past="${p}" class="${p === s ? "on" : ""}">${p}</button>`).join("")}</span>` : `<small>지난 학기</small>`;
  return `<div class="pasts"><h2>${s.replace("-", "학년 ")}학기 ${tabs}</h2>${shelf(s, l, `<div class="sem-sum"><p>학기 결과</p><div><span>평점<b>${dots(fmt(avg))}</b></span><span>이수<b>${dots(credits(l))}<small>학점</small></b></span><span>과목<b>${dots(l.length)}</b></span></div></div>`, true)}</div>`;
}

function home() {
  if (!state.courses.length || location.hash === "#welcome") return welcome(); // #welcome 은 데이터를 둔 채 첫 화면 보기
  const sem = nowSem();
  const list = state.courses.filter((c) => c.sem === sem);
  const past = SEMS.filter((s) => s !== sem && state.courses.some((c) => c.sem === s)).reverse();
  const semName = (s) => `${s.replace("-", "학년 ")}학기`;
  return `${top_(`<p class="brand"><img src="hongik-logo.svg" alt="홍익대학교" width="144" height="18"><i></i>졸업노트</p>`)}
    <div class="one">
    <section class="head" id="head" data-sem="${sem}">${headHtml(sem)}</section>
    <div class="cur">
    <h2>${semName(sem)} <span class="views" role="group" aria-label="보기">${[["shelf", "책장"], ["time", "시간표"]].map(([v, l]) => `<button data-view="${v}" class="${view === v ? "on" : ""}">${l}</button>`).join("")}</span></h2>
    ${view === "time" ? timetable(list) : shelf(sem, list)}
    </div>
    ${past.length && view !== "time" ? pastBlock(past) : ""}
    </div>`;
}

// 성적: 관리자 화면처럼 표에서 고치면 홈에 정리돼 보인다
let gradeSem = "all";
const isMajor = (c) => c.cat.startsWith("전공");
const scored = (l) => l.map((c) => ({ ...c, grade: c.grade || planOf(c) }));
const avgOf = (l) => fmt(gpa(scored(l)));
const semLabel = (s) => `${s.replace("-", "학년 ")}학기`;
// 이번 학기 평점 (받은 성적 + 예상)
function semSum(sem, list) {
  const avg = gpa(scored(list));
  return `<div class="sem-sum"><p>이번 학기 예상 <button data-tab="grades">성적 관리 →</button></p><div><span>평점<b>${dots(fmt(avg))}</b></span><span>신청<b>${dots(credits(list))}<small>학점</small></b></span><span>과목<b>${dots(list.length)}</b></span></div></div>`;
}
function grades() {
  const all = state.courses, sems = SEMS.filter((x) => all.some((c) => c.sem === x));
  if (gradeSem !== "all" && !sems.includes(gradeSem)) gradeSem = "all";
  const done = graduation(all).rows[0].done, now = nowSem();
  const stat = (t, v, u) => `<div><small>${t}</small><b>${dots(v)}<i>${u}</i></b></div>`;

  // 아직 정하지 않은 이번 학기 과목을 전부 같은 성적으로 받는다면
  const inNow = all.filter((c) => c.sem === now), open = inNow.filter((c) => !c.grade && !planOf(c));
  const what = ["A+", "A0", "B+", "B0"].map((g) => {
    const fill = (l) => l.map((c) => (open.includes(c) ? { ...c, plan: g } : c));
    return `<tr><th>${g}</th><td>${avgOf(fill(inNow))}</td><td>${avgOf(fill(all))}</td></tr>`;
  }).join("");

  const counted = scored(all).filter((c) => c.grade in POINTS), had = credits(counted);
  const sum = counted.reduce((n, c) => n + POINTS[c.grade] * c.credits, 0);
  const target = state.target ?? 4.3, left = Math.max(0, 132 - done - (had - credits(counted.filter((c) => all.find((x) => x.id === c.id).grade && c.grade !== "F"))));
  const need = left ? (target * (had + left) - sum) / left : null;

  const sel = (c, f, list, cur, label, blank) => `<select data-row="${esc(c.id)}" data-col="${f}" aria-label="${esc(c.name)} ${label}">${opts(list, cur, blank)}</select>`;
  const planSel = (c) => {
    if (c.grade) return `<span class="off">–</span>`;
    const v = c.plan === undefined ? "auto" : c.plan === "" ? "none" : c.plan, auto = suggested(c);
    const o = [["auto", auto ? `자동 ${auto}` : "자동"], ["none", "미정"], ...PLAN.map((p) => [p, p])];
    return `<select data-row="${esc(c.id)}" data-col="plan" class="${planOf(c) ? "" : "off"}" aria-label="${esc(c.name)} 예상 성적">${o.map(([k, t]) => `<option value="${k}"${k === v ? " selected" : ""}>${t}</option>`).join("")}</select>`;
  };
  const rows = (gradeSem === "all" ? sems : [gradeSem]).map((x) => {
    const l = all.filter((c) => c.sem === x);
    return `<tr class="grp"><th colspan="6">${semLabel(x)}<span>평점 ${avgOf(l)} · 전공 ${avgOf(l.filter(isMajor))} · ${credits(l)}학점</span></th></tr>` + l.map((c) => `<tr>
      <td class="nm"><button data-open="${esc(c.id)}">${esc(c.name)}</button></td>
      <td data-label="학기">${sel(c, "sem", SEMS, c.sem, "학기")}</td>
      <td data-label="구분">${sel(c, "cat", CATS, c.cat, "이수구분")}</td>
      <td data-label="학점">${c.credits}</td>
      <td data-label="받은 성적">${sel(c, "grade", [...Object.keys(POINTS), "P"], c.grade, "받은 성적", "–")}</td>
      <td data-label="예상 성적">${planSel(c)}</td></tr>`).join("");
  }).join("");

  return `${top_("<h1>성적</h1>")}
    <div class="gr">
    <section class="stats">${stat("전체 평점", avgOf(all), "/ 4.5")}${stat("전공 평점", avgOf(all.filter(isMajor)), "/ 4.5")}${stat("취득 학점", done, "/ 132")}</section>
    <div class="panels">
      <section><header><h2>이번 학기 예상</h2><small>${open.length ? `미정 ${open.length}과목 · ${credits(open)}학점` : "모두 정했어요"}</small></header>
        ${open.length ? `<table class="mini-t"><thead><tr><th>미정 과목을 전부</th><td>이번 학기</td><td>누적</td></tr></thead><tbody>${what}</tbody></table>` : `<p class="note">이번 학기 평점은 ${avgOf(inNow)}이에요.</p>`}</section>
      <section><header><h2>목표 평점</h2></header><table class="mini-t"><tbody>
        <tr><th>졸업 평점 목표</th><td><span class="step"><button data-goal="-0.1" aria-label="목표 낮추기">−</button><output>${target.toFixed(2)}</output><button data-goal="0.1" aria-label="목표 올리기">+</button></span></td></tr>
        <tr><th>남은 학점</th><td>${left}</td></tr>
        <tr><th>앞으로 필요한 평균</th><td class="key">${need == null ? "–" : need > 4.5 ? "4.5 초과" : Math.max(0, need).toFixed(2)}</td></tr></tbody></table></section>
    </div>
    <section><header><h2>과목별 성적</h2><span class="views" role="group" aria-label="학기">${["all", ...sems].map((x) => `<button data-gsem="${x}" class="${x === gradeSem ? "on" : ""}">${x === "all" ? "전체" : x}</button>`).join("")}</span></header>
      <table class="admin"><thead><tr><th>과목</th><th>학기</th><th>이수구분</th><th>학점</th><th><i>받은 </i>성적</th><th>예상<i> 성적</i></th></tr></thead><tbody>${rows}</tbody></table>
      <p class="note">과목 이름을 누르면 점수를 적을 수 있어요. 받은 성적이 없으면 예상 성적으로 평점을 계산해요.</p></section>
    </div>`;
}
document.addEventListener("change", (e) => {
  const t = e.target, x = t.dataset.row && find(t.dataset.row);
  if (!x) return;
  const f = t.dataset.col, v = t.value;
  if (f === "plan") v === "auto" ? delete x.plan : (x.plan = v === "none" ? "" : v);
  else x[f] = f === "credits" ? +v : v;
  save(); render();
  document.querySelector(`[data-row="${x.id}"][data-col="${f}"]`)?.focus({ preventScroll: true });
});

// 과목 담기: 왼쪽은 고르는 목록, 오른쪽(휴대폰은 아래 서랍)은 내 시간표
const filt = { cyber: false, free: false, day: "", area: "", dept: "" };
let openSubject = "", shown = 30, sheet = false;
const FILTER_KINDS = [["", "전체"], ["전필", "전필"], ["전선", "전선"], ["전기", "전공기초"], ["교필", "교필"], ["교선", "교양선택"], ["일선", "일선·교직"]];
const slots = (time) => [...String(time || "").matchAll(/([월화수목금토일])(\d+)/g)].flatMap((m) => periods(m[2]).map((p) => m[1] + p));
// 같은 교시면 "월수 9–10", 요일마다 다르면 "월12 수56" 처럼 붙여 짧게 쓴다
const when = (x) => {
  if (x.cyber) return "싸강";
  const by = new Map();
  for (const [, day, code] of String(x.time || "").matchAll(/([월화수목금토일])(\d+)/g)) {
    const key = periods(code).join(",");
    by.set(key, [...(by.get(key) || []), day]);
  }
  const groups = [...by].map(([key, days]) => [days.join(""), key.split(",")]);
  if (!groups.length) return "시간 미정";
  if (groups.length === 1) { const [days, p] = groups[0]; return `${days}\u00a0${p[0]}${p.length > 1 ? `\u2060–\u2060${p.at(-1)}` : ""}`; }
  return groups.map(([days, p]) => `${days}${p.join("")}`).join(" ");
};
const courseOf = (code) => window.COURSES.find((x) => x.code === code);
const inSem = () => state.courses.filter((c) => c.sem === addSem);
const clashWith = (x) => inSem().filter((c) => c.name !== x.name && slots(timeOf(c)).some((s) => slots(x.time).includes(s)));

// 분반 하나 = 칩 하나. 누르면 담고, 다시 누르면 빼고, 같은 과목의 다른 칩을 누르면 바꾼다
function chip(x) {
  const mine = inSem(), same = mine.find((c) => c.code === x.code), hit = clashWith(x);
  const full = !same && x.cyber && (cyberCount(addSem) >= CYBER.sem || credits(state.courses.filter(isCyber)) + x.credits > CYBER.all);
  const act = same ? `data-drop="${esc(same.id)}"` : full ? "disabled" : mine.some((c) => c.name === x.name) ? `data-swap="${esc(x.code)}"` : `data-pick="${esc(x.code)}"`;
  return `<button class="chip-sec h${hue(x)}${same ? " in" : hit.length ? " bad" : ""}" data-code="${esc(x.code)}" ${act} aria-pressed="${!!same}" title="${esc(hit.length ? `${hit.map((c) => c.name).join(", ")}와 겹쳐요` : "")}">
    <b>${esc(when(x))}</b><small>${esc(x.prof)}</small><span class="n${full || (!same && hit.length) ? " warn" : ""}">${full ? "마감" : !same && hit.length ? "겹침" : x.enrolled ? `${x.enrolled}명` : ""}</span></button><button class="syl" data-syl="${esc(x.code)}" aria-label="${esc(x.name)} ${esc(when(x))} ${esc(x.prof)} 수업계획서 새 창에서 열기">계획서</button>`;
}

// 학교 공개 시간표의 수업계획서를 새 창에 연다 (로그인 없이 열리고, 지금 목록은 2026학년도 2학기)
function openSyllabus(code) {
  const [haksu, bunban] = code.split("-");
  const f = Object.assign(document.createElement("form"), { method: "post", action: "https://cn.hongik.ac.kr/app/timetable/hak03_syllabus01.jsp", target: "_blank" });
  f.rel = "noopener";
  for (const [name, value] of Object.entries({ p_yy: "2026", p_hakgi: "2", p_haksu: haksu, p_bunban: bunban })) f.append(Object.assign(document.createElement("input"), { type: "hidden", name, value }));
  document.body.append(f); f.submit(); f.remove();
}
// 분반은 요일·교시 순 (담아도 자리가 바뀌지 않게)
const byTime = (a, b) => dayKey(a).localeCompare(dayKey(b));
const dayKey = (x) => [...String(x.time || "").matchAll(/([월화수목금토일])(\d+)/g)].map((m) => `${"월화수목금토일".indexOf(m[1])}${String(periods(m[2])[0]).padStart(2, "0")}`).join("") || "9";

// 전공 탭은 학과로 좁힌다. 비워 두면 내 학과, 검색 중에는 모든 학과
const MAJOR = ["전필", "전선", "전기"];
const inDept = (x) => (filt.dept === "*" ? true : filt.dept ? x.dept === filt.dept : !!query.trim() || MY_DEPT(x.dept));
const matches = (x, k) => (!k || (k === "일선" ? x.type === "일선" || x.type === "교직" : x.type === k))
  && (!x.dept || inDept(x))
  && (k !== "교선" || !filt.area || x.area === filt.area)
  && (x.name + x.code + x.prof).replace(/\s/g, "").toLowerCase().includes(query.replace(/\s/g, "").toLowerCase())
  && (!filt.cyber || x.cyber)
  && (!filt.free || !clashWith(x).length)
  && (!filt.day || slots(x.time).some((s) => s[0] === filt.day));
const grouped = (k) => window.COURSES.filter((x) => matches(x, k)).reduce((m, x) => m.set(`${x.type}|${x.area}|${x.name}`, [...(m.get(`${x.type}|${x.area}|${x.name}`) || []), x]), new Map());

const GROUP_NAME = { 전필: "전공필수", 전선: "전공선택", 전기: "전공기초", 교필: "교양필수", 교선: "교양선택", 일선: "일반선택", 교직: "교직" };
function results() {
  const order = Object.keys(GROUP_NAME);
  const groups = [...grouped(kind)].sort((a, b) => order.indexOf(a[1][0].type) - order.indexOf(b[1][0].type));
  const took = new Set(state.courses.filter((c) => c.sem !== addSem && c.grade && c.grade !== "F").map((c) => c.name));
  const sections = new Map();
  groups.slice(0, shown).forEach(([k, list]) => {
    list = [...list].sort(byTime);
    const x = list[0], open = openSubject === k;
    const badge = took.has(x.name) ? `<i class="tag">수강 완료</i>` : REQUIRED.includes(x.name) ? `<i class="tag must">필수</i>` : "";
    // 분반이 많으면 앞의 몇 개만 보이되, 담은 분반은 항상 보인다
    const picked = list.filter((y) => inSem().some((c) => c.code === y.code));
    const some = open || list.length <= 6 ? list : [...new Set([...picked, ...list])].slice(0, 5);
    const row = `<li class="subj h${hue(x)}${picked.length ? " has" : ""}"><div class="subj-title"><h3>${esc(x.name)}${badge}${x.cyber ? `<i class="tag">싸강</i>` : ""}</h3><small>${areaName(x.area) ? `${areaName(x.area)} · ` : ""}${x.credits}학점</small></div>
      <div class="chips-sec">${some.map(chip).join("")}${list.length > 6 ? `<button class="chip-more" data-subject="${esc(k)}" aria-expanded="${open}">${open ? "접기" : `+${list.length - some.length}개 분반`}</button>` : ""}</div></li>`;
    sections.set(x.type, (sections.get(x.type) || "") + row);
  });
  const rows = [...sections].map(([type, html]) => `<h2>${GROUP_NAME[type] || type}<small>${groups.filter((g) => g[1][0].type === type).length}과목</small></h2><ul class="subjects list">${html}</ul>`).join("");
  return `${rows || `<div class="none"><p>조건에 맞는 과목이 없어요.</p><button data-reset>필터 모두 끄기</button></div>`}
    ${groups.length > shown ? `<button class="more-btn" data-more>${groups.length - shown}과목 더 보기</button>` : ""}
    ${query.trim() ? `<button class="more-btn" data-manual>‘${esc(query)}’ 직접 추가하기</button>` : ""}`;
}

// 내 시간표 미리보기. ghost 를 주면 점선으로 겹쳐 본다
function mini(ghost) {
  const blocks = [], extra = [];
  const push = (name, time, cls) => [...String(time).matchAll(/([월화수목금토일])(\d+)/g)].forEach((m) => { const p = periods(m[2]); if (p.length) blocks.push({ name, day: m[1], p, cls }); });
  inSem().forEach((c) => (slots(timeOf(c)).length ? push(c.name, timeOf(c), `h${hue(c)}`) : extra.push(c.name)));
  if (ghost && !inSem().some((c) => c.code === ghost.code)) push(ghost.name, ghost.time, clashWith(ghost).length ? "ghost bad" : "ghost");
  const days = [..."월화수목금", ...["토", "일"].filter((d) => blocks.some((b) => b.day === d))];
  const all = blocks.flatMap((b) => b.p), first = Math.min(1, ...all), last = Math.max(9, ...all), n = last - first + 1;
  return `<div class="tmap" style="grid-template-columns:18px repeat(${days.length},minmax(0,1fr));grid-template-rows:20px repeat(${n},22px)">
    ${days.map((d, i) => `<span class="d" style="grid-column:${i + 2}">${d}</span>`).join("")}
    ${Array.from({ length: n }, (_, r) => `<span class="p" style="grid-row:${r + 2}">${first + r}</span>${days.map((_, i) => `<span class="c" style="grid-area:${r + 2}/${i + 2}"></span>`).join("")}`).join("")}
    ${blocks.map((b) => `<span class="b ${b.cls}" style="grid-column:${days.indexOf(b.day) + 2};grid-row:${b.p[0] - first + 2}/span ${b.p.length}">${esc(b.name)}</span>`).join("")}
  </div>${extra.length ? `<p class="extra">시간 없음 · ${extra.map(esc).join(", ")}</p>` : ""}`;
}

function planPanel() {
  const mine = inSem(), n = cyberCount(addSem), all = cyberCount();
  return `<div class="pk-stat"><span>학점<b>${dots(credits(mine))}</b></span><span>과목<b>${dots(mine.length)}</b></span><span class="${n >= CYBER.sem ? "full" : ""}">싸강<b>${dots(n)}<small>/${CYBER.sem}</small></b></span><span class="${all >= CYBER.all ? "full" : ""}">싸강 4년<b>${dots(all)}<small>/${CYBER.all}</small></b></span></div>
    <div id="tmap">${mini()}</div>
    ${mine.length ? `<ul class="mine">${mine.map((c) => { const x = courseOf(c.code); return `<li class="h${hue(c)}"><i></i><span><b>${esc(c.name)}</b><small>${esc(x ? when(x) : "직접 추가")} · ${c.credits}학점</small></span><button data-drop="${esc(c.id)}" aria-label="${esc(c.name)} 빼기">×</button></li>`; }).join("")}</ul>` : `<p class="extra">담기를 누르면 여기에 시간표가 채워져요.</p>`}`;
}

function add() {
  const areas = [...new Set(window.COURSES.filter((x) => x.area).map((x) => x.area))];
  const semName = (s) => `${s.replace("-", "학년 ")}학기`;
  const on = (v) => `class="${v ? "on" : ""}" aria-pressed="${!!v}"`;
  const mine = inSem();
  return `${top_("<h1>과목 담기</h1>")}
    <div class="picker">
      <div class="browse">
        <div class="pk-bar">
          <select id="fsem" aria-label="담을 학기">${SEMS.map((s) => `<option value="${s}" ${s === addSem ? "selected" : ""}>${semName(s)}</option>`).join("")}</select>
          <input id="search" class="search" value="${esc(query)}" placeholder="과목명·교수명" aria-label="과목 검색" autocomplete="off">
        </div>
        <nav class="kindtabs seg" aria-label="분류">${FILTER_KINDS.map(([k, l]) => `<button data-kind="${k}" ${on(kind === k)}>${l}<small>${grouped(k).size}</small></button>`).join("")}</nav>
        <div class="filters">
          ${["", ...MAJOR].includes(kind) ? `<select id="fdept" aria-label="학과">${[["", "내 학과"], ["*", "모든 학과"], ...[...new Set(window.COURSES.map((x) => x.dept).filter(Boolean))].sort((a, b) => a.localeCompare(b, "ko")).map((d) => [d, d])].map(([v, l]) => `<option value="${esc(v)}" ${filt.dept === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : ""}
          ${kind === "교선" ? `<select id="farea" aria-label="교양 영역">${["", ...areas].map((a) => `<option value="${a}" ${filt.area === a ? "selected" : ""}>${a ? areaName(a) : "모든 영역"}</option>`).join("")}</select>` : ""}
          <select id="fday" aria-label="요일">${["", ..."월화수목금토"].map((d) => `<option value="${d}" ${filt.day === d ? "selected" : ""}>${d ? `${d}요일` : "요일"}</option>`).join("")}</select>
          <button data-flag="free" ${on(filt.free)}>안 겹치는 것만</button>
          <button data-flag="cyber" ${on(filt.cyber)}>싸강</button>
        </div>
        <div id="results">${results()}</div>
        <p class="foot">2026-2 서울캠퍼스 개설 과목 · 전공은 처음엔 내 학과만 보이고, 검색하면 모든 학과에서 찾아요.</p>
      </div>
      <aside class="plan${sheet ? " open" : ""}" aria-label="${semName(addSem)} 내 시간표"><h2>${semName(addSem)} 시간표</h2><div class="plan-card card">${planPanel()}</div></aside>
    </div>
    <button class="pickbar" data-sheet aria-expanded="${sheet}"><span>담은 과목 <b>${mine.length}개 · ${credits(mine)}학점</b>${cyberCount(addSem) >= CYBER.sem ? " · 싸강 마감" : ""}</span><em>${sheet ? "닫기" : "시간표 보기"}</em></button>`;
}

// 목록에 마우스를 올리면 시간표에 미리 보여준다
for (const type of ["pointerover", "focusin"]) document.addEventListener(type, (e) => {
  const box = $("#tmap");
  if (!box) return;
  const code = e.target.closest?.("[data-code]")?.dataset.code || "";
  if (code === (box.dataset.code || "")) return;
  box.dataset.code = code; box.innerHTML = mini(code ? courseOf(code) : null);
});

// 졸업: 색 배너로 학점, 체크리스트로 필수 과목
const table = (head, body) => `<table class="rt"><thead><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${body.map((r) => `<tr>${r.map((v, i) => (i ? `<td>${v}</td>` : `<th>${v}</th>`)).join("")}</tr>`).join("")}</tbody></table>`;

// 홍익대학교 공식 학사안내 기준 (2026-12-24 확인). 2016학년도 이후 입학생
function myState() {
  const all = state.courses, sems = SEMS.filter((x) => all.some((c) => c.sem === x));
  // 내 상태: 받은 성적만으로 따진다
  const got = (l) => l.filter((c) => c.grade in POINTS);
  const last = [...sems].reverse().find((x) => got(all.filter((c) => c.sem === x)).length);
  const lastList = got(all.filter((c) => c.sem === last)), lastGpa = gpa(lastList), fs = lastList.filter((c) => c.grade === "F").length;
  const warn = last && (lastGpa < 1.75 || fs >= 2);
  const retake = all.filter((c) => ["C+", "C0", "D+", "D0", "F"].includes(c.grade)).map((c) => esc(c.name));
  const mine = [
    ["성적경고", !last ? "받은 성적이 없어요" : warn ? `<b class="bad">${semLabel(last)} 대상</b>` : `해당 없음 (${semLabel(last)} ${fmt(lastGpa)})`],
    ["재수강 가능 과목", retake.length ? retake.join(", ") : "없음"],
    ["사이버강좌", `${credits(all.filter(isCyber))} / ${CYBER.all}학점`],
  ];
  return `<section class="rules"><h2>내 상태</h2>${table(["항목", "지금"], mine)}</section>`;
}

// 학사 탭: 졸업요건 · 공지 · 학사안내
let hak = "grad", hq = "", nf = "important", nmax = 30;
const SITE = "https://www.hongik.ac.kr/kr/";
const GUIDE = [
  ["학사일정", "개강·시험·방학·신청 기간", "일정 개강 종강 시험 방학", "academic-schedule"],
  ["수강신청", "사전선택, 신청, 정정, 철회, 계절학기", "수강 정정 철회 계절학기 담기", "application-for-classes"],
  ["재수강", "C+ 이하, 학기당 1과목, 최고 A0", "재수강 F", "course-retake"],
  ["학기재수강", "한 학기 성적을 지우고 다시 듣기", "학기 재수강", "semester-retake"],
  ["성적", "평점 환산, 상대평가, 출석", "학점 평점 출석 성적조회", "grades"],
  ["성적경고", "평점 1.75 미만 또는 F 2과목", "학사경고 제적", "academic-warning"],
  ["졸업·수료학점", "132학점, 조기졸업, 유예", "졸업 조기졸업 졸업유예 논문", "completion-credit"],
  ["휴학·복학", "학적 변동 신청", "휴학 복학 자퇴 재입학 군휴학 학적", "leave-of-absence"],
  ["등록", "등록금 납부, 분할납부", "등록금 납부 고지서", "regular-registration"],
  ["복수·부·융합전공", "이수 요건과 신청", "복수전공 부전공 융합전공 미세전공 전과", "double-major"],
  ["장학", "교내·국가장학금", "장학금 국가장학", "scholarship-overview"],
  ["사이버강좌", "수강 안내와 학점 제한", "싸강 온라인", "info-cyber-lecture"],
  ["교환학생", "선발과 학점 인정", "교환 해외", "exchange-student"],
  ["학사 FAQ", "자주 묻는 질문", "faq 질문 문의 공결", "academic-faq"],
];
const hit = (text) => hq.toLowerCase().split(/\s+/).every((w) => text.toLowerCase().includes(w));

function hakList() {
  if (hak === "notice") {
    const all = window.NOTICES?.items || [];
    // 검색할 때는 분류와 상관없이 전체에서 찾는다
    const list = all.filter((n) => (hq ? hit(n.title) : nf === "all" || (nf === "important" ? n.important : n.cat === nf)));
    if (!list.length) return `<p class="hint">${all.length ? "찾는 공지가 없어요." : "공지를 아직 불러오지 못했어요."}</p>`;
    return `<ul class="nl">${list.slice(0, nmax).map((n) => `<li><a href="${SITE}newscenter/notice.do?mode=view&articleNo=${n.id}" target="_blank" rel="noopener"><b>${esc(n.title)}</b><small>${esc(n.date)} · ${esc(n.cat)}</small></a></li>`).join("")}</ul>${list.length > nmax ? `<button class="nl-more" data-nmore>더 보기 (${list.length - nmax}건)</button>` : ""}`;
  }
  const list = GUIDE.filter((g) => !hq || hit(g.slice(0, 3).join(" ")));
  return `${list.length ? `<ul class="nl">${list.map(([name, desc, , page]) => `<li><a href="${SITE}education/${page}.do" target="_blank" rel="noopener"><b>${name}</b><small>${desc}</small></a></li>`).join("")}</ul>` : `<p class="hint">찾는 안내가 없어요. 공지에서도 검색해 보세요.</p>`}
  ${hq ? "" : `<section class="rules">
    <h2>평점 환산</h2>${table(["등급", "점수", "평점"], [["A+", "95–100", "4.5"], ["A0", "90–94", "4.0"], ["B+", "85–89", "3.5"], ["B0", "80–84", "3.0"], ["C+", "75–79", "2.5"], ["C0", "70–74", "2.0"], ["D+", "65–69", "1.5"], ["D0", "60–64", "1.0"], ["F", "0–59", "0.0"]])}
    <h2>상대평가 비율</h2>${table(["수강인원", "A", "A+B"], [["21명 이상", "40%", "80%"], ["16–20명", "40%", "85%"], ["15명 이하", "45%", "90%"]])}
    <p class="hint">교양·전공기초·일반선택과 전공 1–3학년 과목에 적용돼요. 전공 4–5학년과 영어전용강좌는 절대평가예요.</p>
    <h2>학사 규정</h2>${table(["항목", "기준"], [
      ["졸업학점", "132학점 (D0 이상만 인정)"],
      ["학년 수료", "33 · 66 · 99 · 132학점"],
      ["학기 수강학점", "12–17학점, 승인 시 19학점. 직전 학기 3.5 이상이면 3학점 추가"],
      ["성적경고", "학기 평점 1.75 미만 또는 F 2과목 이상. 연속 3회면 제적"],
      ["출석", "수업시간의 3분의 1 이상 결석하면 F"],
      ["재수강", "C+ 이하만, 학기당 1과목(F는 제외). 최고 A0"],
      ["사이버강좌", "학기당 2과목, 졸업까지 24학점"],
    ])}
    <p class="hint">홍익대학교 공식 학사안내를 2026-12-24에 옮겼어요. 2016학년도 이후 입학생 기준이에요.</p></section>`}`;
}

function haksa() {
  const tabs = [["grad", "졸업요건"], ["notice", "공지"], ["guide", "학사안내"]];
  const seg = `<div class="hk-tabs" role="tablist">${tabs.map(([k, v]) => `<button role="tab" data-hak="${k}" aria-selected="${hak === k}">${v}</button>`).join("")}</div>`;
  const head = top_("<h1>학사</h1>") + seg;
  if (hak === "grad") return head + grad();
  return `${head}<div class="hk">
    <input type="search" id="hq" value="${esc(hq)}" placeholder="${hak === "notice" ? "수강, 성적, 장학…" : "휴학, 재수강, 등록금…"}" aria-label="검색">
    ${hak === "notice" ? `<div class="hk-filter">${[["important", "중요"], ["학사", "학사"], ["장학", "장학"], ["all", "전체"]].map(([k, v]) => `<button data-nf="${k}" aria-pressed="${nf === k}">${v}</button>`).join("")}</div>
    <p class="hint">${window.NOTICES ? `${esc(window.NOTICES.updated)}에 홍대 홈페이지에서 가져왔어요.` : ""}</p>` : ""}
    <div id="hk-list">${hakList()}</div></div>`;
}

function grad() {
  const g = graduation(state.courses);
  // 요약: 전체는 큰 숫자 하나, 나머지 둘은 작은 칸. 막대는 들은 만큼(진함) + 수강 중(연함)
  const meter = (r) => { const p = (v) => Math.min(100, (v / r.need) * 100); return `<span class="meter" aria-hidden="true"><i style="width:${p(r.done)}%"></i><i style="width:${Math.min(100 - p(r.done), p(r.planned || 0))}%"></i></span>`; };
  const left = (r) => Math.max(0, r.need - r.done);
  const count = (r) => `${r.done} / ${r.need}학점${r.planned ? ` · 수강 중 ${r.planned}` : ""}`;
  const tile = (r, label) => `<div class="tile"><b>${label}</b><strong>${left(r) ? `${left(r)}<small>학점 남음</small>` : "완료"}</strong>${meter(r)}<small>${count(r)}</small></div>`;
  const item = (name, state_, desc, need) => {
    const body = `<i aria-hidden="true"></i><span><b>${name}</b><small>${desc}</small></span>`;
    return need && state_ === "none" ? `<button class="todo ${state_}" data-need="${need}">${body}<em>담기</em></button>` : `<div class="todo ${state_}">${body}</div>`;
  };
  const word = { done: "수강 완료", planned: "수강 중", none: "수강 전" };
  const stateOf = (r) => (r.done >= r.need ? "done" : r.done + r.planned >= r.need ? "planned" : "none");
  const areas = g.areas.filter((x) => x.state === "done").length;
  return `
    <div class="one">
    <div class="sum-row"><section class="sum"><p>졸업까지</p><strong>${dots(left(g.rows[0]))}<span>학점</span></strong>${meter(g.rows[0])}<small>${count(g.rows[0])}</small></section>
    <div class="tiles">${tile(g.rows[1], "전공")}${tile(g.rows[2], "전공기초영어")}</div></div>
    <div class="lists"><div>
    <h2>전공필수</h2>
    <div class="list">${g.required.map((x) => item(x.name, x.state, x.state === "none" ? `${x.term} 편성` : word[x.state], x.name)).join("")}</div>
    </div><div>
    <h2>그 밖의 필수</h2>
    <div class="list">${g.rows.slice(3).map((r) => item(r.label, stateOf(r), `${r.done} / ${r.need}과목`)).join("")}</div>
    <h2>공통교양 <small>${areas} / 6영역</small></h2>
    <div class="list">${g.areas.map((x) => item(x.name, x.state, x.must ? `${word[x.state]} · 필수 영역` : word[x.state])).join("")}</div>
    <p class="hint">교양은 50학점까지만 졸업학점에 들어가요. 전공기초영어는 (I)·(II) 중 하나, 특성화교양은 컴퓨팅사고·디자인씽킹·창업과실용법률 중 하나예요. SW·데이터는 위 모듈 과목이 아래 모듈을 대신할 수 있어요.</p>
    <p class="hint">2026 교과과정 책자의 디자인경영전공(2022학년도 이후 입학생) 기준이에요.</p>
    </div></div>${myState()}</div>`;
}

// ── 클래스넷 가져오기: 붙여넣은 글자에서 과목을 읽어 지금 목록과 비교한다 ──
let impText = "", impSem = "1-2", impCat = {};
const semName = (k) => `${k.split("-")[0]}학년 ${k.split("-")[1]}학기`;
const plain = (n) => n.replace(/\((C|\*)\)/g, "").replace(/\s/g, "");

function importPlan() {
  const mine = demo ? load().courses : state.courses, seen = new Set();
  return parseClassnet(impText).map((r) => {
    const code6 = r.code.split("-")[0];
    const found = window.COURSES.find((x) => x.code === r.code) || window.COURSES.find((x) => x.code.split("-")[0] === code6 || plain(x.name) === plain(r.name));
    const sem = r.sem || impSem, name = r.kind === "now" && found ? found.name : r.name;
    const old = mine.find((c) => c.sem === sem && ((c.code && c.code.split("-")[0] === code6) || plain(c.name) === plain(name)));
    // 같은 이름이라도 다른 학과 분반이면 이수 구분이 달라서, 학수번호가 같거나 교양 영역일 때만 믿는다
    const sure = found && (found.code.split("-")[0] === code6 || areaName(found.area));
    const guess = REQUIRED.includes(plain(name)) ? "전공필수" : sure ? catOf(found) : name.startsWith("전공기초영어") ? "전공기초" : code6.startsWith("381") ? "전공선택" : "";
    const key = `${sem}|${code6}`;
    const what = !old ? "new" : r.grade && old.grade !== r.grade ? "grade" : "same";
    return { ...r, key, sem, name, found, old, what, cat: impCat[key] || old?.cat || guess || "일반선택", unsure: !old && !guess };
  }).filter((r) => !seen.has(r.key) && seen.add(r.key));
}

function importPreview() {
  if (!impText.trim()) return "";
  const list = importPlan();
  if (!list.length) return `<p class="card empty">과목을 찾지 못했어요. 클래스넷의 표를 학기 제목(예: 2026학년도 1학년 1학기)부터 끌어서 복사해 주세요.</p>`;
  const todo = list.filter((r) => r.what !== "same");
  const groups = [...new Set(list.map((r) => r.sem))].sort();
  return `${list.some((r) => r.kind === "now") ? `<label class="imp-sem">이번 학기 수강과목은<select data-imp-sem>${SEMS.map((k) => `<option value="${k}" ${k === impSem ? "selected" : ""}>${semName(k)}</option>`).join("")}</select></label>` : ""}
    ${groups.map((g) => `<h2>${semName(g)}</h2><ul class="imp-list">${list.filter((r) => r.sem === g).map((r) => `<li class="imp-${r.what}">
      <span><b>${esc(r.name)}</b>${r.what === "new" ? `<select data-imp-cat="${esc(r.key)}" aria-label="${esc(r.name)} 이수 구분" class="${r.unsure && !impCat[r.key] ? "warn" : ""}">${opts(CATS, r.cat)}</select>` : `<small>${esc(r.cat)}</small>`}</span>
      <i>${esc(r.grade || "")}</i>
      <em>${r.what === "new" ? "추가" : r.what === "grade" ? `${esc(r.old.grade || "성적 없음")} → ${esc(r.grade)}` : "이미 있음"}</em></li>`).join("")}</ul>`).join("")}
    ${list.some((r) => r.unsure) ? `<p class="hint">주황색 칸은 이수 구분을 알 수 없어 일반선택으로 뒀어요. 맞게 골라 주세요.</p>` : ""}
    <button class="primary imp-go" data-imp-apply ${todo.length ? "" : "disabled"}>${todo.length ? `${todo.length}과목 반영하기` : "바뀔 게 없어요"}</button>`;
}

function importView() {
  return `${top_("<h1>클래스넷 가져오기</h1>", true)}
    <ol class="imp-steps">
      <li><a href="https://cn.hongik.ac.kr/stud/" target="_blank" rel="noopener">클래스넷</a>에 로그인해요.</li>
      <li><b>성적정보 → 전체성적조회</b>에서 학기 제목부터 표 끝까지 끌어 복사해요. 이번 학기는 첫 화면의 <b>수강과목</b> 표를 복사해요.</li>
      <li>아래 칸에 붙여넣어요. 두 표를 이어서 붙여도 돼요.</li>
    </ol>
    <textarea class="imp-box" data-imp-text rows="6" aria-label="클래스넷에서 복사한 내용" placeholder="여기에 붙여넣기">${esc(impText)}</textarea>
    <div id="imp-preview">${importPreview()}</div>
    <p class="hint">비밀번호는 받지 않아요. 붙여넣은 내용은 이 브라우저 안에서만 읽어요.</p>`;
}

function importApply() {
  if (demo) { demo = false; state = load(); }
  const list = importPlan().filter((r) => r.what !== "same");
  for (const r of list) {
    if (r.old) { r.old.grade = r.grade; continue; }
    const exact = r.kind === "now" ? r.found : null;
    state.courses.push(makeCourse(exact, {
      code: exact ? exact.code : r.code, name: r.name, sem: r.sem, cat: r.cat, grade: r.grade || "",
      credits: r.credits || r.found?.credits || 3, cyber: r.cyber || exact?.cyber ? "싸강" : "",
    }));
  }
  save(); impText = ""; impCat = {}; tab = "home"; openId = null; render(); scrollTo(0, 0);
}

document.addEventListener("input", (e) => {
  if (!e.target.matches?.("[data-imp-text]")) return;
  impText = e.target.value; impCat = {};
  $("#imp-preview").innerHTML = importPreview();
});
document.addEventListener("change", (e) => {
  const t = e.target;
  if (t.matches?.("[data-imp-sem]")) impSem = t.value;
  else if (t.matches?.("[data-imp-cat]")) impCat[t.dataset.impCat] = t.value;
  else return;
  $("#imp-preview").innerHTML = importPreview();
});

function settings() {
  const t = theme();
  return `${top_("<h1>설정</h1>")}
    <h2>화면 모드</h2>
    <div class="seg" role="group" aria-label="화면 모드">${[["hongik", "홍익블루"], ["light", "라이트"], ["dark", "다크"]].map(([v, l]) => `<button data-theme-set="${v}" class="${t === v ? "on" : ""}" aria-pressed="${t === v}">${l}</button>`).join("")}</div>
    ${window.accountBlock?.() || ""}
    <h2>내 데이터</h2>
    <div class="list"><button class="row action" data-imp>클래스넷에서 가져오기</button><button class="row action" data-export>백업 파일 저장</button><button class="row action" data-import>백업 파일 불러오기</button><button class="row action danger" data-wipe>모든 과목 지우기</button></div>
    <p class="hint">${window.FIREBASE_CONFIG ? "로그인하지 않으면 이 브라우저에만 저장돼요." : "점수는 이 브라우저에만 저장돼요."} 학교 공식 서비스가 아니에요.</p>`;
}

// 수업계획서의 학점 비율 위에 내 예상 위치를 표시
function curve(c, [lo, hi]) {
  const A = c.dist?.A, B = c.dist?.B;
  if (!A || !B || A[1] === "" || B[1] === "") return "";
  const a = +A[1], b = Math.min(+B[1], 100 - a), rest = 100 - a - b;
  const range = (x) => +x[0] === +x[1] || x[0] === "" ? x[1] : `${x[0]}~${x[1]}`;
  return `<div class="curve" role="img" aria-label="A ${range(A)}%, B ${range(B)}% 분포에서 상위 ${Math.round(lo * 100)}~${Math.round(hi * 100)}% 위치">
    <div>${[["A", a], ["B", b], ["C↓", rest]].filter((x) => x[1] > 0).map(([l, w]) => `<span style="flex:${w}">${l}</span>`).join("")}</div>
    <i style="left:${(lo + hi) * 50}%;width:${Math.max(0, hi - lo) * 100}%"></i>
    <em style="left:${(lo + hi) * 50}%">내 위치</em><b style="left:${(lo + hi) * 50}%"></b>
  </div><p class="sub">A ${range(A)}% · B ${range(B)}%</p>`;
}

// 과목 화면 위쪽: 성적 한 덩어리 + 비율마다 얼마나 채웠는지
const gotOf = (it) => it.score === "" || it.score == null || !+it.max ? null : (+it.score / +it.max) * +it.pct;
const gotText = (it) => { const v = gotOf(it); return v == null ? `– / ${+it.pct}` : `${+v.toFixed(1)} / ${+it.pct}`; };
// 아직 점수가 없는 항목은 환산 자리에 "만점" 버튼을 둔다
const gotHtml = (it, i) => gotOf(it) == null ? `<button type="button" data-full="${i}" aria-label="${esc(it.name)} 만점으로 넣기">만점</button>` : gotText(it);
function resultHtml(c) {
  const g = c.grade || guess(c).grades, r = guess(c);
  const label = c.grade ? "받은 성적" : !g && r.entered ? "환산점수" : "예상 학점";
  const shown = g ? g.replace(" 이하", "↓").replace(/ ~ /g, "~") : r.entered ? String(Math.round(r.score)) : "–";
  const top = !c.grade && !r.failed && r.top ? r.top.map((v) => Math.round(v * 100)) : null;
  const where = c.grade ? "" : !g ? (r.entered ? "평균이나 석차를 넣으면 등수를 추정해요" : "점수를 적으면 여기에 나와요") : r.failed ? `결석 ${attOf(c).counted}회 · F 기준 ${attOf(c).limit}회`
    : top ? `상위 ${top[0] === top[1] ? top[0] : `${top[0]}~${top[1]}`}% 예상` : "";
  // 막대 칸에 올리거나 누르면 그 항목의 내역이 뜬다. 오른쪽 절반은 말풍선을 오른쪽에 맞춘다
  const shownItems = c.items.filter((it) => +it.pct > 0), total = shownItems.reduce((n, it) => n + +it.pct, 0);
  const num = (v) => +(+v).toFixed(1);
  let before = 0;
  const seg = shownItems.map((it) => {
    const got = gotOf(it), right = before + +it.pct / 2 > total / 2;
    before += +it.pct;
    const rows = got == null ? [["비율", `${+it.pct}%`], ["점수", "아직 없어요"]]
      : [["받은 점수", `${num(it.score)} / ${num(it.max)}`], [`환산 (비율 ${+it.pct}%)`, `${num(got)}점`], ["깎인 점수", `${num(+it.pct - got)}점`], ...(it.avg !== "" && it.avg != null ? [["평균", num(it.avg)]] : [])];
    return `<button type="button" class="${right ? "r" : ""}" style="flex:${+it.pct}" aria-label="${esc(it.name)}, ${rows.map((x) => x.join(" ")).join(", ")}"><span class="track"><i style="width:${Math.min(100, ((got || 0) / +it.pct) * 100)}%"></i></span><em>${esc(it.name)}</em><span class="tip" aria-hidden="true"><b>${esc(it.name)}</b>${rows.map(([k, v]) => `<span><small>${k}</small>${v}</span>`).join("")}</span></button>`;
  }).join("");
  return `<div class="cv-mast"><header><p class="cv-tags"><span>${esc(c.cat)}</span><span>${c.credits}학점</span><span>${semLabel(c.sem)}</span></p><h1>${esc(c.name)}</h1></header>
    <div class="cv-mark"><small>${label}</small><strong class="${shown.length > 3 ? "long" : ""}">${dots(shown)}</strong></div></div>
    ${where ? `<p class="cv-where">${where}</p>` : ""}${top ? curve(c, r.top) : ""}
    <div class="cv-sum"><p><b>${r.entered ? +r.earned.toFixed(1) : 0}</b><span>점</span><small>${r.entered ? `반영된 ${r.entered}% 가운데` : "아직 적은 점수가 없어요"}</small></p>
      <div class="cv-meter" role="group" aria-label="평가 비율별로 채운 점수">${seg}</div></div>`;
}
const refresh = (c) => { const box = $("#result"); box.classList.remove("reveal"); box.innerHTML = resultHtml(c); document.querySelectorAll("[data-got]").forEach((el) => { const it = c.items[+el.dataset.got]; if (it) el.innerHTML = gotHtml(it, el.dataset.got); }); };

// 뽑힌 책이 넓어지는 동안 책장을 같이 밀어서 화면 안에 둔다
function follow(book) {
  const row = book.parentElement, start = performance.now();
  const step = (now) => {
    const r = book.getBoundingClientRect(), w = row.getBoundingClientRect();
    const over = r.right + 20 - w.right, under = w.left + 20 - r.left;
    if (under > 0) row.scrollLeft -= under * 0.16; else if (over > 0) row.scrollLeft += Math.min(over, -under) * 0.16;
    if (now - start < 900) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function course(c) {
  const inp = (i, k, ph, mode = "decimal") => `<input data-item="${i}" data-k="${k}" value="${esc(c.items[i][k] ?? "")}" inputmode="${mode}" placeholder="${ph}" enterkeyhint="next" aria-label="${esc(c.items[i].name)} ${ph}">`;
  const d = (k, n) => esc(c.dist?.[k]?.[n] ?? "");
  return `<div class="cv">${top_("", true)}
    <div class="cols course-view"><div>
    <section class="cv-top" id="result">${resultHtml(c)}</section>
    </div><div>
    <h2>내 점수<span>환산 / 비율</span></h2>
    <div class="cv-scores">${c.items.map((it, i) => { const on = openItems.has(c.id + i); return `<div class="cv-score">
      <button data-toggle="${i}" aria-expanded="${on}"><b>${esc(it.name || "항목")}</b><small>${esc(it.pct)}%${+it.max === 100 ? "" : ` · ${esc(it.max)}점 만점`} ${on ? "⌃" : "⌄"}</small></button>
      <span class="cv-got" data-got="${i}">${gotHtml(it, i)}</span>
      ${inp(i, "score", "점수").replace('placeholder="점수"', 'placeholder="–"')}
      <div class="more" ${on ? "" : "hidden"}>${[["내 점수 기준", [["max", "만점", "100"]]], ["반 점수", [["avg", "평균", "–"], ["std", "표준편차", "–"]]], ["등수", [["rank", "내 석차", "–", "numeric"], ["q40", "상위 40% 점수", "–"], ["q80", "상위 80% 점수", "–"]]]].map(([t, l]) => `<fieldset><legend>${t}</legend>${l.map(([k, n, ph, m]) => `<label><span>${n}</span>${inp(i, k, ph, m)}</label>`).join("")}</fieldset>`).join("")}<p>반 점수나 등수를 넣으면 예상 학점이 더 정확해져요.</p></div>
    </div>`; }).join("")}</div>
    <p class="hint">다 맞았으면 "만점"을 누르세요. 이름을 누르면 평균·등수도 넣을 수 있어요.</p>
    <h2>출결</h2>
    <div class="list att"><div id="att">${attHtml(c)}</div>
      <details><summary>F 기준·감점 고치기</summary><div class="three"><label>F가 되는 결석 수<input data-att-set="limit" value="${attOf(c).limit}" inputmode="numeric"></label><label>결석 1번 감점 %<input data-att-set="cut" value="${attOf(c).cut}" inputmode="decimal"></label></div></details>
    </div>
    ${c.code && courseOf(c.code) ? `<button class="more-btn syl-open" data-syl="${esc(c.code)}">수업계획서 열기</button>` : ""}
    <details class="card"><summary>평가 비율·학점 분포 고치기</summary>
      <p class="hint">${c.raw ? `수업계획서: ${esc(c.raw)}` : "수집된 수업계획서가 없어서 기본값이에요."}</p>
      ${c.items.map((_, i) => `<div class="edit">${inp(i, "name", "항목", "text")}${inp(i, "pct", "비율")}<button data-rm="${i}" aria-label="항목 삭제">×</button></div>`).join("")}
      <button class="ghost" data-additem>＋ 항목</button>
      <div class="three"><label>수강생 수<input data-c="enrolled" value="${esc(c.enrolled)}" inputmode="numeric"></label><label>전체 석차<input data-c="rank" value="${esc(c.rank)}" inputmode="numeric"></label></div>
      ${["A", "B"].map((k) => `<div class="edit dist"><span>${k} 비율 %</span><input data-dist="${k}" data-n="0" value="${d(k, 0)}" aria-label="${k} 최소" placeholder="최소"><input data-dist="${k}" data-n="1" value="${d(k, 1)}" aria-label="${k} 최대" placeholder="최대"></div>`).join("")}
    </details>
    <details class="card"><summary>과목 정보 · 받은 성적</summary>
      <div class="three"><label>받은 성적<select data-f="grade">${opts([...Object.keys(POINTS), "P"], c.grade, "아직")}</select></label>
      <label>학기<select data-f="sem">${opts(SEMS, c.sem)}</select></label>
      <label>학점<input data-f="credits" value="${c.credits}" inputmode="numeric"></label>
      <label>이수구분<select data-f="cat">${opts(CATS, c.cat)}</select></label>
      <label>SW 모듈<select data-f="sw">${opts(["소양", "기초", "심화"], c.sw, "없음")}</select></label>
      <label>수업 방식<select data-f="cyber">${opts(["싸강"], isCyber(c) ? "싸강" : "", "대면")}</select></label></div>
      <button class="link danger" data-del="${esc(c.id)}">이 과목 삭제</button>
    </details>
    </div></div></div>`;
}

const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let toastTimer, revealTimer;
// 진행 중 → 완료로 변하는 알약
function toast(busy, done, id) {
  const el = $("#toast");
  clearTimeout(toastTimer);
  el.className = "show busy";
  el.innerHTML = `<i></i><span>${esc(busy)}</span>`;
  toastTimer = setTimeout(() => {
    el.className = "show done";
    el.innerHTML = `<i>✓</i><span>${esc(done)}</span>${id ? `<button data-open="${esc(id)}">보기</button>` : ""}`;
    toastTimer = setTimeout(() => (el.className = ""), 2600);
  }, still ? 0 : 500);
}
// 입력이 멈추고 예상 학점이 바뀌었을 때만 카드를 뒤집어 보여준다
function reveal(before) {
  clearTimeout(revealTimer);
  revealTimer = setTimeout(() => {
    const box = $("#result");
    if (!box || $("strong", box)?.textContent === before) return;
    box.classList.remove("reveal"); void box.offsetWidth; box.classList.add("reveal");
    revealTimer = null;
  }, 600);
}
let shownGrade = null;
function countUp() {
  document.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, t0 = performance.now();
    if (still) return;
    const step = (t) => { const p = Math.min(1, (t - t0) / 700); el.innerHTML = dots(Math.round(to * (1 - (1 - p) ** 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
function go() { // 화면 이동은 부드럽게
  const run = () => { render(); scrollTo(0, 0); countUp(); };
  document.startViewTransition && !still ? document.startViewTransition(run) : run();
}
addEventListener("scroll", () => document.body.classList.toggle("scrolled", scrollY > 170), { passive: true });

// 토글: 선택 조각이 이전 자리에서 새 자리로 미끄러진다 (다시 그려도 이어지게 자리를 기억해 둔다)
let thumbs = {}, flags = {};
function slide() {
  document.querySelectorAll("#main :is(.views,.hk-tabs,.hk-filter,.seg)").forEach((g) => {
    g.querySelector(":scope>.thumb")?.remove();
    const on = g.querySelector('button.on,button[aria-selected="true"],button[aria-pressed="true"]');
    if (!on || !on.offsetWidth) return;
    g.classList.add("slide");
    const key = g.getAttribute("aria-label") || g.className;
    const t = document.createElement("i");
    t.className = "thumb"; t.setAttribute("aria-hidden", "true");
    g.prepend(t);
    const put = (p) => Object.assign(t.style, { width: `${p.w}px`, height: `${p.h}px`, transform: `translate(${p.x}px,${p.y}px)` });
    const now = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    if (thumbs[key]) { put(thumbs[key]); t.offsetWidth; t.classList.add("go"); }
    put(now);
    thumbs[key] = now;
  });
  document.querySelectorAll("#main [data-flag]").forEach((b) => {
    const k = b.dataset.flag, v = b.getAttribute("aria-pressed");
    if (flags[k] !== undefined && flags[k] !== v) b.classList.add("flip");
    flags[k] = v;
  });
}
addEventListener("resize", () => { thumbs = {}; slide(); fitSpines(); });
document.fonts?.ready.then(() => { thumbs = {}; slide(); fitSpines(); });

// 책 제목은 자르지 않는다: 책등 너비는 모두 같고, 글자를 11px까지 줄이거나 그 안에서 고르게 두세 줄로 나눈다
function fitSpines() {
  document.querySelectorAll("#main .shelf .book").forEach((book) => {
    const t = book.querySelector(":scope>.t");
    if (!t || !t.offsetHeight) return; // 펼쳐진 책은 표지가 보인다
    const text = (t.dataset.t ||= t.textContent);
    const range = document.createRange();
    // 책이 커졌다 줄어드는 중에 재면 틀리므로, 다 줄었을 때의 높이(--t × 0.7, style.css 와 같은 값)로 잰다
    const room = parseFloat(book.style.getPropertyValue("--t")) * 0.7 - t.offsetTop - 14;
    const fits = () => { range.selectNodeContents(t); return range.getBoundingClientRect().height <= room; };
    const put = (lines, size) => {
      t.style.setProperty("font-size", `${size}px`, "important");
      t.replaceChildren(...lines.flatMap((l, i) => (i ? [document.createElement("br"), l] : [l])));
    };
    for (const n of [1, 2, 3]) for (const size of n === 1 ? [13, 12, 11] : [12, 11]) {
      put(splitTitle(text, n), size);
      if (fits()) return;
    }
  });
}
// 책이 옆에 더 있으면 그쪽 끝을 옅게 해서 알려준다
function shelfEdges(box) {
  const last = [...box.querySelectorAll(":scope>.book")].at(-1);
  box.classList.toggle("more-l", box.scrollLeft > 2);
  box.classList.toggle("more-r", !!last && last.getBoundingClientRect().right > box.getBoundingClientRect().right + 2);
}
const allEdges = () => document.querySelectorAll("#main .shelf>.books").forEach(shelfEdges);
for (const type of ["scroll", "transitionend"]) document.addEventListener(type, (e) => {
  const box = e.target.closest?.("#main .shelf>.books");
  if (box) shelfEdges(box);
}, true);
addEventListener("resize", allEdges);
// 시간표 칸의 과목명: 칸 폭에 들어가는 글자 수만큼씩, 되도록 낱말 경계에서 끊는다
function fitBlocks() {
  // 긴 영어 이름은 낱말을 쪼개지 않고, 들어갈 때까지 글자를 조금 줄인다
  document.querySelectorAll("#main .tt .block>small:not(.t)").forEach((el) => {
    el.style.fontSize = ""; el.style.overflowWrap = "normal";
    for (let size = parseFloat(getComputedStyle(el).fontSize); el.scrollWidth > el.clientWidth && size > 7.5; ) el.style.fontSize = `${(size -= 0.5)}px`;
    if (el.scrollWidth > el.clientWidth) el.style.overflowWrap = "anywhere";
  });
  document.querySelectorAll("#main .tt .block>b").forEach((b) => {
    const text = (b.dataset.t ||= b.textContent), style = getComputedStyle(b);
    const probe = document.createRange();
    b.textContent = "가"; probe.selectNodeContents(b);
    const one = probe.getBoundingClientRect().width || parseFloat(style.fontSize);
    const per = Math.max(2, Math.floor((b.clientWidth + 0.5) / one));
    const lines = []; let rest = text;
    while (rest.length > per) {
      let at = per;
      for (let i = per; i > 1; i--) if (/[\s의와과및·]/.test(rest[i - 1]) || TITLE_WORD.test(rest.slice(i))) { at = i; break; }
      if (rest.length - at === 1) at--;
      lines.push(rest.slice(0, at).trim()); rest = rest.slice(at).trim();
    }
    b.replaceChildren(...[...lines, rest].flatMap((l, i) => (i ? [document.createElement("br"), l] : [l])));
  });
}
addEventListener("resize", fitBlocks);
// 비슷한 길이로 나눈다. 띄어쓰기나 "의·와·과·및" 뒤가 가까이 있으면 거기서 끊는다
const TITLE_WORD = /^(인문|기초|역량|개론|원론|이해|실습|실무|글쓰기|설계|디자인|경영|연구|세미나|프로젝트|프로세스|사고|영어|커뮤니케이션|마케팅|프로그래밍)/;
function splitTitle(text, n) {
  const lines = []; let rest = text;
  for (let left = n; left > 1; left--) {
    const even = Math.ceil(rest.length / left);
    const at = [0, 1, -1, 2, -2].map((d) => even + d).find((i) => i > 1 && i < rest.length - 1 && (/[\s의와과및·]/.test(rest[i - 1]) || TITLE_WORD.test(rest.slice(i)))) ?? even;
    lines.push(rest.slice(0, at).trim()); rest = rest.slice(at).trim();
  }
  return [...lines, rest].filter(Boolean);
}

function render() {
  const c = openId && find(openId);
  clearTimeout(revealTimer); shownGrade = null;
  $("#main").innerHTML = c ? course(c) : tab === "add" ? add() : tab === "grades" ? grades() : tab === "grad" ? haksa() : tab === "settings" ? settings() : tab === "import" ? importView() : home();
  $("#nav").hidden = (!state.courses.length || location.hash === "#welcome") && tab === "home";
  applyTheme();
  if ($("#main .welcome")) document.querySelector('meta[name="theme-color"]').content = "#000000";
  document.querySelectorAll("#nav [data-tab]").forEach((b) => b.classList.toggle("on", !c && b.dataset.tab === tab));
  slide();
  fitSpines();
  allEdges();
  fitBlocks();
}

document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" || e.target.dataset.k !== "score") return;
  const all = [...document.querySelectorAll('[data-k="score"]')];
  const next = all[all.indexOf(e.target) + 1];
  next ? next.focus() : e.target.blur();
});

// 출결을 출석 항목 점수에 반영하고 화면의 해당 부분만 갱신
function applyAtt(c) {
  const i = attItem(c);
  if (i >= 0) {
    const it = c.items[i], score = String(Math.round((+it.max || 100) * attOf(c).rate * 10) / 10);
    it.score = score;
    const el = document.querySelector(`input[data-item="${i}"][data-k="score"]`);
    if (el) el.value = score;
  }
  $("#att").innerHTML = attHtml(c);
}

document.addEventListener("input", (e) => {
  if (e.target.id === "hq") { hq = e.target.value.trim(); nmax = 30; $("#hk-list").innerHTML = hakList(); return; }
  const t = e.target;
  if (t.id === "search") { query = t.value; shown = 30; $("#results").innerHTML = results(); return; }
  if (t.id === "fday" || t.id === "farea" || t.id === "fdept") { filt[{ fday: "day", farea: "area", fdept: "dept" }[t.id]] = t.value; shown = 30; render(); return; }
  if (t.id === "fsem") { addSem = t.value; openSubject = ""; render(); return; }
  const c = openId && find(openId);
  if (!c) return;
  if (t.dataset.attSet) { c.att = { ...c.att, [t.dataset.attSet]: t.value }; applyAtt(c); }
  else if (t.dataset.item != null) c.items[+t.dataset.item][t.dataset.k] = t.value;
  else if (t.dataset.c) c[t.dataset.c] = t.value;
  else if (t.dataset.dist) {
    const k = t.dataset.dist;
    c.dist = c.dist || {};
    c.dist[k] = c.dist[k] || ["", ""];
    c.dist[k][+t.dataset.n] = t.value;
    if (c.dist[k].every((v) => v === "")) delete c.dist[k];
  } else return;
  save();
  shownGrade ??= $("#result strong")?.textContent;
  refresh(c);
  reveal(shownGrade);
  clearTimeout(window.gradeReset);
  window.gradeReset = setTimeout(() => (shownGrade = null), 700);
});

document.addEventListener("change", (e) => {
  const t = e.target;
  const c = openId && find(openId);
  if (c && t.dataset.f) {
    c[t.dataset.f] = t.dataset.f === "credits" ? Math.max(0, +t.value || 0) : t.value;
    save(); refresh(c);
  }
  if (t.id === "import" && t.files[0]) t.files[0].text().then((s) => {
    const d = JSON.parse(s);
    if (!Array.isArray(d.courses) || !d.courses.every((c) => c.name && c.sem && c.cat && typeof c.credits === "number" && Array.isArray(c.items))) throw 0;
    if (!demo && state.courses.length && !confirm("지금 저장된 내용을 백업 파일로 바꿀까요?")) return;
    demo = false; state = d; openId = null; tab = "home"; save(); render();
  }).catch(() => alert("백업 파일을 읽지 못했어요.")).finally(() => (t.value = ""));
});

document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const d = b.dataset, c = openId && find(openId);
  if (d.syl) return openSyllabus(d.syl);
  if ("imp" in d) { tab = "import"; openId = null; impSem = nowSem() || "1-2"; render(); scrollTo(0, 0); return; }
  if ("impApply" in d) return importApply();
  if ("back" in d && tab === "import") { tab = "settings"; render(); return; }
  if (d.themeSet) { try { localStorage.setItem(THEME, d.themeSet); } catch {} applyTheme(d.themeSet); document.querySelectorAll("[data-theme-set]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); }); return; }
  if ("wipe" in d) {
    if (!confirm(demo ? "예시 화면을 끝낼까요?" : "담은 과목과 점수를 모두 지울까요?")) return;
    if (demo) { demo = false; state = load(); } else { state = { courses: [] }; save(); }
    tab = "home"; go(); return;
  }
  if (d.full != null) { // 점수 칸에 만점을 넣은 것처럼 처리한다
    const box = document.querySelector(`.cv-score>input[data-item="${d.full}"]`);
    box.value = +c.items[+d.full].max || 100; box.dispatchEvent(new Event("input", { bubbles: true })); return;
  }
  if (d.att) {
    c.att = { ...c.att, [d.att]: Math.max(0, attOf(c)[d.att] + +d.by) };
    applyAtt(c); save(); refresh(c); return;
  }
  if (d.toggle != null) { // 화면을 다시 그리지 않고 그 줄만 펼치기
    const more = b.parentElement.querySelector(".more"), key = c.id + d.toggle;
    more.hidden = !more.hidden;
    more.hidden ? openItems.delete(key) : openItems.add(key);
    b.setAttribute("aria-expanded", !more.hidden);
    b.querySelector("small").textContent = b.querySelector("small").textContent.replace(/[⌃⌄]$/, more.hidden ? "⌄" : "⌃");
    return;
  }
  if (d.spine) { // 첫 번째 탭은 고르기, 고른 책을 다시 누르면 열기
    const box = b.closest("[data-shelf]"), x = find(d.spine);
    if (!("flat" in box.dataset) && !b.classList.contains("on")) {
      picked[box.dataset.shelf] = d.spine;
      box.querySelectorAll(".book").forEach((el) => { el.classList.toggle("on", el === b); el.setAttribute("aria-pressed", el === b); });
      fitSpines();
      follow(b);
      return;
    }
    openId = d.spine; go(); return;
  }
  if (d.gsem) { gradeSem = d.gsem; render(); return; }
  if (d.goal) { state.target = Math.round(Math.min(4.5, Math.max(2, (state.target ?? 4.3) + +d.goal)) * 100) / 100; save(); render(); return; }
  if (d.need) { query = d.need; kind = ""; tab = "add"; go(); return; }
  if (d.needkind) { query = ""; kind = d.needkind; tab = "add"; go(); return; }
  if (d.addto) { addSem = d.addto; tab = "add"; go(); return; }
  if (d.hak) { hak = d.hak; hq = ""; nmax = 30; render(); return; }
  if (d.nf) { nf = d.nf; hq = ""; nmax = 30; render(); return; }
  if ("nmore" in d) { nmax += 30; $("#hk-list").innerHTML = hakList(); return; }
  if (d.tab) { if (d.tab === "grad") { hak = "grad"; hq = ""; } tab = d.tab; openId = null; sheet = false; }
  else if (d.open) openId = d.open;
  else if ("back" in d) openId = null;
  else if ("demo" in d) { demo = true; state = sample(); }
  else if ("exit" in d) { demo = false; state = load(); openId = null; tab = "home"; }
  else if (d.sem) { addSem = d.sem; openSubject = ""; }
  else if (d.flag) { filt[d.flag] = !filt[d.flag]; shown = 30; }
  else if ("sheet" in d) sheet = !sheet;
  else if ("reset" in d) { Object.assign(filt, { cyber: false, free: false, day: "", area: "", dept: "" }); kind = ""; query = ""; }
  else if (d.swap) { // 같은 과목의 다른 분반으로 바꾸기
    const y = courseOf(d.swap), x = inSem().find((c) => c.name === y.name);
    if (!x.grade && x.items.every((i) => i.score === "")) Object.assign(x, makeCourse(y), { id: x.id });
    else Object.assign(x, { code: y.code, enrolled: y.enrolled ?? "" });
    save(); toast(`${x.name} 바꾸는 중`, `${x.name} 분반을 바꿨어요`);
  }
  else if (d.subject) openSubject = openSubject === d.subject ? "" : d.subject;
  else if ("more" in d) shown += 30;
  else if (d.drop) {
    const x = find(d.drop);
    if ((x.grade || x.items.some((i) => i.score !== "")) && !confirm(`${x.name}에 입력한 점수도 같이 지워져요. 뺄까요?`)) return;
    state.courses = state.courses.filter((y) => y !== x); save(); toast(`${x.name} 빼는 중`, `${x.name} 뺐어요`);
  }
  else if (d.view) view = d.view;
  else if (d.past) pastPick = d.past;
  else if (d.kind != null) { kind = d.kind; filt.area = ""; shown = 30; openSubject = ""; }
  else if (d.pick) { const n = makeCourse(window.COURSES.find((x) => x.code === d.pick)); state.courses.push(n); save(); toast(`${n.name} 담는 중`, `${n.name} 담았어요`, n.id); }
  else if ("manual" in d) { const n = makeCourse(null, { name: query.trim() }); state.courses.push(n); openId = n.id; save(); }
  else if (d.del) { if (!confirm("이 과목과 입력한 점수를 지울까요?")) return; state.courses = state.courses.filter((x) => x.id !== d.del); openId = null; save(); }
  else if (d.rm != null) { c.items.splice(+d.rm, 1); save(); }
  else if ("additem" in d) { c.items.push(blank("", 0)); save(); }
  else if ("import" in d) { $("#import").click(); return; }
  else if ("export" in d) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: "application/json" }));
    a.download = "grades-backup.json"; a.click(); URL.revokeObjectURL(a.href);
    return;
  } else return;
  const keep = "rm" in d || "additem" in d || d.pick || d.sem || d.view || d.past || d.gsem || d.kind != null || d.flag || d.swap || "sheet" in d || "reset" in d || d.subject || "more" in d || d.drop;
  if (!keep) { $("#toast").className = ""; go(); return; }
  const opened = keep ? [...document.querySelectorAll("#main details")].map((x) => x.open) : null;
  render();
  if (opened) document.querySelectorAll("#main details").forEach((x, i) => (x.open = opened[i] ?? x.open));
});

// 홍익블루의 파란 배경은 위쪽 문장과 학점 지도가 끝나는 곳까지만 칠한다 (높이가 화면 폭마다 달라서 잰다)
new ResizeObserver(() => {
  const h = document.querySelector("#head");
  if (h) document.body.style.setProperty("--hb", `${Math.round(h.offsetTop + h.offsetHeight)}px`);
}).observe(document.querySelector("#main"));

applyTheme();
render();

addEventListener("hashchange", () => render());
