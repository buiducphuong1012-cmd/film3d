/* Trang xem phim: /xem/<slug>/phan-<n>/tap-<n> */
(() => {
  const mm = decodeURIComponent(location.pathname).match(/^\/xem\/([^/]+)(?:\/phan-(\d+)\/tap-(\d+))?\/?$/) || [];
  const slug = mm[1] || "", wantS = +mm[2] || 1, wantE = +mm[3] || 1;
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
  /* ----- Hết video mới hiện khung "Tập tiếp theo" trên khung phim. Bật tự chuyển tập thì đếm ngược 5 giây, có nút Huỷ. ----- */
  const AUTO_KEY = "p3_autonext";
  let autoNext = localStorage.getItem(AUTO_KEY) !== "0", nextTimer = null;
  const autoLabel = () => `${I.nx}Tự chuyển tập${autoNext ? "" : " (tắt)"}`;
  function cancelNext() { clearInterval(nextTimer); nextTimer = null; $("nxo")?.remove(); }
  function startNext(href, label) {
    if (!href) return;
    cancelNext();
    let n = 5;
    $("pl").insertAdjacentHTML("beforeend", `<div class="nxo" id="nxo"><small>Tập tiếp theo</small><b>${esc(label)}</b>${autoNext ? `<div class="cd">Tự chuyển sau <span id="nxs">${n}</span> giây</div>` : ""}<div class="nb"><a class="btn p sm" href="${href}" data-autoplay>${I.play}Xem ngay</a><button type="button" class="btn o sm" id="nxc">${autoNext ? "Huỷ" : "Đóng"}</button></div></div>`);
    if (!autoNext) return;
    nextTimer = setInterval(() => {
      n--; const el = $("nxs"); if (el) el.textContent = n;
      if (n <= 0) { cancelNext(); sessionStorage.setItem("p3_autoplay", "1"); location.href = href; }
    }, 1000);
  }
  document.addEventListener("click", e => {
    if (e.target.closest("#nxc")) { if (nextTimer) toast("Đã huỷ tự chuyển tập"); cancelNext(); return; }
    if (e.target.closest("[data-autoplay]")) sessionStorage.setItem("p3_autoplay", "1");
    if (e.target.closest("#autonext")) {
      autoNext = !autoNext; localStorage.setItem(AUTO_KEY, autoNext ? "1" : "0");
      e.target.closest("#autonext").innerHTML = autoLabel(); e.target.closest("#autonext").classList.toggle("on", autoNext);
      if (!autoNext) cancelNext();
      toast(autoNext ? "Hết tập sẽ tự chuyển sang tập tiếp theo" : "Đã tắt tự chuyển tập");
    }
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

  const modeBar = () => `<div class="vm">${gearBtn("")}<button type="button" data-mode="th"></button><button type="button" data-mode="fs"></button></div>`;
  /* ----- Âm lượng dạng thanh dọc: thay nút loa + thanh ngang của trình duyệt (CSS .vv ẩn phần gốc).
     Chỉ dùng trên Chrome/Edge/Cốc Cốc... có chuột: trình duyệt khác không ẩn được phần gốc, điện thoại chỉnh bằng phím cứng. ----- */
  const MUTED = I.vol.replace("M11.5 5.5a3.5 3.5 0 0 1 0 5", "M11.5 6.2l3.6 3.6M15.1 6.2l-3.6 3.6");
  function bindVolume(pl, v) {
    if (!/Chrom(e|ium)\//.test(navigator.userAgent) || !matchMedia("(hover:hover) and (pointer:fine)").matches) return;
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

  // Tập theo số tập thật (crawler có thể có tập 1, 2, 5...). Trả về vị trí trong danh sách, bắt đầu từ 1.
  const epIdx = (m, s, n) => { const eps = m.S?.[s-1]?.eps; if (!eps) return n; const i = eps.findIndex(x => x.number === n); return i < 0 ? 1 : i + 1; };
  const epNum = (m, s, i) => m.S?.[s-1]?.eps[i-1]?.number ?? i;
  const WI = (m, s, i) => W(m, s, epNum(m, s, i));

  function view(m, s, e) {
    clearInterval(ptimer); leave = null; cancelNext(); ctl = null;
    const turn = ++drawn;
    const S=nS(m);s=Math.min(Math.max(s,1),S);const E=nE(m,s);e=Math.min(Math.max(e,1),E);
    const url=m.S?.[s-1]?.eps[e-1]?.video_url;
    const name=(s,i)=>m.S?.[s-1]?.eps[i-1]?.name||(m.ep?"Tập "+epNum(m,s,i):"FULL");
    const nxt=e<E?[s,e+1]:s<S?[s+1,1]:null;
    const total=m.ep?(40+((m.id*7+s*3+e*5)%20))*60:7080;
    const t=x=>{const h=Math.floor(x/3600),mi=Math.floor(x%3600/60),se=Math.floor(x%60);return (h?h+":"+pad(mi):mi)+":"+pad(se)};
    document.title = `${m.t} - ${epName(m,s,epNum(m,s,e))} · Phim3D`;
    setMain(`<div class="wtop"><div class="h"><b>${esc(m.t)}</b><small>${epName(m,s,epNum(m,s,e))}</small></div>
</div>
    <div class="wrap"><div class="pl ${url?"load":""}" id="pl"><div class="art">${art(m,1600,900,false)}</div><div class="ov"><b>${esc(m.t)}</b>${epName(m,s,epNum(m,s,e))}</div>
     <button class="big" id="big" aria-label="Phát">${I.play.replace(/18/g,"30")}</button>
     <div class="cb"><div class="tr" id="tr"><div><i id="pg"></i></div></div><div class="row2">
      <button class="ib" id="pp" aria-label="Phát/Dừng">${I.play}</button>${nxt?`<a class="ib" href="${WI(m,nxt[0],nxt[1])}" aria-label="Tập tiếp theo">${I.nx}</a>`:""}<button class="ib" id="vol" aria-label="Âm lượng">${I.vol}</button>
      <span class="tm"><b id="tm">0:00</b> <span>/ ${t(total)}</span></span><span style="flex:1"></span>
      ${gearBtn("ib")}<button class="ib" data-mode="th"></button><button class="ib" data-mode="fs"></button></div></div></div>
     <div class="wb"><div>
      <a class="bc" href="${D(m)}">${esc(m.t)} ›</a>
      <h1>${epName(m,s,epNum(m,s,e))}</h1>
      <div class="meta"><span>${I.srv} Máy chủ riêng</span><span class="chip g chip s">Bản dịch 6.0</span><span>${dur(m,s,e)}</span><span>Phát hành ${day0(m,s)}</span><span>${fmt(views(m)%900+1)} lượt xem</span></div>
      <p style="color:#d7e0e1">${esc(m.d)}</p>
      <div class="acts">${ub("saved",m)}${ub("follows",m)}<a class="btn o sm" href="${D(m)}">Tất cả các tập</a>${nxt?`<a class="btn c sm" href="${WI(m,nxt[0],nxt[1])}">${I.nx}Tập tiếp theo</a>`:""}<button class="btn o sm ${autoNext?"on":""}" id="autonext" title="Tự chuyển sang tập tiếp theo khi xem hết">${autoLabel()}</button><button class="btn yo sm" data-report>${I.flag}Báo lỗi</button></div>
     </div>
     <aside class="sp"><div class="top"><a ${s>1?`href="${WI(m,s-1,1)}"`:""} class="${s>1?"":"x"}" aria-label="Phần trước">${I.l}</a><div><b>Phần ${s}</b><small>${E} tập · Đang xem</small></div><a ${s<S?`href="${WI(m,s+1,1)}"`:""} class="${s<S?"":"x"}" aria-label="Phần sau">${I.r}</a></div>
      <div class="ssr">${Array.from({length:S},(_,i)=>`<a href="${WI(m,i+1,1)}" class="${i+1===s?"on":""}">Phần ${i+1}</a>`).join("")}</div>
      <div class="el">${Array.from({length:E},(_,i)=>`<a class="ei ${i+1===e?"on":""}" href="${WI(m,s,i+1)}">${thumb(m,s,i+1,i+1===e)}<div><div class="cs"><span class="chip chip s">NGUỒN RIÊNG</span><span class="chip y chip s">${m.id%2?"PHỤ ĐỀ":"THUYẾT MINH"}</span>${i+1===e?'<span class="now">Đang xem</span>':""}</div><h3>${esc(name(s,i+1))}</h3><time>${day0(m,s)}</time></div></a>`).join("")}</div>
      ${s<S?`<a class="nx" href="${WI(m,s+1,1)}">▷ Xem Phần ${s+1} · ${nE(m,s+1)} tập</a>`:(m.api?m.next:m.ep)?`<div class="nx muted">Phần ${m.next?.number??S+1} đang được xử lý</div>`:""}
     </aside></div>
     ${comments(!m.api)}
    </div>`);
    P3.cmt = {id: m.id, season: s, episode: epNum(m, s, e)};
    P3.rep = {...P3.cmt, label: `${m.t} · Phần ${s} · Tập ${P3.cmt.episode}`};
    syncModeButtons();
    if (APIMODE) loadComments();
    // Trang đã hiện đủ. Trình phát chờ thêm lịch sử xem (nếu đã đăng nhập) để bắt đầu đúng chỗ xem dở.
    movieProgress(m.id).then(prog => { if (turn === drawn) startPlayer(m, s, e, url, prog, nxt, total, t); });
  }

  function startPlayer(m, s, e, url, prog, nxt, total, t) {
    const key = (s, n) => s + "-" + n, P = {};
    prog.forEach(h => { P[key(h.season, h.episode)] = h; });
    document.querySelectorAll(".el .ei .thumb").forEach((el, i) => el.insertAdjacentHTML("beforeend", progBar(P[key(s, epNum(m, s, i + 1))])));
    // Vị trí đã lưu của tập này (bỏ qua nếu mới xem vài giây hoặc đã xem gần hết)
    const EN = epNum(m, s, e), sv = P[key(s, EN)];
    const resume = sv && sv.position > 5 && (!sv.duration || sv.position < sv.duration - 15) ? sv.position : 0;
    const save = (pos, d, ka) => saveProgress(m.id, s, EN, pos, d, ka);
    const next = nxt ? {href: WI(m, nxt[0], nxt[1]), label: epName(m, nxt[0], epNum(m, nxt[0], nxt[1]))} : null;
    // Đến từ tự chuyển tập / "Xem ngay": tự phát luôn
    const auto = sessionStorage.getItem("p3_autoplay") === "1"; sessionStorage.removeItem("p3_autoplay");
    if (url) return playReal(url, resume, save, next, auto);
    // Chưa có video thật: trình phát giả lập để xem bố cục
    let cur=Math.min(resume,total),on=false,played=false;const pl=$("pl"),pg=$("pg"),tm=$("tm"),pp=$("pp");
    const draw=()=>{pg.style.width=cur/total*100+"%";tm.textContent=t(cur)};
    const tog=()=>{on=!on;played=true;pl.classList.toggle("playing",on);pp.innerHTML=on?I.pause:I.play;clearInterval(ptimer);
      if(on){cancelNext();let k=0;ptimer=setInterval(()=>{cur=Math.min(total,cur+rate);draw();if(++k%10===0)save(cur,total);if(cur>=total){tog();if(next)startNext(next.href,next.label)}},1000)}else save(cur,total)};
    let rate=1;
    ctl={seek:d=>{cur=Math.max(0,Math.min(total,cur+d));draw()},rate:()=>rate,setRate:x=>{rate=x}};
    leave=()=>{if(played)save(cur,total,true)};
    if(cur){draw();toast("Xem tiếp từ "+tfmt(cur))}
    $("big").onclick=tog;pp.onclick=tog;
    bindSurface(pl,tog,e=>!!e.target.closest(".cb,.vm,.big,.nxo,.vset,a,button"));
    if(auto)tog();
    $("tr").onclick=ev=>{const r=ev.currentTarget.getBoundingClientRect();cur=Math.round((ev.clientX-r.left)/r.width*total);draw()};
    $("vol").onclick=ev=>{const b=ev.currentTarget;b.style.opacity=b.style.opacity==="0.4"?"1":"0.4";toast(b.style.opacity==="1"?"Đã bật tiếng":"Đã tắt tiếng")};
  }

  function playReal(url, resume, save, next, auto) {
    const pl = $("pl");
    pl.classList.remove("load");
    pl.innerHTML = '<video id="vid" controls playsinline controlslist="nofullscreen nodownload noplaybackrate" disablepictureinpicture style="width:100%;height:100%;background:#000"></video>' + modeBar();
    syncModeButtons();
    const v = $("vid");
    bindVolume(pl, v);
    let last = 0, played = false;
    ctl = {
      seek: d => { v.currentTime = Math.max(0, Math.min(v.duration || Infinity, v.currentTime + d)); },
      rate: () => v.playbackRate, setRate: x => { v.playbackRate = x; },
      // disablePictureInPicture để trình duyệt không hiện nút ⋮; chỉ bật tạm khi người xem chọn từ menu ⚙
      pip: document.pictureInPictureEnabled ? async () => {
        if (document.pictureInPictureElement) return document.exitPictureInPicture();
        v.disablePictureInPicture = false;
        try { await v.requestPictureInPicture(); } catch (e) { v.disablePictureInPicture = true; throw e; }
      } : null,
      download: url,
    };
    v.addEventListener("loadedmetadata", () => {
      if (resume && (!v.duration || resume < v.duration - 5)) { v.currentTime = resume; toast("Xem tiếp từ " + tfmt(resume)); }
      if (auto) v.play().catch(() => toast("Bấm vào video để phát"));
    }, {once: true});
    v.addEventListener("play", () => { played = true; cancelNext(); });
    v.addEventListener("seeking", () => { if (!v.ended) cancelNext(); }); // hết video rồi tua lùi lại
    v.addEventListener("leavepictureinpicture", () => { v.disablePictureInPicture = true; });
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
    // Lưu mỗi 10 giây khi đang phát, khi dừng và khi xem hết
    v.addEventListener("timeupdate", () => { if (played && Math.abs(v.currentTime - last) >= 10) { last = v.currentTime; save(v.currentTime, v.duration); } });
    v.addEventListener("pause", () => { if (played && !v.ended) save(v.currentTime, v.duration); });
    v.addEventListener("ended", () => { save(v.duration, v.duration); if (next) startNext(next.href, next.label); });
    leave = () => { if (played) save(v.currentTime, v.duration, true); };
    if (/\.m3u8(\?|$)/.test(url) && !v.canPlayType("application/vnd.apple.mpegurl")) {
      const go = () => { const h = new Hls(); h.loadSource(url); h.attachMedia(v); };
      if (window.Hls) return go();
      const sc = document.createElement("script"); sc.src = "https://cdn.jsdelivr.net/npm/hls.js@1.6.19/dist/hls.min.js"; sc.onload = go; sc.onerror = () => toast("Không tải được trình phát HLS."); document.head.appendChild(sc);
    } else v.src = url;
  }

  let movie, counted = false;
  async function page() {
    if (!movie) {
      movie = await movieBySlug(slug);
      if (!movie) { document.title = "Không tìm thấy phim · Phim3D"; return msg("Không tìm thấy phim. Có thể phim đã bị xoá hoặc đang được cập nhật."); }
    }
    const s = Math.min(Math.max(wantS, 1), nS(movie));
    view(movie, s, epIdx(movie, s, wantE));
    if (APIMODE && !counted) { counted = true; fetch(`/api/movies/${movie.id}/view`, {method: "POST"}).catch(() => {}); }
  }
  P3.start("", page);
})();
