/* Trang danh mục: /phim-moi, /phim-bo, /phim-le, /phim-3d, /hoat-hinh, /lich-chieu (có phân trang ?trang=2) */
(() => {
  const key = location.pathname.replace(/^\/|\/$/g, "") || "phim-moi";
  const TITLES = {"phim-moi":"Phim mới cập nhật","phim-bo":"Phim bộ","phim-le":"Phim lẻ","phim-3d":"Phim 3D","hoat-hinh":"Hoạt hình","lich-chieu":"Lịch chiếu trong tuần"};
  const DAYS = ["Thứ 2","Thứ 3","Thứ 4","Thứ 5","Thứ 6","Thứ 7","Chủ nhật"];
  const LIMIT = 24;

  const pager = (page, pages) => pages <= 1 ? "" : `<nav class="pager" aria-label="Trang">${
    Array.from({length: pages}, (_, i) => i + 1)
      .filter(n => n === 1 || n === pages || Math.abs(n - page) <= 2)
      .map((n, i, a) => (i && n - a[i-1] > 1 ? "<span>…</span>" : "") + `<a href="?trang=${n}" class="${n === page ? "on" : ""}">${n}</a>`).join("")
  }</nav>`;

  async function page() {
    const title = TITLES[key];
    if (!title) return msg("Không tìm thấy trang.");
    document.title = title + " · Phim3D";
    if (key === "lich-chieu") {
      const today = (new Date().getDay() + 6) % 7;
      const days = await Promise.all(DAYS.map((_, i) => schedule(i).catch(() => [])));
      setMain(`<div style="height:12px"></div>` + DAYS.map((d, i) =>
        `<section class="row wrap"><div class="head"><h2>${d}${i === today ? ' <small class="note">(hôm nay)</small>' : ""}</h2></div>${
          days[i].length ? `<div class="grid">${days[i].map(card).join("")}</div>` : '<p class="muted">Không có phim chiếu ngày này.</p>'}</section>`).join(""));
      return;
    }
    const pg = Math.max(1, parseInt(new URLSearchParams(location.search).get("trang")) || 1);
    const {items, total} = await movies({type: TYPES[key], sort: "new", limit: LIMIT, page: pg});
    setMain(`<div style="height:12px"></div>${row(`${title} <small class="note">(${total} phim)</small>`, items)}${
      items.length ? "" : '<p class="wrap empty">Chưa có phim nào trong mục này.</p>'}${pager(pg, Math.ceil(total / LIMIT))}`);
  }
  P3.start(key, page);
})();
