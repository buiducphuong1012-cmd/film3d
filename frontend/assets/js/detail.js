/* Trang chi tiết phim: /phim/<slug> */
(() => {
  const slug = decodeURIComponent(location.pathname.replace(/^\/phim\/|\/$/g, ""));

  function view(m, rel) {
    const S=nS(m),N=sNum(m,S),lastE=nE(m,S);
    const stats=[["Điểm đánh giá",`<span class="star">★</span> ${m.r}`],["Yêu thích",`<span style="color:#f472b6">♥</span> ${fmt(likes(m))}`],["Số phần",S],["Số tập",totalE(m)],["Thời lượng",m.S?((x)=>x>=60?Math.round(x/60)+" giờ":x+" phút")(m.S.reduce((a,z)=>a+z.eps.reduce((b,e)=>b+(e.duration_min||0),0),0)):m.ep?Math.round(totalE(m)*0.8)+" giờ":"1 giờ 58 phút"],["Lượt xem",fmt(views(m))]];
    const seasons=Array.from({length:S},(_,k)=>S-k).map(s=>`<details class="season" id="ss-${s}" ${s===S?"open":""}><summary><span class="n">${sNum(m,s)}</span><span class="tt"><b>Phần ${sNum(m,s)}</b>${s===S?'<span class="chip g chip s">Mới nhất</span> ':""}<span class="chip chip s">Bản dịch 6.0</span><small>${nE(m,s)} tập · Ra mắt ${day0(m,s)}</small></span><span class="cv">${I.down}</span></summary>${Array.from({length:nE(m,s)},(_,i)=>{const ep=m.S?.[s-1]?.eps[i];const n=ep?.number??i+1;return `<a class="erow" href="${W(m,sNum(m,s),n)}"><span class="i">${n}</span>${thumb(m,s,i+1)}<div><span class="chip chip s">NGUỒN RIÊNG</span><h3>${esc(ep?.name||(m.ep?"Tập "+n:"FULL"))}</h3><time>${day0(m,s,i+1)}</time></div></a>`}).join("")}</details>`).join("");
    const lastN=m.S?.[S-1]?.eps[lastE-1]?.number??lastE, firstN=m.S?.[0]?.eps[0]?.number??1;
    P3.rep = {id: m.id, label: m.t};
    setMain(`<section class="dt"><div class="art">${art(m,1600,800,false)}</div><div class="wrap"><div>
     <div class="chips"><span class="chip g">↻ Tự động cập nhật phần mới</span><span class="chip">${m.ep?"Đang cập nhật":"Hoàn thành"}</span><span class="muted" style="font-size:14px">${m.y}</span></div>
     <h1 class="serif">${esc(m.t)}</h1>
     ${m.en?`<button class="link" data-copy="${esc(m.en)}">⧉ Chép tên gốc: ${esc(m.en)}</button>`:""}
     <div class="chips" style="margin-top:10px">${m.g.split(", ").map(x=>`<a class="chip" href="${SEARCH(x)}">${esc(x)}</a>`).join("")}<a class="chip" href="${L({bo:"phim-bo",le:"phim-le","3d":"phim-3d",hh:"hoat-hinh"}[m.k]||"phim-moi")}">${G[m.k]||""}</a><span class="chip">${esc(m.q)}</span></div>
     <p class="desc">${esc(m.d)}</p>
     <div class="stats">${stats.map(([a,b])=>`<div class="stat"><small>${a}</small><b>${b}</b></div>`).join("")}</div>
     <div class="rate" id="rate">Chấm điểm phim: ${[1,2,3,4,5].map(i=>`<button data-rate="${i}" aria-label="${i} sao">★</button>`).join("")}<span id="rtxt">Chưa có ai chấm</span></div>
     <div class="acts"><a class="btn c" href="${W(m,N,lastN)}">${I.spark}Xem tập mới nhất <small>${epName(m,N,lastN)}</small></a><a class="btn o" href="${W(m,sNum(m,1),firstN)}">${I.play}Xem từ đầu</a></div>
     <div class="acts">${ub("saved",m)}${ub("liked",m)}${ub("follows",m)}<button class="btn yo sm" data-report>${I.flag}Báo lỗi</button></div>
    </div><div class="cover">${art(m,800,500,false)}${m.poster||m.banner?"":`<span class="ct">${esc(m.t)}</span>`}<span class="ss">SS${N}</span></div></div></section>
    <div class="wrap">
     ${(m.api?m.next:m.ep)?`<div class="proc"><div><b>Phần ${m.next?.number??N+1} đang được xử lý</b><small class="muted">Sẽ có trên Phim3D ngay khi hoàn tất. Bấm "Nhận thông báo" để được báo.</small></div><div class="pb"><div>${esc(m.next?.stage||"Đang lồng tiếng")}<span>${m.next?.progress??60+m.id%35}%</span></div><div class="pbar"><i style="width:${m.next?.progress??60+m.id%35}%"></i></div></div></div>`:""}
     <div class="lbar"><h2>Danh sách tập</h2>${Array.from({length:S},(_,i)=>`<button data-go="ss-${i+1}">Phần ${sNum(m,i+1)}</button>`).join("")}</div>
     ${seasons}
     <div class="sec"><h2 style="justify-content:space-between">${I.user.replace("<svg",'<svg style="color:var(--acc)"')}<span style="flex:1">Bài viết về phim này</span><button class="btn o sm" data-t="Trình soạn bài viết sẽ có ở bản sau.">${I.pen}Viết bài về phim này</button></h2><p class="muted" style="font-size:14px;margin:0">Chưa có bài viết nào. Review, hỏi đáp hay rủ mọi người cùng xem nhé!</p></div>
     ${comments(false)}
    </div>
    ${rel.length?row("Có thể bạn thích",rel):""}`);
    P3.cmt = {id: m.id};
    if (APIMODE) loadComments();
    // Đã xem dở: thêm nút "Xem tiếp" lên đầu
    movieProgress(m.id).then(items => {
      const h = items[0], acts = document.querySelector(".dt .acts");
      if (!h || !acts || $("resume")) return;
      acts.insertAdjacentHTML("afterbegin", `<a class="btn p" id="resume" href="${W(m,h.season,h.episode)}">${I.play}Xem tiếp <small>${m.ep?`Phần ${h.season} · Tập ${h.episode} · `:""}${tfmt(h.position)}</small></a>`);
    });
  }

  let cache;
  async function page() {
    if (!cache) {
      const m = await movieBySlug(slug);
      if (!m) { document.title = "Không tìm thấy phim · Phim3D"; return msg("Không tìm thấy phim. Có thể phim đã bị xoá hoặc đang được cập nhật."); }
      const rel = (await movies({type: m.k, limit: 7}).catch(() => ({items: []}))).items.filter(x => x.id !== m.id).slice(0, 6);
      cache = [m, rel];
    }
    document.title = cache[0].t + " · Phim3D";
    view(...cache);
  }

  document.addEventListener("click", e => {
    const rt = e.target.closest("[data-rate]");
    if (rt) { const n = +rt.dataset.rate; document.querySelectorAll("#rate button").forEach((b,i) => b.classList.toggle("on", i < n)); $("rtxt").textContent = `Bạn chấm ${n} sao`; return; }
    const go = e.target.closest("[data-go]");
    if (go) { const d = $(go.dataset.go); d.open = true; d.scrollIntoView({behavior: "smooth"}); }
  });
  P3.start("", page);
})();
