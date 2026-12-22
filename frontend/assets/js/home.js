/* Trang chủ: phim nổi bật, top, lịch chiếu, các hàng phim theo loại */
(() => {
  let feat = [], slide = 0, timer, day = (new Date().getDay() + 6) % 7;
  const DAYS = ["Thứ 2","Thứ 3","Thứ 4","Thứ 5","Thứ 6","Thứ 7","Chủ nhật"];

  const heroHTML = () => {
    const m = feat[slide];
    return `<div class="art">${art(m,1600,700,false)}</div><div class="wrap"><div class="tags"><span class="tag hot">${esc(m.q)}</span><span class="tag">${G[m.k]||""}</span><span class="tag">${m.y}</span><span class="star">★ ${m.r}</span></div><h1>${esc(m.t)}</h1><p class="en">${esc(m.en)}</p><p class="desc">${esc(m.d)}</p><div class="btns"><a class="btn p" href="${W(m,1,1)}"><svg width="16" height="16" viewBox="0 0 16 16"><path d="M3 2l11 6-11 6z" fill="currentColor"/></svg>Xem ngay</a><a class="btn s" href="${D(m)}">Chi tiết</a></div><div class="dots">${feat.map((_,i)=>`<button data-s="${i}" class="${i===slide?"on":""}" aria-label="Phim nổi bật ${i+1}"></button>`).join("")}</div></div>`;
  };
  const setSlide = i => { slide = i; const h = $("hero"); if (h) h.innerHTML = heroHTML(); };
  const drawSched = async () => {
    const box = $("sched");
    const a = await schedule(day).catch(() => []);
    box.innerHTML = a.length ? `<div class="grid">${a.map(card).join("")}</div>` : `<p class="empty">Không có phim chiếu ngày này.</p>`;
  };

  // Hàng "Xem tiếp" cho người đã đăng nhập và đã xem dở phim
  const drawContinue = async () => {
    const list = await recentHistory(12), box = $("cont");
    if (box) box.innerHTML = list.length ? `<section class="row wrap"><div class="head"><h2>Xem tiếp</h2><a href="/tai-khoan/lich-su">Lịch sử xem ›</a></div><div class="strip cw">${list.map(x => contCard(x)).join("")}</div></section>` : "";
  };

  async function page() {
    const {items: M} = await movies({limit: 200});
    // Link cũ dạng /#phim-1 hoặc /#xem-1-2-3: chuyển sang đường dẫn mới
    const mm = location.hash.match(/^#(phim|xem)-(\d+)(?:-(\d+)-(\d+))?$/);
    const old = mm && M.find(x => x.id == mm[2]);
    if (old) return location.replace(mm[1] === "phim" ? D(old) : W(old, +mm[3] || 1, +mm[4] || 1));
    if (!M.length) return msg("Chưa có phim nào. Hãy thêm phim bằng trang crawler.");
    feat = [...M].sort((a,b) => b.r - a.r).slice(0, 4);
    const newest = [...M].sort((a,b) => b.y - a.y || b.r - a.r);
    const top = [...M].sort((a,b) => views(b) - views(a)).slice(0, 8);
    const byType = k => M.filter(m => m.k === k).slice(0, 6);
    setMain(`<section class="hero" id="hero">${heroHTML()}</section>
    <div id="cont"></div>
    <section class="row wrap"><div class="head"><h2>Top xem nhiều</h2></div><div class="strip">${top.map((m,i)=>`<a class="wide" href="${D(m)}">${art(m,480,270,false)}<span class="rank">${i+1}</span><div><h3>${esc(m.t)}</h3><small>${G[m.k]||""} · ★ ${m.r}</small></div></a>`).join("")}</div></section>
    <section class="row wrap"><div class="head"><h2>Lịch chiếu trong tuần</h2><a href="/lich-chieu">Xem cả tuần ›</a></div><div class="days" id="days">${DAYS.map((d,i)=>`<button data-d="${i}" class="${i===day?"on":""}">${d}</button>`).join("")}</div><div id="sched">${skCards(6)}</div></section>
    ${row("Phim mới cập nhật", newest.slice(0,12), "phim-moi")}
    ${byType("bo").length ? row("Phim bộ", byType("bo"), "phim-bo") : ""}
    ${byType("le").length ? row("Phim lẻ", byType("le"), "phim-le") : ""}
    ${byType("3d").length ? row("Phim 3D", byType("3d"), "phim-3d") : ""}
    ${byType("hh").length ? row("Hoạt hình", byType("hh"), "hoat-hinh") : ""}`);
    drawSched();
    drawContinue();
    clearInterval(timer);
    if (feat.length > 1 && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      timer = setInterval(() => setSlide((slide + 1) % feat.length), 6000);
  }

  document.addEventListener("click", e => {
    const dd = e.target.closest("[data-d]");
    if (dd) { day = +dd.dataset.d; document.querySelectorAll("#days button").forEach(b => b.classList.toggle("on", b === dd)); drawSched(); return; }
    const d = e.target.closest("[data-s]");
    if (d) { setSlide(+d.dataset.s); clearInterval(timer); }
  });
  P3.start("trang-chu", page);
})();
