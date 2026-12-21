/* Trang tài khoản: /tai-khoan, /tai-khoan/da-luu, /tai-khoan/yeu-thich, /tai-khoan/theo-doi, /thong-bao */
(() => {
  const h = location.pathname.replace(/^\/|\/$/g, "");
  const TABS = [["tai-khoan","Thông tin"],["tai-khoan/da-luu","Phim đã lưu"],["tai-khoan/yeu-thich","Yêu thích"],["tai-khoan/theo-doi","Nhận thông báo"],["tai-khoan/lich-su","Đã xem gần đây"],["thong-bao","Thông báo"]];
  const LISTS = {"tai-khoan/da-luu":["saved","Chưa lưu phim nào. Bấm \"Lưu phim\" ở trang phim để xem lại sau."],"tai-khoan/yeu-thich":["liked","Chưa có phim yêu thích."],"tai-khoan/theo-doi":["follows","Chưa theo dõi phim nào. Bấm \"Nhận thông báo\" ở trang phim để được báo khi có tập mới."]};

  async function page() {
    const tab = TABS.find(([k]) => k === h);
    document.title = (tab ? tab[1] : "Tài khoản") + " · Phim3D";
    if (!tab) return msg("Không tìm thấy trang.");
    if (!APIMODE) return msg("Tài khoản chỉ dùng được khi chạy web qua backend.");
    if (!ME) return setMain('<div class="wrap empty" style="text-align:center"><p>Bạn cần đăng nhập để xem trang này.</p><button class="btn p" id="login">Đăng nhập</button></div>');
    const joined = new Date(ME.created_at).toLocaleDateString("vi-VN");
    const head = `<div class="wrap acc"><div class="top"><span class="big">${esc(ME.name[0].toUpperCase())}</span><div><h1>${esc(ME.name)}</h1><span class="muted">${esc(ME.email)} · tham gia ${joined}</span></div></div>
     <nav class="tabs">${TABS.map(([k,l]) => `<a href="/${k}" class="${k===h?"on":""}">${l}${k==="thong-bao"&&ME.unread?` · ${ME.unread}`:""}</a>`).join("")}</nav>`;
    if (LISTS[h]) {
      const [k, empty] = LISTS[h];
      setMain(head + '<p class="muted">Đang tải...</p></div>');
      try { const j = await api(`/api/me/${k}`); const list = j.items.map(fromApi);
        setMain(head + (list.length ? `<div class="grid" style="margin-top:16px">${list.map(m => `<div class="itm">${card(m)}<button class="rm" data-rm="${k}:${m.id}">Bỏ khỏi danh sách</button></div>`).join("")}</div>` : `<p class="empty">${empty}</p>`) + '</div>');
      } catch (x) { setMain(head + `<p class="empty">${esc(x.message)}</p></div>`); }
    } else if (h === "tai-khoan/lich-su") {
      setMain(head + '<p class="muted">Đang tải...</p></div>');
      const list = await recentHistory(60);
      setMain(head + (list.length ? `<div class="strip hgrid" style="margin-top:16px">${list.map(x => contCard(x, true)).join("")}</div>` : '<p class="empty">Chưa xem phim nào. Phim bạn xem sẽ hiện ở đây để xem tiếp.</p>') + '</div>');
    } else if (h === "thong-bao") {
      setMain(head + '<p class="muted">Đang tải...</p></div>');
      try { const j = await api("/api/me/notifications/list?limit=100");
        setMain(head + (j.unread ? '<button class="btn o sm" id="readall">Đánh dấu tất cả đã đọc</button>' : "") + (j.items.length ? `<div class="nlist">${j.items.map(n => nItem(n, "")).join("")}</div>` : '<p class="empty">Chưa có thông báo. Bấm "Nhận thông báo" ở trang phim để được báo khi có tập mới.</p>') + '</div>');
      } catch (x) { setMain(head + `<p class="empty">${esc(x.message)}</p></div>`); }
    } else {
      setMain(head + `<div class="af">
       <form id="pf"><h2>Thông tin</h2><label>Email<input value="${esc(ME.email)}" disabled></label><label>Tên hiển thị<input id="pn" maxlength="40" required value="${esc(ME.name)}"></label><button class="btn p">Lưu thay đổi</button></form>
       <form id="pwf"><h2>Đổi mật khẩu</h2><label>Mật khẩu hiện tại<input id="po" type="password" required autocomplete="current-password"></label><label>Mật khẩu mới (ít nhất 6 ký tự)<input id="pw1" type="password" required minlength="6" autocomplete="new-password"></label><label>Nhập lại mật khẩu mới<input id="pw2" type="password" required minlength="6" autocomplete="new-password"></label><button class="btn p">Đổi mật khẩu</button></form>
      </div><div class="stats" style="margin-top:22px;max-width:none">${[["Phim đã lưu",ME.saved.length],["Yêu thích",ME.liked.length],["Nhận thông báo",ME.follows.length],["Thông báo chưa đọc",ME.unread]].map(([a,b]) => `<div class="stat"><small>${a}</small><b>${b}</b></div>`).join("")}</div></div>`);
    }
  }

  P3.onReadAll = () => { if (h === "thong-bao") P3.page(); };
  document.addEventListener("submit", async e => {
    if (e.target.id === "pf") { e.preventDefault();
      try { const r = await api("/api/me/profile", {method:"POST", body: JSON.stringify({name: $("pn").value.trim()})}); ME.name = r.name; drawAuth(); toast("Đã lưu"); P3.page(); } catch (x) { toast(x.message); } }
    if (e.target.id === "pwf") { e.preventDefault(); const a = $("pw1").value; if (a !== $("pw2").value) return toast("Hai mật khẩu mới không khớp");
      try { await api("/api/me/password", {method:"POST", body: JSON.stringify({old_password: $("po").value, new_password: a})}); e.target.reset(); toast("Đã đổi mật khẩu"); } catch (x) { toast(x.message); } }
  });
  P3.start("", page);
})();
