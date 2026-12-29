// 로그인 + 기기 간 동기화 (Firebase). 로그인하지 않으면 지금처럼 이 브라우저에만 저장한다.
(() => {
  const META = "grad-sync", BACKUP = "grad-backup-before-sync";
  const SDK = "https://www.gstatic.com/firebasejs/10.12.2/firebase-";
  let fb = null, user = null, ref = null, stop = null, timer = 0, busy = false, status = "";

  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const mine = () => JSON.stringify(load());
  const count = (json) => JSON.parse(json).courses.length;
  const meta = () => read(META);
  const remember = (rev, json) => localStorage.setItem(META, JSON.stringify({ uid: user.uid, rev, json }));
  const say = (text) => { status = text; const el = document.querySelector("#sync-status"); if (el) el.textContent = text; };
  const redraw = () => {
    // 입력 중에는 화면을 갈아엎지 않는다
    if (document.activeElement?.matches?.("input,textarea,select")) return document.activeElement.addEventListener("blur", redraw, { once: true });
    render();
  };

  function take(json, rev) {
    const before = mine();
    if (before !== json && count(before)) localStorage.setItem(BACKUP, before);
    remember(rev, json);
    localStorage.setItem(KEY, json);
    if (!demo) { state = load(); if (openId && !find(openId)) openId = null; redraw(); }
    say("동기화했어요");
  }

  // 서버가 마지막으로 본 그대로일 때만 덮어쓴다. 다른 기기가 먼저 바꿨으면 settle() 로 넘긴다
  async function push(force) {
    const json = mine(), base = meta(), rev = newId();
    const theirs = await fb.firestore().runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!force && snap.exists && snap.data().rev !== base?.rev) return snap.data();
      tx.set(ref, { data: json, rev, updatedAt: fb.firestore.FieldValue.serverTimestamp() });
      return null;
    });
    if (theirs) return settle(theirs);
    remember(rev, json);
    say("저장했어요");
  }

  async function settle(remote) {
    const local = mine(), base = meta();
    const sameUser = base?.uid === user.uid, otherUser = base && !sameUser;
    // 다른 계정이 쓰던 브라우저: 그 내용을 이 계정에 올리지 않는다
    if (otherUser) {
      if (remote) return take(remote.data, remote.rev);
      take(JSON.stringify({ courses: [] }), "");
      return;
    }
    if (!remote) return count(local) ? push(true) : remember("", local);
    if (remote.data === local) { remember(remote.rev, local); return say("동기화했어요"); }
    if (!count(local) && !sameUser) return take(remote.data, remote.rev);
    if (sameUser && local === base.json) return take(remote.data, remote.rev);
    if (sameUser && remote.rev === base.rev) return push(true);
    const useServer = confirm(`서버(${count(remote.data)}과목)와 이 기기(${count(local)}과목)의 내용이 달라요.\n확인: 서버 내용을 가져와요\n취소: 이 기기 내용을 서버에 올려요`);
    if (useServer) return take(remote.data, remote.rev);
    localStorage.setItem(BACKUP, remote.data);
    return push(true);
  }

  // 한 번에 하나씩만. 실패하면 로컬은 그대로 두고 다음 기회에 다시 맞춘다
  let queue = Promise.resolve();
  const run = (job) => (queue = queue.then(job).catch((e) => { console.warn("sync", e); say("연결이 안 돼요. 이 기기에는 저장됐어요"); }));
  const sync = () => run(async () => {
    if (!user) return;
    const snap = await ref.get({ source: "server" });
    await settle(snap.exists ? snap.data() : null);
  });

  window.onSaved = () => {
    if (!user) return;
    clearTimeout(timer);
    timer = setTimeout(() => run(() => (mine() === meta()?.json ? null : push(false))), 1200);
  };

  function signedIn(next) {
    stop?.(); stop = null; user = next; ref = null;
    if (user) {
      ref = fb.firestore().collection("users").doc(user.uid);
      say("맞춰보는 중…");
      sync().then(() => {
        if (user !== next) return;
        stop = ref.onSnapshot((snap) => {
          if (snap.metadata.hasPendingWrites || snap.metadata.fromCache || !snap.exists) return;
          if (snap.data().rev !== meta()?.rev) run(() => settle(snap.data()));
        });
      });
    } else say("");
    if (tab === "settings" && !openId) render();
  }

  window.startSync = (sdk) => {
    fb = sdk;
    fb.auth().onAuthStateChanged(signedIn);
    addEventListener("online", sync);
  };

  window.accountBlock = () => {
    if (!fb && !window.FIREBASE_CONFIG) return "";
    return `<h2>계정</h2><div class="list">${user
      ? `<button class="row action" data-logout>로그아웃</button></div><p class="hint">${esc(user.email || "")} · <span id="sync-status">${esc(status)}</span></p>`
      : `<button class="row action" data-login>Google로 로그인</button></div><p class="hint">로그인하면 다른 기기에서도 같은 내용을 볼 수 있어요.</p>`}`;
  };

  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-login]") && fb) {
      fb.auth().signInWithPopup(new fb.auth.GoogleAuthProvider()).catch((err) => alert(`로그인하지 못했어요. (${err.code || err.message})`));
    } else if (e.target.closest("[data-logout]") && fb) fb.auth().signOut();
  });

  if (window.FIREBASE_CONFIG) {
    const add = (name) => new Promise((ok, no) => document.head.append(Object.assign(document.createElement("script"), { src: `${SDK}${name}-compat.js`, onload: ok, onerror: no })));
    add("app").then(() => Promise.all([add("auth"), add("firestore")])).then(() => {
      firebase.initializeApp(window.FIREBASE_CONFIG);
      startSync(firebase);
    }).catch(() => console.warn("sync: SDK 를 불러오지 못했어요"));
  }
})();
