/* Trang xem phim: /xem/<slug>/phan-<n>/tap-<n> */
(() => {
  // Link trang xem: [, slug, số phần, số tập]. Đọc lại mỗi lần dùng vì đổi tập trong trang sẽ đổi link.
  const parse = path => decodeURIComponent(path).match(/^\/xem\/([^/]+)(?:\/phan-(\d+)\/tap-(\d+))?\/?$/) || [];
  const slug = parse(location.pathname)[1] || "";
  let ptimer, leave = null, drawn = 0;
  /* ----- Chế độ rạp (khung phim rộng hết trang) và toàn màn hình, giống YouTube. Phím tắt: T, F ----- */
  const IC = {
    th: '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="1.5" y="5" width="17" height="10" rx="1.5"/></svg>',
    thOff: '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4.5" width="12" height="11" rx="1.5"/></svg>',
    fsOff: '<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M6 2v4H2M10 2v4h4M14 10h-4v4M2 10h4v4"/></svg>'
  };
  const THEATER_KEY = "p3_theater";
  let theater = localStorage.getItem(THEATER_KEY) === "1";
  const isFS = () => !!document.fullscreenElement;
  function syncModeButtons() {
    document.body.classList.toggle("theater", theater);
    document.querySelectorAll("[data-mode=th]").forEach(b => { b.innerHTML = theater ? IC.thOff : IC.th; b.title = (theater ? "Thoát chế độ rạp" : "Chế độ rạp") + " (t)"; b.setAttribute("aria-label", b.title); });
    document.querySelectorAll("[data-mode=fs]").forEach(b => { b.innerHTML = isFS() ? IC.fsOff : I.fs; b.title = (isFS() ? "Thoát toàn màn hình" : "Toàn màn hình") + " (f)"; b.setAttribute("aria-label", b.title); });
  }
  function toggleTheater() {
    theater = !theater; localStorage.setItem(THEATER_KEY, theater ? "1" : "0"); syncModeButtons();
    if (theater) $("pl")?.scrollIntoView({block: "nearest"});
  }
  function toggleFS() {
    const pl = $("pl"); if (!pl) return;
    const fail = () => toast("Trình duyệt không cho phép toàn màn hình ở đây.");
    try { isFS() ? document.exitFullscreen() : (pl.requestFullscreen ? pl.requestFullscreen().then(lockLandscape, fail) : ($("vid")?.webkitEnterFullscreen?.() ?? fail())); } catch (_) { fail(); }
  }
  // Điện thoại/máy tính bảng: vào toàn màn hình thì tự xoay ngang như YouTube, thoát thì trả lại hướng cũ.
  // (Video quay dọc thì giữ nguyên. iPhone dùng toàn màn hình gốc của Safari, xoay theo cảm biến của máy.)
  const isTouch = () => matchMedia("(pointer: coarse)").matches;
  function lockLandscape() {
    const v = $("vid"), o = screen.orientation;
    if (!isTouch() || !o?.lock || (v && v.videoHeight > v.videoWidth)) return;
    o.lock("landscape").catch(() => {});
  }
  document.addEventListener("fullscreenchange", () => { if (!isFS()) try { screen.orientation?.unlock?.(); } catch (_) {} });
  /* ----- Hết video mới hiện khung "Tập tiếp theo" trên khung phim. Bật tự chuyển tập thì đếm ngược 5 giây, có nút Huỷ.
     Công tắc bật/tắt ở 3 chỗ, luôn khớp nhau: trên video, trong khung cuối tập, dưới tên tập. Mặc định bật, nhớ lựa chọn. ----- */
  const AUTO_KEY = "p3_autonext";
  let autoNext = localStorage.getItem(AUTO_KEY) !== "0", nextTimer = null, atEnd = null; // atEnd: [link, tên] của khung đang hiện
  const autoSwitch = cls => `<button type="button" class="aut ${cls}" data-auto role="switch" aria-checked="${autoNext}" aria-label="Tự chuyển tập" title="Tự chuyển sang tập tiếp theo khi xem hết"><span>Tự chuyển tập</span><i></i></button>`;
  function cancelNext() { clearInterval(nextTimer); nextTimer = atEnd = null; $("nxo")?.remove(); }
  function startNext(href, label) {
    if (!href) return;
    cancelNext(); atEnd = [href, label];
    let n = 5;
    $("pl").insertAdjacentHTML("beforeend", `<div class="nxo" id="nxo"><small>Tập tiếp theo</small><b>${esc(label)}</b>${autoSwitch("")}${autoNext ? `<div class="cd">Tự chuyển sau <span id="nxs">${n}</span> giây</div>` : ""}<div class="nb"><a class="btn p sm" href="${href}" data-autoplay>${I.play}Xem ngay</a><button type="button" class="btn o sm" id="nxc">${autoNext ? "Huỷ" : "Đóng"}</button></div></div>`);
    if (!autoNext) return;
    nextTimer = setInterval(() => {
      n--; const el = $("nxs"); if (el) el.textContent = n;
      if (n <= 0) { cancelNext(); go(href, {play: true}); }
    }, 1000);
  }
  function toggleAuto() {
    autoNext = !autoNext; localStorage.setItem(AUTO_KEY, autoNext ? "1" : "0");
    if (atEnd) startNext(...atEnd); // đang ở cuối tập: bật thì đếm ngược luôn, tắt thì dừng đếm
    document.querySelectorAll("[data-auto]").forEach(b => b.setAttribute("aria-checked", autoNext));
    toast(autoNext ? "Hết tập sẽ tự chuyển sang tập tiếp theo" : "Đã tắt tự chuyển tập");
  }
  document.addEventListener("click", e => {
    if (e.target.closest("#nxc")) { if (nextTimer) toast("Đã huỷ tự chuyển tập"); cancelNext(); return; }
    const a = e.target.closest("#app a[href]");
    if (a && !e.defaultPrevented && e.button === 0 && !(e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) && canSwap(a.pathname)) {
      e.preventDefault();
      return go(a.href, {play: "autoplay" in a.dataset || !player.v.paused, top: true});
    }
    if (e.target.closest("[data-autoplay]")) sessionStorage.setItem("p3_autoplay", "1");
    if (e.target.closest("[data-auto]")) toggleAuto();
  });

  /* ----- Bấm vào khung phim: phát / tạm dừng. Bấm đúp: toàn màn hình (giống YouTube) ----- */
  function bindSurface(el, toggle, skip) {
    let t;
    el.addEventListener("click", e => { if (skip(e)) return; clearTimeout(t); t = setTimeout(toggle, 200); });
    el.addEventListener("dblclick", e => { if (skip(e)) return; clearTimeout(t); toggleFS(); });
  }

  /* ----- Tua theo bước (5/10/15/30/60 giây) + menu cài đặt ⚙ tiếng Việt.
     Video thật: ẩn menu ⋮ của trình duyệt (tốc độ, tải xuống, hình trong hình đều có trong ⚙),
     thêm cụm nút nổi góc trên bên phải: ⚙, chế độ rạp, toàn màn hình. Tua bằng phím ← → hoặc thanh thời gian. ----- */
  const STEP_KEY = "p3_seek_step", STEPS = [5, 10, 15, 30, 60], RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
  let step = STEPS.includes(+localStorage.getItem(STEP_KEY)) ? +localStorage.getItem(STEP_KEY) : 10;
  let ctl = null; // trình phát hiện tại: {seek(giây), rate(), setRate(x), pip?, download?}
  const gearBtn = cls => `<button type="button" class="${cls}" data-vset title="Cài đặt">${I.gear}</button>`;
  function flash(text, right) {
    const pl = $("pl"); if (!pl) return;
    pl.querySelector(".flash")?.remove();
    pl.insertAdjacentHTML("beforeend", `<div class="flash" style="left:${right ? 75 : 25}%">${text}</div>`);
    setTimeout(() => pl.querySelector(".flash")?.remove(), 800);
  }
  function doSeek(dir) { if (!ctl) return; ctl.seek(dir * step); flash(`${dir < 0 ? "−" : "+"}${step} giây`, dir > 0); }
  function drawSettings() {
    const box = $("vset"); if (!box || !ctl) return;
    const r = ctl.rate();
    box.innerHTML = `<h4>Tốc độ phát</h4><div class="opts">${RATES.map(x => `<button type="button" data-rate="${x}" class="${x === r ? "on" : ""}">${x === 1 ? "Bình thường" : x + "x"}</button>`).join("")}</div>
      <h4 class="kb">Bước tua</h4><div class="opts kb">${STEPS.map(x => `<button type="button" data-step="${x}" class="${x === step ? "on" : ""}">${x} giây</button>`).join("")}</div>
      ${ctl.pip ? `<button type="button" class="it" id="pipbtn">${I.fs}${document.pictureInPictureElement ? "Thoát hình trong hình" : "Hình trong hình"}</button>` : ""}
      ${ctl.download ? `<a class="it" href="${esc(ctl.download)}" target="_blank" rel="noopener" download>${I.down}Tải video</a>` : ""}`;
  }
  function toggleSettings(force) {
    const pl = $("pl"); if (!pl) return;
    let box = $("vset");
    if (box && force !== true) { box.remove(); return; }
    if (!box) { pl.insertAdjacentHTML("beforeend", '<div class="vset" id="vset"></div>'); }
    drawSettings();
  }
  document.addEventListener("click", async e => {
    const t = e.target;
    if (t.closest("[data-vset]")) return toggleSettings();
    const r = t.closest("[data-rate]");
    if (r && ctl) { ctl.setRate(+r.dataset.rate); drawSettings(); toast(`Tốc độ phát: ${+r.dataset.rate === 1 ? "bình thường" : r.dataset.rate + "x"}`); return; }
    const st = t.closest("[data-step]");
    if (st) {
      step = +st.dataset.step; localStorage.setItem(STEP_KEY, step);
      drawSettings(); toast(`Mỗi lần tua ${step} giây`); return;
    }
    if (t.closest("#pipbtn") && ctl?.pip) { try { await ctl.pip(); } catch (_) { toast("Trình duyệt không hỗ trợ hình trong hình."); } $("vset")?.remove(); return; }
    if (!t.closest("#vset")) $("vset")?.remove();
  });
  addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input,textarea,select,[contenteditable]")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); doSeek(e.key === "ArrowLeft" ? -1 : 1); }
  });

  const modeBar = next => `<div class="vm">${next ? autoSwitch("") : ""}${gearBtn("")}<button type="button" data-mode="th"></button><button type="button" data-mode="fs"></button></div>`;
  /* ----- Âm lượng dạng thanh dọc: thay nút loa + thanh ngang của trình duyệt (CSS .vv ẩn phần gốc).
     Chỉ dùng trên Chrome/Edge/Cốc Cốc... có chuột: trình duyệt khác không ẩn được phần gốc, điện thoại chỉnh bằng phím cứng. ----- */
  const MUTED = I.vol.replace("M11.5 5.5a3.5 3.5 0 0 1 0 5", "M11.5 6.2l3.6 3.6M15.1 6.2l-3.6 3.6");
  const CHROMIUM = /Chrom(e|ium)\//.test(navigator.userAgent);
  function bindVolume(pl, v) {
    if (!CHROMIUM || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
    pl.classList.add("vv");
    pl.insertAdjacentHTML("beforeend", '<div class="vol"><button type="button"></button><div class="vp"><input type="range" min="0" max="100" step="5" aria-label="Âm lượng" aria-orientation="vertical"></div></div>');
    const box = pl.querySelector(".vol"), b = box.querySelector("button"), sl = box.querySelector("input");
    const draw = () => {
      const x = v.muted ? 0 : Math.round(v.volume * 100);
      if (+sl.value !== x) sl.value = x;
      sl.style.setProperty("--v", x + "%");
      b.innerHTML = x ? I.vol : MUTED; b.title = x ? "Tắt tiếng" : "Bật tiếng"; b.setAttribute("aria-label", b.title);
    };
    sl.addEventListener("input", () => { v.volume = sl.value / 100; v.muted = !+sl.value; });
    b.addEventListener("click", () => {
      if (v.muted || !v.volume) { v.muted = false; if (!v.volume) v.volume = 0.5; } else v.muted = true;
    });
    v.addEventListener("volumechange", draw); draw();
    // Đang phát mà chuột đứng yên 3 giây thì ẩn, cùng lúc với thanh điều khiển của trình duyệt
    let idle;
    pl.addEventListener("pointermove", () => { pl.classList.remove("idle"); clearTimeout(idle); idle = setTimeout(() => pl.classList.add("idle"), 3000); });
  }
  document.addEventListener("fullscreenchange", syncModeButtons);
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-mode]"); if (!b) return;
    b.dataset.mode === "th" ? toggleTheater() : toggleFS();
  });
  addEventListener("keydown", e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input,textarea,select,[contenteditable]")) return;
    const k = e.key.toLowerCase();
    if (k === "t" && !isFS()) { e.preventDefault(); toggleTheater(); }
    else if (k === "f") { e.preventDefault(); toggleFS(); }
  });
  // Rời trang (đóng tab, bấm sang trang khác): lưu vị trí đang xem lần cuối
  addEventListener("pagehide", () => { if (leave) leave(); });
  // Điện thoại có thể tắt hẳn trang chạy nền mà không báo pagehide, nên lưu luôn khi trang bị ẩn
  document.addEventListener("visibilitychange", () => { if (document.hidden && leave) leave(); });

  /* ----- Nhịp lưu lịch sử xem (PUT /api/me/history). Muốn gọi thưa hay dày hơn thì đổi SAVE_EVERY ----- */
  const SAVE_EVERY = 5 * 60 * 1000; // đang phát: 5 phút một lần, tua không tính thêm
  const PAUSE_WAIT = 2 * 1000;       // tạm dừng: chờ 2 giây, vì kéo thanh thời gian cũng làm video dừng một thoáng
  const PAUSE_GAP = 10 * 1000;       // bấm dừng/phát liên tục: các lần lưu do tạm dừng cách nhau ít nhất 10 giây
  // tick(): gọi thoải mái khi đang phát; paused(at): at() trả về vị trí, null là thôi không lưu; now(): lưu ngay (đổi tập, hết video, rời trang)
  function saver(send) {
    let sentAt = 0, sent = -1, wait;
    const now = (pos, dur, keepalive) => {
      clearTimeout(wait);
      if (Math.round(pos) === sent) return; // chỗ này vừa lưu rồi
      sent = Math.round(pos); sentAt = Date.now();
      send(pos, dur, keepalive);
    };
    return {
      now,
      tick(pos, dur) { sentAt ||= Date.now(); if (Date.now() - sentAt >= SAVE_EVERY) now(pos, dur); },
      paused(at) {
        clearTimeout(wait);
        const gap = sent < 0 ? 0 : sentAt + PAUSE_GAP - Date.now();
        wait = setTimeout(() => { const pos = at(); if (pos !== null) now(...pos); }, Math.max(PAUSE_WAIT, gap));
      },
    };
  }

  // Trong trang này s, e là vị trí trong danh sách, bắt đầu từ 1. Link, tên hiện ra và lịch sử xem dùng số thật (phần 1, 3... tập 1, 2, 5...).
  // Đổi số trong link thành vị trí. null = không có tập này (chưa có, đang tạm ẩn hoặc đã đổi số).
  function locate(m, path = location.pathname) {
    const p = parse(path), wantS = +p[2], wantE = +p[3]; // link không ghi số thì mở tập đầu tiên
    if (!p[2]) return [1, 1];
    if (!m.S) return [Math.min(Math.max(wantS, 1), nS(m)), wantE];
    const s = m.S.findIndex(x => x.n === wantS), e = s < 0 ? -1 : m.S[s].eps.findIndex(x => x.number === wantE);
    return e < 0 ? null : [s + 1, e + 1];
  }
  const epNum = (m, s, i) => m.S?.[s-1]?.eps[i-1]?.number ?? i;
  const WI = (m, s, i) => W(m, sNum(m, s), epNum(m, s, i));
  const label = (m, s, i) => epName(m, sNum(m, s), epNum(m, s, i));

  // keep: đổi tập trong trang. Giữ nguyên khung phim #pl (đưa ra khỏi trang là trình duyệt thoát toàn màn hình), chỉ thay phần còn lại.
  function render(html, keep) {
    if (!keep) return setMain(html);
    const tmp = document.createElement("div"), pl = player.pl, y = document.querySelector(".el")?.scrollTop || 0;
    tmp.innerHTML = html;
    const wrap = tmp.querySelector(".wrap");
    wrap.querySelector("#pl").remove();
    document.querySelector(".wtop").replaceWith(tmp.querySelector(".wtop"));
    while (pl.nextSibling) pl.nextSibling.remove();
    pl.parentNode.append(...wrap.childNodes);
    document.querySelector(".el").scrollTop = y;
  }

  function view(m, s, e, keep) {
    clearInterval(ptimer); leave = null; cancelNext(); ctl = null;
    const turn = ++drawn;
    const S=nS(m);s=Math.min(Math.max(s,1),S);const E=nE(m,s);e=Math.min(Math.max(e,1),E);
    const url=m.S?.[s-1]?.eps[e-1]?.video_url;
    const name=(s,i)=>m.S?.[s-1]?.eps[i-1]?.name||(m.ep?"Tập "+epNum(m,s,i):"FULL");
    const nxt=e<E?[s,e+1]:s<S?[s+1,1]:null;
    const total=m.ep?(40+((m.id*7+s*3+e*5)%20))*60:7080;
    const t=x=>{const h=Math.floor(x/3600),mi=Math.floor(x%3600/60),se=Math.floor(x%60);return (h?h+":"+pad(mi):mi)+":"+pad(se)};
    document.title = `${m.t} - ${label(m,s,e)} · Phim3D`;
    render(`<div class="wtop"><div class="h"><b>${esc(m.t)}</b><small>${label(m,s,e)}</small></div>
</div>
    <div class="wrap"><div class="pl ${url?"load":""}" id="pl"><div class="art">${art(m,1600,900,false)}</div><div class="ov"><b>${esc(m.t)}</b>${label(m,s,e)}</div>
     <button class="big" id="big" aria-label="Phát">${I.play.replace(/18/g,"30")}</button>
     <div class="cb"><div class="tr" id="tr"><div><i id="pg"></i></div></div><div class="row2">
      <button class="ib" id="pp" aria-label="Phát/Dừng">${I.play}</button>${nxt?`<a class="ib" href="${WI(m,nxt[0],nxt[1])}" aria-label="Tập tiếp theo">${I.nx}</a>`:""}<button class="ib" id="vol" aria-label="Âm lượng">${I.vol}</button>
      <span class="tm"><b id="tm">0:00</b> <span>/ ${t(total)}</span></span><span style="flex:1"></span>
      ${gearBtn("ib")}<button class="ib" data-mode="th"></button><button class="ib" data-mode="fs"></button></div></div></div>
     <div class="wb"><div>
      <a class="bc" href="${D(m)}">${esc(m.t)} ›</a>
      <h1>${label(m,s,e)}</h1>
      <div class="meta"><span>${I.srv} Máy chủ riêng</span><span class="chip g chip s">Bản dịch 6.0</span><span>${dur(m,s,e)}</span><span>Phát hành ${day0(m,s,e)}</span><span>${fmt(views(m))} lượt xem</span></div>
      <p style="color:#d7e0e1">${esc(m.d)}</p>
      <div class="acts">${ub("saved",m)}${ub("follows",m)}<a class="btn o sm" href="${D(m)}">Tất cả các tập</a>${nxt?`<a class="btn c sm" href="${WI(m,nxt[0],nxt[1])}">${I.nx}Tập tiếp theo</a>`:""}${nxt?autoSwitch("btn o sm"):""}<button class="btn yo sm" data-report>${I.flag}Báo lỗi</button></div>
     </div>
     <aside class="sp"><div class="top"><a ${s>1?`href="${WI(m,s-1,1)}"`:""} class="${s>1?"":"x"}" aria-label="Phần trước">${I.l}</a><div><b>Phần ${sNum(m,s)}</b><small>${E} tập · Đang xem</small></div><a ${s<S?`href="${WI(m,s+1,1)}"`:""} class="${s<S?"":"x"}" aria-label="Phần sau">${I.r}</a></div>
      <div class="ssr">${Array.from({length:S},(_,i)=>`<a href="${WI(m,i+1,1)}" class="${i+1===s?"on":""}">Phần ${sNum(m,i+1)}</a>`).join("")}</div>
      <div class="el">${Array.from({length:E},(_,i)=>`<a class="ei ${i+1===e?"on":""}" href="${WI(m,s,i+1)}">${thumb(m,s,i+1,i+1===e)}<div><div class="cs"><span class="chip chip s">NGUỒN RIÊNG</span><span class="chip y chip s">${m.id%2?"PHỤ ĐỀ":"THUYẾT MINH"}</span>${i+1===e?'<span class="now">Đang xem</span>':""}</div><h3>${esc(name(s,i+1))}</h3><time>${day0(m,s,i+1)}</time></div></a>`).join("")}</div>
      ${s<S?`<a class="nx" href="${WI(m,s+1,1)}">▷ Xem Phần ${sNum(m,s+1)} · ${nE(m,s+1)} tập</a>`:(m.api?m.next:m.ep)?`<div class="nx muted">Phần ${m.next?.number??sNum(m,S)+1} đang được xử lý</div>`:""}
     </aside></div>
     ${comments(!m.api)}
    </div>`, keep);
    P3.cmt = {id: m.id, season: sNum(m, s), episode: epNum(m, s, e)};
    P3.rep = {...P3.cmt, label: `${m.t} · Phần ${P3.cmt.season} · Tập ${P3.cmt.episode}`};
    syncModeButtons();
    if (APIMODE) loadComments();
    // Trang đã hiện đủ. Trình phát chờ thêm lịch sử xem (nếu đã đăng nhập) để bắt đầu đúng chỗ xem dở.
    movieProgress(m.id).then(prog => { if (turn === drawn) startPlayer(m, s, e, url, prog, nxt, total, t); });
  }

  function startPlayer(m, s, e, url, prog, nxt, total, t) {
    const key = (s, n) => s + "-" + n, P = {}, SN = sNum(m, s);
    prog.forEach(h => { P[key(h.season, h.episode)] = h; });
    document.querySelectorAll(".el .ei .thumb").forEach((el, i) => el.insertAdjacentHTML("beforeend", progBar(P[key(SN, epNum(m, s, i + 1))])));
    // Vị trí đã lưu của tập này (bỏ qua nếu mới xem vài giây hoặc đã xem gần hết)
    const EN = epNum(m, s, e), sv = P[key(SN, EN)];
    const resume = sv && sv.position > 5 && (!sv.duration || sv.position < sv.duration - 15) ? sv.position : 0;
    const save = saver((pos, d, ka) => saveProgress(m.id, SN, EN, pos, d, ka));
    const next = nxt ? {href: WI(m, nxt[0], nxt[1]), label: label(m, nxt[0], nxt[1])} : null;
    // Đến từ tự chuyển tập / "Xem ngay": tự phát luôn
    const auto = sessionStorage.getItem("p3_autoplay") === "1"; sessionStorage.removeItem("p3_autoplay");
    if (url) return playReal(url, resume, save, next, auto);
    // Chưa có video thật: trình phát giả lập để xem bố cục
    let cur=Math.min(resume,total),on=false,played=false;const pl=$("pl"),pg=$("pg"),tm=$("tm"),pp=$("pp");
    const draw=()=>{pg.style.width=cur/total*100+"%";tm.textContent=t(cur)};
    const tog=()=>{on=!on;played=true;pl.classList.toggle("playing",on);pp.innerHTML=on?I.pause:I.play;clearInterval(ptimer);
      if(on){cancelNext();ptimer=setInterval(()=>{cur=Math.min(total,cur+rate);draw();save.tick(cur,total);if(cur>=total){tog();save.now(cur,total);if(next)startNext(next.href,next.label)}},1000)}else save.paused(()=>on?null:[cur,total])};
    let rate=1;
    ctl={seek:d=>{cur=Math.max(0,Math.min(total,cur+d));draw()},rate:()=>rate,setRate:x=>{rate=x}};
    leave=()=>{if(played)save.now(cur,total,true)};
    if(cur){draw();toast("Xem tiếp từ "+tfmt(cur))}
    $("big").onclick=tog;pp.onclick=tog;
    // !isConnected: bấm trúng biểu tượng của nút phát, nút vừa đổi biểu tượng nên phần tử được bấm không còn trong trang
    bindSurface(pl,tog,e=>!e.target.isConnected||!!e.target.closest(".cb,.vm,.big,.nxo,.vset,a,button"));
    if(auto)tog();
    $("tr").onclick=ev=>{const r=ev.currentTarget.getBoundingClientRect();cur=Math.round((ev.clientX-r.left)/r.width*total);draw()};
    $("vol").onclick=ev=>{const b=ev.currentTarget;b.style.opacity=b.style.opacity==="0.4"?"1":"0.4";toast(b.style.opacity==="1"?"Đã bật tiếng":"Đã tắt tiếng")};
  }

  /* ----- Tự nối lại khi video lỗi giữa chừng -----
     Link video (Hugging Face) chuyển hướng sang link CDN chỉ sống một thời gian. Dừng lâu rồi phát tiếp, trình duyệt vẫn dùng
     link CDN cũ, bị từ chối và trình phát chết hẳn. Đặt lại src để lấy link mới rồi tua về đúng chỗ, không phải tải lại trang.
     load(lần) nạp nguồn video. Trả về {busy(): đang nối lại, at(): vị trí cần quay về, fail(): báo lỗi từ bên ngoài, reset(): bắt đầu tập khác}. */
  const RETRY_WAIT = [0, 2000, 5000], STALL = 15000;
  function autoRecover(pl, v, load) {
    let tries = 0, want = false, had = false, rec = null, okAt = 0, wait, stall;
    const gone = () => !v.isConnected;
    v.addEventListener("play", () => { want = true; });
    v.addEventListener("pause", () => { if (!v.error && !rec) want = false; }); // Chrome tự dừng khi lỗi: không tính là người xem bấm dừng
    v.addEventListener("loadedmetadata", () => { had = true; if (rec?.seek) v.currentTime = rec.at; });
    v.addEventListener("canplay", () => { rec = null; $("verr")?.remove(); });
    // Chỉ coi là đã ổn khi xem được thêm 10 giây, để video hỏng ở một chỗ không bị nạp lại mãi
    v.addEventListener("timeupdate", () => { if (!rec && tries && v.currentTime > okAt + 10) tries = 0; });
    function reload() {
      if (gone()) return;
      $("verr")?.remove();
      v.defaultPlaybackRate = v.playbackRate; // nạp lại nguồn sẽ đưa tốc độ về mặc định
      load(tries);
      if (want) v.play().catch(() => {});
      watch();
    }
    function fail() {
      if (gone() || v.ended) return;
      clearTimeout(wait); clearTimeout(stall);
      // had = false: video chưa mở được lần nào, vị trí xem dở do playReal lo
      if (!rec) { rec = {at: v.currentTime, seek: had}; okAt = rec.at; }
      if (tries >= RETRY_WAIT.length) return giveUp();
      if (tries) toast("Đang kết nối lại video...");
      wait = setTimeout(reload, RETRY_WAIT[tries++]);
    }
    function giveUp() {
      cancelNext(); $("verr")?.remove();
      pl.insertAdjacentHTML("beforeend", `<div class="nxo" id="verr" role="alert"><b>Không tải được video</b><div class="cd">Kiểm tra kết nối mạng rồi thử lại.</div><div class="nb"><button type="button" class="btn p sm">Thử lại</button></div></div>`);
      $("verr").querySelector("button").onclick = retry;
    }
    const retry = () => { tries = 1; want = true; reload(); };
    addEventListener("online", () => { if ($("verr") && !gone()) retry(); });
    v.addEventListener("error", fail);
    // Kẹt mà trình duyệt không báo lỗi: đang chờ dữ liệu nhưng 15 giây liền không nhận được gì
    const stuck = () => !v.ended && !v.error && (v.seeking || (!v.paused && v.readyState < 3));
    function watch() { clearTimeout(stall); if (stuck()) stall = setTimeout(() => { if (stuck()) fail(); }, STALL); }
    ["play", "pause", "playing", "waiting", "seeking", "seeked", "canplay", "progress"].forEach(ev => v.addEventListener(ev, watch));
    const reset = () => { clearTimeout(wait); clearTimeout(stall); tries = 0; want = had = false; rec = null; $("verr")?.remove(); };
    return {busy: () => !!rec, at: () => rec && rec.seek ? rec.at : v.currentTime, fail, reset};
  }

  // Trình phát video thật. Tạo một lần cho mỗi khung phim; đổi tập trong trang thì dùng lại đúng thẻ video đó để giữ
  // toàn màn hình, hình trong hình, tốc độ, âm lượng. ep là tập đang mở: {url, resume, save, next, auto, turn, ready, played, dur}
  let player = null; // {pl, v, open(ep)}
  function playReal(url, resume, save, next, auto) {
    if (!player?.v.isConnected) player = createPlayer($("pl"));
    player.open({url, resume, save, next, auto, turn: drawn, ready: false, played: false, dur: 0});
  }

  function createPlayer(pl) {
    pl.classList.remove("load");
    pl.innerHTML = '<video id="vid" controls playsinline controlslist="nofullscreen nodownload noplaybackrate" style="width:100%;height:100%;background:#000"></video>' + modeBar();
    const v = $("vid");
    bindVolume(pl, v);
    let ep, hls;
    const canSave = () => ep.ready && ep.played && !rv.busy();
    v.addEventListener("loadedmetadata", () => {
      if (ep.ready) return; // nối lại video đang xem dở: autoRecover lo
      ep.ready = true;
      const {resume} = ep;
      if (resume && (!v.duration || resume < v.duration - 5)) { v.currentTime = resume; toast("Xem tiếp từ " + tfmt(resume)); }
      // Trình duyệt chặn tự phát có tiếng (hay gặp trên điện thoại): phát tắt tiếng, vẫn không được thì chờ người xem bấm
      if (ep.auto) v.play().catch(e => {
        if (e.name !== "NotAllowedError") return;
        v.muted = true;
        v.play().then(() => toast("Trình duyệt chặn tiếng khi tự phát. Bấm loa để bật tiếng."), () => { v.muted = false; toast("Bấm vào video để phát"); });
      });
    });
    v.addEventListener("play", () => { ep.played = true; cancelNext(); });
    v.addEventListener("seeking", () => { if (!v.ended) cancelNext(); }); // hết video rồi tua lùi lại
    // Trình duyệt hiện nút ⋮ khi video dùng được hình trong hình: CSS .noov đẩy nút đó ra ngoài khung.
    // Không dùng disablePictureInPicture vì sẽ khoá luôn hình trong hình của chính trình duyệt.
    if (CHROMIUM && document.pictureInPictureEnabled) v.addEventListener("loadedmetadata", () => pl.classList.toggle("noov", v.videoWidth > 0));
    // Nút ⚙ hiện rõ khi video đang dừng, tự ẩn khi đang phát (rê chuột vào khung phim để hiện lại)
    const sync = () => pl.classList.toggle("playing", !v.paused && !v.ended);
    ["play", "pause", "ended"].forEach(ev => v.addEventListener(ev, sync));
    // Tốc độ đổi từ nơi khác (trình duyệt, tiện ích) thì menu ⚙ cũng cập nhật theo
    v.addEventListener("ratechange", drawSettings);
    // Bấm vào hình: phát/dừng. Bỏ qua thanh điều khiển của trình duyệt (khoảng 56px dưới cùng).
    // Firefox tự phát/dừng khi bấm vào video: ghi trạng thái lúc nhấn chuột để không đảo 2 lần.
    let before = true;
    v.addEventListener("pointerdown", () => { before = v.paused; });
    bindSurface(pl, () => { if (v.paused !== before) return; v.paused ? v.play().catch(() => {}) : v.pause(); },
      e => !!e.target.closest(".vm,.vol,.nxo,.vset") || e.clientY > v.getBoundingClientRect().bottom - 56);
    // Lưu theo nhịp của saver() khi đang phát, khi dừng hẳn và khi xem hết
    v.addEventListener("timeupdate", () => { if (canSave() && !v.paused) ep.save.tick(v.currentTime, v.duration); });
    v.addEventListener("pause", () => { 
      const mine = ep;
      if (canSave() && !v.ended) ep.save.paused(() => ep === mine && v.paused && !v.ended && canSave() ? [v.currentTime, v.duration] : null);
    });
    v.addEventListener("ended", () => { ep.save.now(v.duration, v.duration); if (ep.next && ep.turn === drawn) startNext(ep.next.href, ep.next.label); });
    v.addEventListener("durationchange", () => { if (v.duration) ep.dur = v.duration; });

    function loadHls() {
      hls = new Hls(); hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) rv.fail(); }); hls.loadSource(ep.url); hls.attachMedia(v);
    }
    function load(n) {
      const {url} = ep;
      hls?.destroy(); hls = null;
      if (/\.m3u8(\?|$)/.test(url) && !v.canPlayType("application/vnd.apple.mpegurl")) {
        if (window.Hls) return loadHls();
        const sc = document.createElement("script"), mine = ep;
        sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.6.19/dist/hls.min.js"; sc.onload = () => { if (ep === mine) loadHls(); }; sc.onerror = () => toast("Không tải được trình phát HLS."); document.head.appendChild(sc);
        return;
      }
      // Từ lần thử thứ 2 thêm tham số để không dùng lại phản hồi hỏng trong bộ nhớ đệm
      v.src = n > 1 ? url + (url.includes("?") ? "&" : "?") + "_r=" + Date.now() : url;
    }
    const rv = autoRecover(pl, v, load);

    function open(x) {
      cancelNext(); $("vset")?.remove();
      ep = x;
      rv.reset();
      v.defaultPlaybackRate = v.playbackRate; // đổi nguồn sẽ đưa tốc độ về mặc định
      pl.querySelector(".vm").outerHTML = modeBar(x.next);
      syncModeButtons();
      ctl = {
        seek: d => { v.currentTime = Math.max(0, Math.min(v.duration || Infinity, v.currentTime + d)); },
        rate: () => v.playbackRate, setRate: x => { v.playbackRate = x; },
        pip: document.pictureInPictureEnabled ? () => document.pictureInPictureElement ? document.exitPictureInPicture() : v.requestPictureInPicture() : null,
        download: x.url,
      };
      leave = () => { if (x.ready && x.played && !v.ended) x.save.now(rv.at(), x.dur, true); };
      load(0);
    }
    return {pl, v, open};
  }

  /* ----- Đổi tập ngay trong trang (giữ toàn màn hình). Không đổi được thì mở trang tập như bình thường ----- */
  let nav = 0;
  const epUrl = (m, at) => m.S?.[at[0]-1]?.eps[at[1]-1]?.video_url;
  function canSwap(path) {
    if (!movie || !player?.v.isConnected || parse(path)[1] !== slug || path === location.pathname) return false;
    const at = locate(movie, path);
    return !!at && !!epUrl(movie, at);
  }
  // play: tự phát tập mới; top: cuộn lên đầu trang; back: đến từ nút Back/Forward (link đã đổi sẵn)
  async function go(href, {play = false, top = false, back = false} = {}) {
    const my = ++nav, path = new URL(href, location.href).pathname;
    const open = () => { if (play) sessionStorage.setItem("p3_autoplay", "1"); back ? location.reload() : location.href = href; };
    if (!player?.v.isConnected) return open();
    cancelNext();
    // Lấy lại phim để có tập vừa thêm và bỏ tập vừa ẩn; mạng chậm quá 3 giây hoặc lỗi thì dùng dữ liệu đang có
    const m = await Promise.race([movieBySlug(slug).catch(() => movie), new Promise(ok => setTimeout(ok, 3000, movie))]);
    if (my !== nav) return; // người xem đã chọn tập khác
    const at = m && locate(m, path);
    if (!at || !epUrl(m, at) || !player.v.isConnected) return open();
    try {
      leave?.(); // lưu chỗ đang xem của tập cũ
      movie = m;
      if (!back) history.pushState(null, "", href);
      if (play) sessionStorage.setItem("p3_autoplay", "1");
      view(m, ...at, true);
      if (top && !isFS()) scrollTo(0, 0);
      countView();
    } catch (e) { console.error(e); open(); }
  }
  addEventListener("popstate", () => { if (parse(location.pathname)[1] === slug) go(location.href, {back: true, play: !!player && !player.v.paused}); });

  let movie, counted = false;
  const countView = () => { if (APIMODE) fetch(`/api/movies/${movie.id}/view`, {method: "POST"}).catch(() => {}); };
  async function page() {
    if (!movie) {
      movie = await movieBySlug(slug);
      if (!movie) { document.title = "Không tìm thấy phim · Phim3D"; return msg("Không tìm thấy phim. Có thể phim đã bị xoá hoặc đang được cập nhật."); }
    }
    const at = locate(movie);
    if (!at) { document.title = `${movie.t} · Phim3D`; return msg(`Không tìm thấy tập này. Có thể tập đang tạm ẩn hoặc đã đổi số.<br><br><a class="btn o sm" href="${D(movie)}">Xem danh sách tập</a>`); }
    view(movie, ...at);
    if (!counted) { counted = true; countView(); }
  }
  P3.start("", page);
})();
