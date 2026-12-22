/* Trang tìm kiếm: /tim-kiem?q=ten-phim&loai=bo&trang=2 (tìm không cần gõ dấu) */
(() => {
  const LIMIT = 24;
  const TYPE_TABS = [["","Tất cả"],["bo","Phim bộ"],["le","Phim lẻ"],["3d","Phim 3D"],["hh","Hoạt hình"]];

  async function page() {
    const p = new URLSearchParams(location.search);
    const q = (p.get("q") || "").trim().slice(0, 100), type = p.get("loai") || "";
    const pg = Math.max(1, parseInt(p.get("trang")) || 1);
    const url = (o) => { const u = new URLSearchParams({q, ...(type ? {loai: type} : {}), ...o}); for (const [k, v] of [...u]) if (!v) u.delete(k); return "/tim-kiem?" + u; };
    document.title = (q ? `Tìm "${q}"` : "Tìm kiếm") + " · Phim3D";
    const head = `<section class="sh wrap"><h1>${q ? `Kết quả cho “${esc(q)}”` : "Tìm phim"}</h1>
      <form action="/tim-kiem" method="get" role="search"><input name="q" value="${esc(q)}" placeholder="Nhập tên phim, tên gốc hoặc thể loại..." aria-label="Tên phim" maxlength="100" autofocus>${type ? `<input type="hidden" name="loai" value="${esc(type)}">` : ""}<button class="btn p">Tìm</button></form>
      <div class="chips">${TYPE_TABS.map(([k, l]) => `<a class="chip ${k === type ? "on" : ""}" href="${url({loai: k, trang: ""})}">${l}</a>`).join("")}</div></section>`;
    if (!q) return setMain(head + '<p class="wrap muted">Gõ tên phim rồi bấm Tìm. Không cần gõ dấu, ví dụ "mua ha da lat".</p>');
    setMain(head + skBox(`<div class="wrap">${skCards()}</div>`));
    const {items, total} = await movies({q, type, limit: LIMIT, page: pg});
    const pages = Math.ceil(total / LIMIT);
    setMain(head + (items.length
      ? row(`${total} phim`, items) + (pages > 1 ? `<nav class="pager">${Array.from({length: pages}, (_, i) => `<a href="${url({trang: i + 1})}" class="${i + 1 === pg ? "on" : ""}">${i + 1}</a>`).join("")}</nav>` : "")
      : `<p class="wrap empty">Không tìm thấy phim nào khớp “${esc(q)}”.</p>`));
  }
  P3.start("", page);
})();
