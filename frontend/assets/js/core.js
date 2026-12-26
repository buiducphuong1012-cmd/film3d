/* Phim3D: phần dùng chung cho mọi trang (đầu trang, chân trang, đăng nhập, thẻ phim, bình luận...).
   Mỗi trang HTML nạp file này trước, rồi nạp file JS riêng của trang và gọi P3.start(hàm_vẽ_trang). */
"use strict";
const P3 = window.P3 = {};
const G = {bo:"Phim bộ", le:"Phim lẻ", "3d":"Phim 3D", hh:"Hoạt hình"};
const CATS = [["phim-moi","Phim mới"],["phim-bo","Phim bộ"],["phim-le","Phim lẻ"],["phim-3d","Phim 3D"],["hoat-hinh","Hoạt hình"],["lich-chieu","Lịch chiếu"]];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = x => String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d");
const slugify = x => norm(x).replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const pad = n => String(n).padStart(2,"0");
const $ = id => document.getElementById(id);

/* ---------- Đường dẫn ---------- */
const D = m => `/phim/${encodeURIComponent(m.slug)}`;
const W = (m,s,e) => `/xem/${encodeURIComponent(m.slug)}${s ? `/phan-${s}/tap-${e}` : ""}`; // không có s, e: mở tập đầu tiên đang có
const L = k => k === "trang-chu" ? "/" : "/" + k;
const SEARCH = (q,extra="") => `/tim-kiem?q=${encodeURIComponent(q)}${extra}`;

/* ---------- Biểu tượng ---------- */
const I={
 play:'<svg width="18" height="18" viewBox="0 0 16 16"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>',
 pause:'<svg width="18" height="18" viewBox="0 0 16 16"><path d="M4 2h3v12H4zM9 2h3v12H9z" fill="currentColor"/></svg>',
 flag:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 14V2h9l-2 3 2 3H3"/></svg>',
 re:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3"/></svg>',
 x:'<svg width="14" height="14" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.8"><path d="M3 3l10 10M13 3L3 13"/></svg>',
 wave:'<svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" stroke-width="1.6"><path d="M2 6v4M5 4v8M8 2v12M11 4v8M14 6v4"/></svg>',
 book:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 2h8v12l-4-3-4 3z"/></svg>',
 heart:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 14S2 10 2 5.5A3 3 0 0 1 8 4a3 3 0 0 1 6 1.5C14 10 8 14 8 14z"/></svg>',
 bell:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 11V7a4 4 0 0 1 8 0v4l1 1H3zM6.5 14h3"/></svg>',
 spark:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M8 2l1.5 4.5L14 8l-4.5 1.5L8 14l-1.5-4.5L2 8l4.5-1.5z"/></svg>',
 chat:'<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 3h12v8H6l-4 3z"/></svg>',
 user:'<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="6" cy="5" r="2.5"/><path d="M1.5 13a4.5 4.5 0 0 1 9 0M11 3a2.5 2.5 0 0 1 0 5M12.5 10a4 4 0 0 1 2 3"/></svg>',
 pen:'<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 13l1-3 7-7 2 2-7 7z"/></svg>',
 login:'<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 4l4 4-4 4M11 8H2M10 2h4v12h-4"/></svg>',
 down:'<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6l4 4 4-4"/></svg>',
 l:'<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 3L5 8l5 5"/></svg>',
 r:'<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3l5 5-5 5"/></svg>',
 b10:'<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M3 8a5 5 0 1 0 1.5-3.5M3 2v3h3"/></svg>',
 f10:'<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 8a5 5 0 1 1-1.5-3.5M13 2v3h-3"/></svg>',
 nx:'<svg width="18" height="18" viewBox="0 0 16 16"><path d="M3 2l8 6-8 6zM12 2h2v12h-2z" fill="currentColor"/></svg>',
 vol:'<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M2 6h3l4-3v10l-4-3H2zM11.5 5.5a3.5 3.5 0 0 1 0 5"/></svg>',
 gear:'<svg width="20" height="20" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="8" cy="8" r="2.2"/><path d="M8 1.5v2M8 12.5v2M1.5 8h2M12.5 8h2M3.4 3.4l1.4 1.4M11.2 11.2l1.4 1.4M3.4 12.6l1.4-1.4M11.2 4.8l1.4-1.4"/></svg>',
 fs:'<svg width="18" height="18" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4"/></svg>',
 srv:'<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="2" y="2" width="12" height="5" rx="1"/><rect x="2" y="9" width="12" height="5" rx="1"/></svg>',
 search:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="7" cy="7" r="5"/><path d="M11 11l4 4"/></svg>'
};

// Trình duyệt này lần trước có đăng nhập không (chỉ để khỏi nháy nút "Đăng nhập" trong lúc chờ /api/me)
const maybeIn = () => { try { return localStorage.getItem("p3_in") === "1"; } catch (_) { return false; } };

/* ---------- Đầu trang, chân trang, hộp đăng nhập (vẽ một lần cho mọi trang) ---------- */
function drawShell(active){
  const q = new URLSearchParams(location.search).get("q") || "";
  $("site-header").outerHTML = `<header>
  <div class="wrap">
    <button class="menu" id="menu" aria-label="Mở menu"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 5h14M3 10h14M3 15h14"/></svg></button>
    <a class="logo" href="/">Phim<b>3D</b></a>
    <nav id="nav"><a href="/" class="${active==="trang-chu"?"on":""}">Trang chủ</a>${CATS.map(([k,l])=>`<a href="${L(k)}" class="${active===k?"on":""}">${l}</a>`).join("")}</nav>
    <form class="search" action="/tim-kiem" method="get" role="search">${I.search}<input id="q" name="q" type="search" value="${esc(q)}" placeholder="Tìm tên phim..." aria-label="Tìm phim" maxlength="100"></form>
    <div id="authbox">${maybeIn()?'<span class="sk sk-av"></span>':'<button class="btn c sm" id="login">Đăng nhập</button>'}</div>
  </div>
</header>
<div id="toast" role="status"></div>
<div class="modal" id="am" hidden><form class="mbox" id="af" data-mode="login"><button type="button" class="ib x" id="amx" aria-label="Đóng">✕</button>
  <div class="mtabs"><button type="button" data-am="login">Đăng nhập</button><button type="button" data-am="register">Đăng ký</button></div>
  <label>Email<input id="ae" type="email" required maxlength="120" autocomplete="email"></label>
  <label id="anw" hidden>Tên hiển thị<input id="an" maxlength="40" autocomplete="nickname"></label>
  <label>Mật khẩu<input id="ap" type="password" required minlength="6" maxlength="128" autocomplete="current-password"></label>
  <p class="aerr" id="aerr" role="alert"></p><button class="btn p" id="asub">Đăng nhập</button></form></div>
<div class="modal" id="rm" hidden><form class="mbox rpf" id="rf"><button type="button" class="ib x" id="rmx" aria-label="Đóng">✕</button>
  <h3>Báo lỗi</h3><p class="muted" id="rwhat"></p>
  <div class="rr" id="rr" role="radiogroup" aria-label="Loại lỗi"></div>
  <label>Mô tả thêm <span id="rreq">(không bắt buộc)</span><textarea id="rn" maxlength="500" rows="3" placeholder="Ví dụ: video dừng ở phút 12, phụ đề lệch 2 giây..."></textarea></label>
  <input id="rhp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" class="hp">
  <p class="aerr" id="rerr" role="alert"></p><button class="btn p" id="rsub">Gửi báo lỗi</button></form></div>`;
  $("site-footer").outerHTML = `<footer>
  <div class="wrap">
    <div><a class="logo" href="/">Phim<b>3D</b></a><p>Xem phim bộ, phim lẻ, phim 3D và hoạt hình, cập nhật tập mới mỗi ngày.</p></div>
    <div><h4>Danh mục</h4><a href="/phim-bo">Phim bộ</a><a href="/phim-le">Phim lẻ</a><a href="/phim-3d">Phim 3D</a><a href="/hoat-hinh">Hoạt hình</a></div>
    <div><h4>Hỗ trợ</h4><a href="/">Hỏi đáp</a><a href="/">Liên hệ</a><a href="/">Điều khoản</a></div>
  </div>
</footer>`;
  $("menu").addEventListener("click", () => $("nav").classList.toggle("open"));
  document.querySelector("form.search").addEventListener("submit", e => { if(!$("q").value.trim()) e.preventDefault(); });
}

let tt;
function toast(x){ const el=$("toast"); el.textContent=x; el.classList.add("show"); clearTimeout(tt); tt=setTimeout(()=>el.classList.remove("show"),2200); }
const app = () => $("app");
const setMain = html => { app().innerHTML = html; };
/* Khung chờ (skeleton), chỉ hiện khi dữ liệu chưa có sẵn trong trang */
const skCards = (n=12) => `<div class="grid">${'<div><div class="sk sk-p"></div><div class="sk sk-l"></div></div>'.repeat(n)}</div>`;
const skBox = html => `<div class="skw" role="status" aria-label="Đang tải">${html}</div>`;
const msg = text => setMain(`<p class="wrap empty">${text}</p>`);

/* ---------- Dữ liệu ---------- */
// APIMODE = true khi web chạy qua backend và có dữ liệu thật. Nếu không có API, dùng dữ liệu mẫu (sample.js).
let APIMODE = false;
const ARTS = ["city","hill","planet","sun","wave","moon"];
const fromApi = d => {
  const S = d.seasons ? d.seasons.map(x=>({n:x.number,date:x.release_date||"",eps:x.episodes||[]})) : null;
  const tot = d.episode_total ?? (S||[]).reduce((a,x)=>a+x.eps.length,0);
  return {id:d.id,slug:d.slug,t:d.title,en:d.origin_title||"",k:d.type,y:d.year||"",g:(d.genres||[]).join(", ")||"Đang cập nhật",q:d.quality||"HD",ep:d.type==="le"?0:tot,r:d.rating||0,
    h:d.style?.hue??(d.id*47%360),s:d.style?.art||ARTS[d.id%6],d:d.description||"",poster:d.poster_url||"",banner:d.banner_url||"",v:d.views,l:d.likes,
    sd:d.schedule_days||[],next:d.next_season||null,S,sc:d.season_count??(S?S.length:1),api:1};
};
async function api(url,opt={}){
  const r = await fetch(url,{headers:{"Content-Type":"application/json"},...opt});
  const j = await r.json().catch(()=>({}));
  if(!r.ok){const d=j.detail;const e=new Error(Array.isArray(d)?d.map(x=>String(x.msg).replace(/^Value error, /,"")).join("; "):d||"Có lỗi xảy ra");e.status=r.status;throw e}
  return j;
}
// Dữ liệu công khai server nhúng sẵn trong trang (xem _fill_boot trong main.py). null = không có, gọi API như thường.
// Mỗi phần chỉ dùng một lần: lần vẽ lại sau đó lấy dữ liệu mới từ API.
const BOOT = (() => { try { return JSON.parse($("p3-boot").textContent); } catch (_) { return null; } })();
const hasBoot = k => !!BOOT && Object.hasOwn(BOOT, k);
const takeBoot = k => { const v = BOOT[k]; delete BOOT[k]; return v; };
const listKey = p => { const s = new URLSearchParams(p); s.sort(); return "list:" + s; };
const movieKey = slug => "movie:" + slug, dayKey = d => "day:" + d;
const SAMPLE = () => window.P3_SAMPLE || [];
const TYPES = {"phim-bo":"bo","phim-le":"le","phim-3d":"3d","hoat-hinh":"hh"};
/** Danh sách phim. opts: {type, q, genre, sort: new|top|views, limit, page} */
async function movies(opts={}){
  if(APIMODE){
    const p = new URLSearchParams(Object.entries(opts).filter(([,v])=>v!==undefined&&v!==""&&v!==null));
    const k = listKey(p), j = hasBoot(k) ? takeBoot(k) : await api(`/api/movies?${p}`);
    return {items:j.items.map(fromApi), total:j.total};
  }
  let a = SAMPLE();
  if(opts.type) a = a.filter(m=>m.k===opts.type);
  if(opts.genre) a = a.filter(m=>m.g.split(", ").includes(opts.genre));
  if(opts.q){const s=norm(opts.q.trim());a=a.filter(m=>norm(m.t+" "+m.en+" "+m.g).includes(s))}
  a = [...a].sort(opts.sort==="top"?(x,y)=>y.r-x.r:opts.sort==="views"?(x,y)=>views(y)-views(x):(x,y)=>y.y-x.y||y.r-x.r);
  const lim = opts.limit||24, pg = opts.page||1;
  return {items:a.slice((pg-1)*lim,pg*lim), total:a.length};
}
/** Một phim theo slug (kèm danh sách phần/tập). null nếu không có. */
async function movieBySlug(slug){
  if(APIMODE){
    const k = movieKey(slug);
    if(hasBoot(k)){ const d = takeBoot(k); return d && fromApi(d); }
    const r = await fetch(`/api/movies/slug/${encodeURIComponent(slug)}`);
    if(r.status===404) return null;
    if(!r.ok) throw new Error("Không tải được phim");
    return fromApi(await r.json());
  }
  return SAMPLE().find(m=>m.slug===slug) || null;
}
async function schedule(day){
  if(APIMODE){ const k = dayKey(day); return (hasBoot(k) ? takeBoot(k) : await api(`/api/schedule?day=${day}`)).items.map(fromApi); }
  const M=SAMPLE(),a=M.filter(m=>m.ep&&m.id%7===day||m.k==="3d"&&m.id%7===(day+3)%7);
  return a.length?a:M.filter(m=>m.ep).slice(day,day+3);
}

/* ---------- Poster vẽ bằng SVG khi phim chưa có ảnh ---------- */
function art(m,w,h,label){
  const src=w>=800?(m.banner||m.poster):(m.poster||m.banner);
  if(src)return `<img src="${esc(src)}" alt="${esc(m.t)}" loading="lazy" style="width:100%;height:100%;object-fit:cover;display:block">`;
  const c1=`hsl(${m.h} 70% 55%)`,c2=`hsl(${(m.h+40)%360} 60% 18%)`,c3=`hsl(${(m.h+200)%360} 70% 65%)`,id="g"+m.id+w;
  const shapes={
    city:Array.from({length:9},(_,i)=>{const bh=h*(.25+((i*37)%50)/100);return `<rect x="${i*w/9}" y="${h-bh}" width="${w/9-3}" height="${bh}" fill="#0008"/>`}).join("")+`<circle cx="${w*.7}" cy="${h*.28}" r="${w*.12}" fill="${c3}" opacity=".8"/>`,
    hill:`<circle cx="${w*.3}" cy="${h*.3}" r="${w*.14}" fill="${c3}" opacity=".85"/><path d="M0 ${h*.7} Q${w*.3} ${h*.45} ${w*.6} ${h*.68} T${w} ${h*.6} V${h} H0Z" fill="#0006"/><path d="M0 ${h*.82} Q${w*.4} ${h*.62} ${w} ${h*.8} V${h} H0Z" fill="#000a"/>`,
    planet:`<circle cx="${w*.55}" cy="${h*.38}" r="${w*.26}" fill="${c3}"/><ellipse cx="${w*.55}" cy="${h*.38}" rx="${w*.42}" ry="${w*.07}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>`+Array.from({length:14},(_,i)=>`<circle cx="${(i*71)%w}" cy="${(i*53)%(h*.8)}" r="1.5" fill="#fff"/>`).join(""),
    sun:`<circle cx="${w*.5}" cy="${h*.55}" r="${w*.3}" fill="${c3}"/><rect y="${h*.62}" width="${w}" height="${h*.38}" fill="#0009"/>`,
    wave:`<circle cx="${w*.75}" cy="${h*.22}" r="${w*.08}" fill="${c3}"/>`+[0,1,2].map(i=>`<path d="M0 ${h*(.55+i*.12)} Q${w*.25} ${h*(.5+i*.12)} ${w*.5} ${h*(.55+i*.12)} T${w} ${h*(.55+i*.12)} V${h} H0Z" fill="#000" opacity="${.25+i*.2}"/>`).join(""),
    moon:`<circle cx="${w*.62}" cy="${h*.3}" r="${w*.2}" fill="${c3}"/><circle cx="${w*.7}" cy="${h*.26}" r="${w*.18}" fill="${c2}"/><path d="M0 ${h} L${w*.2} ${h*.6} L${w*.35} ${h*.75} L${w*.55} ${h*.5} L${w*.8} ${h*.78} L${w} ${h*.65} V${h}Z" fill="#000a"/>`
  };
  const txt=label?`<text x="${w/2}" y="${h*.9}" text-anchor="middle" font-family="Be Vietnam Pro,sans-serif" font-weight="900" font-size="${w/11}" fill="#fff">${esc(m.t.toUpperCase().slice(0,18))}</text>`:"";
  return `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${esc(m.t)}"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#${id})"/>${shapes[m.s]||""}${txt}</svg>`;
}
const card=m=>`<a class="card" href="${D(m)}"><div class="poster">${art(m,200,300,true)}<span class="badge">${esc(m.q)}</span>${m.ep?`<span class="ep">${m.api?m.ep+" tập":`Tập ${Math.max(1,m.ep-(m.id%3))}/${m.ep}`}</span>`:""}<span class="sub">${m.id%2?"Vietsub":"Thuyết minh"}</span></div><h3>${esc(m.t)}</h3><small>${m.y} · <span class="star">★ ${m.r}</span></small></a>`;
const row=(title,list,more)=>`<section class="row wrap"><div class="head"><h2>${title}</h2>${more?`<a href="${L(more)}">Xem tất cả ›</a>`:""}</div><div class="grid">${list.map(card).join("")}</div></section>`;

/* ---------- Phần / tập ----------
   s trong các hàm dưới là vị trí của phần trong danh sách (từ 1). Số phần thật (crawler/admin đặt, có thể là 1, 3...) lấy bằng sNum. */
const sNum=(m,s)=>m.S?.[s-1]?.n??s;
const nS=m=>m.S?Math.max(1,m.S.length):m.api?Math.max(1,m.sc||1):m.ep?1+(m.id%3):1;
const nE=(m,s)=>m.S?Math.max(1,m.S[s-1]?.eps.length||0):m.api?1:m.ep?4+((m.id+s)%5):1;
const totalE=m=>Array.from({length:nS(m)},(_,i)=>nE(m,i+1)).reduce((a,b)=>a+b,0);
const dur=(m,s,e)=>m.S?((x)=>!x?"":x>=60?`${Math.floor(x/60)} giờ ${x%60} phút`:`${x} phút`)(m.S[s-1]?.eps[e-1]?.duration_min):m.ep?`${40+((m.id*7+s*3+e*5)%20)} phút`:"1 giờ 58 phút";
const day0=(m,s,e)=>m.S?(m.S[s-1]?.eps[e-1]?.release_date||m.S[s-1]?.date||"").split("-").reverse().join("/"):`${pad(1+((m.id*3+s*5)%27))}/${pad(1+((m.id+s*2)%11))}/${m.y}`;
const fmt=n=>n>=1e6?(n/1e6).toFixed(1).replace(".",",")+" triệu":n>=1e3?(n/1e3).toFixed(1).replace(".",",")+"K":String(n);
const views=m=>m.v??m.id*937%5000+400,likes=m=>m.l??m.id*83117%1900000+12000;
const epName=(m,s,e)=>m.ep?`Phần ${s} · Tập ${e}`:"Phần 1 · FULL";
const thumb=(m,s,e,cur)=>`<div class="thumb">${art(m,320,180,false)}<span class="l">SS${sNum(m,s)}</span><span class="d">${dur(m,s,e)}</span>${cur?`<span class="pl0">${I.play}</span>`:""}</div>`;
const ago=t=>{const d=new Date(t),x=(Date.now()-d)/1000;return x<60?"vừa xong":x<3600?Math.floor(x/60)+" phút trước":x<86400?Math.floor(x/3600)+" giờ trước":x<604800?Math.floor(x/86400)+" ngày trước":d.toLocaleDateString("vi-VN")};

/* ---------- Bình luận ---------- */
const AVC=["#c2410c","#7c3aed","#0e7490","#be185d","#4d7c0f","#b45309"];
const CM=[
 {n:"Minh Khôi",t:"2 ngày trước",x:"Phần này hình ảnh đẹp hơn hẳn phần trước, mong ra tập mới sớm.",r:[{n:"Quản trị Phim3D",a:1,t:"2 ngày trước",x:"Cảm ơn bạn, tập mới sẽ lên theo lịch chiếu nhé."}]},
 {n:"Lan Anh",v:"VIP",t:"05/12/2026",x:"Bao lâu thì có phần tiếp theo vậy ad?",lk:1,r:[{n:"Quản trị Phim3D",a:1,t:"05/12/2026",x:"Phần mới đang lồng tiếng, xong là lên ngay."}]},
 {n:"Hoàng Nam",t:"04/12/2026",x:"Mở đầu hơi chậm nhưng càng xem càng cuốn. Hóng tập sau."},
 {n:"Thu Trang",v:"SVIP",t:"29/11/2026",x:"Bản thuyết minh nghe rất tự nhiên, cảm ơn nhóm dịch."}
];
const cmHTML=(c,i)=>`<div class="cm"><span class="av" style="background:${c.a?"#d8325a":AVC[i%AVC.length]}">${esc(c.n[0])}</span><div><header><b>${esc(c.n)}</b>${c.a?'<span class="chip r chip s">QUẢN TRỊ</span>':""}${c.v?`<span class="chip y chip s">${c.v}</span>`:""}<span>${c.t}</span></header><p>${esc(c.x)}</p><button class="lk" data-like="${c.lk||0}">👍 Thích${c.lk?" · "+c.lk:""}</button>${c.r?`<div class="rep">${c.r.map((x,j)=>cmHTML(x,i+j+1)).join("")}</div>`:""}</div></div>`;
const commentsDemo=(sample)=>`<div class="sec"><h2>${I.chat}Bình luận ${sample?`<span class="c">· ${CM.length+3}</span>`:""}</h2><div class="lg">Đăng nhập để bình luận và trả lời người xem khác.<button class="btn c sm" data-t="Đăng nhập sẽ hoạt động khi nối với máy chủ.">${I.login}Đăng nhập</button></div>${sample?CM.map(cmHTML).join("")+'<p class="note" style="margin-top:16px">Bình luận ở trên là dữ liệu mẫu.</p>':'<p class="muted" style="text-align:center;font-size:14px;margin-top:22px">Chưa có bình luận nào. Hãy là người đầu tiên!</p>'}</div>`;
const cmWho=()=>ME?`<input id="cn" type="hidden" value="${esc(ME.name)}"><p class="muted" style="margin:0;font-size:14px">Bình luận với tên <b>${esc(ME.name)}</b></p>`:`<input id="cn" maxlength="40" placeholder="Tên của bạn (hoặc đăng nhập)" required aria-label="Tên">`;
const comments=(sample)=>APIMODE?`<div class="sec"><h2>${I.chat}Bình luận <span class="c" id="ccount"></span></h2><form id="cf" class="cf"><div id="cwho">${cmWho()}</div><textarea id="cc" maxlength="1000" placeholder="Viết bình luận..." required aria-label="Nội dung bình luận"></textarea><button class="btn c sm">Gửi bình luận</button></form><div id="clist"></div></div>`:commentsDemo(sample);
// Trang chi tiết / xem phim gán P3.cmt = {id, season, episode} để form bình luận biết gửi vào đâu
function loadComments(){
  const box=$("clist"),c=P3.cmt;if(!box||!c)return;
  fetch(`/api/movies/${c.id}/comments`).then(r=>r.json()).then(j=>{
    $("ccount").textContent=j.total?"· "+j.total:"";
    box.innerHTML=j.items.length?j.items.map((x,i)=>cmHTML({n:x.name,t:ago(x.created_at),x:x.content,a:x.role==="admin"},i)).join(""):'<p class="muted" style="text-align:center;font-size:14px;margin-top:22px">Chưa có bình luận nào. Hãy là người đầu tiên!</p>';
  }).catch(()=>{box.innerHTML='<p class="note">Không tải được bình luận.</p>'});
}

/* ---------- Tài khoản người xem ---------- */
let ME=null, meReady=Promise.resolve(); // meReady: xong khi đã biết người xem có đăng nhập hay không
const UL={saved:["Lưu phim","Đã lưu",I.book],liked:["Thích","Đã thích",I.heart],follows:["Nhận thông báo","Đang nhận thông báo",I.bell]};
const ub=(k,m)=>{const on=!!ME?.[k]?.includes(m.id);return `<button class="btn o sm ${on?"on":""}" data-ul="${k}" data-mid="${m.id}">${UL[k][2]}<span>${UL[k][on?1:0]}</span></button>`};
async function loadMe(){
  if(!APIMODE){ME=null;return}
  try{const r=await fetch("/api/me");ME=r.ok?await r.json():null}catch(_){ME=null}
  drawAuth();
}
// Trang được vẽ trước khi biết người xem là ai: cập nhật nút Lưu/Thích và form bình luận tại chỗ, không vẽ lại cả trang
function syncMe(){
  if(!ME)return;
  document.querySelectorAll("[data-ul]").forEach(b=>{const k=b.dataset.ul,on=ME[k].includes(+b.dataset.mid);b.classList.toggle("on",on);b.querySelector("span").textContent=UL[k][on?1:0]});
  const w=$("cwho");if(w)w.innerHTML=cmWho();
}
function drawAuth(){
  const box=$("authbox");
  try{ME?localStorage.setItem("p3_in","1"):localStorage.removeItem("p3_in")}catch(_){}
  if(!ME){box.innerHTML='<button class="btn c sm" id="login">Đăng nhập</button>';return}
  const dd=$("dd");if(dd&&!dd.hidden)return; // đang mở menu thì không vẽ lại
  box.innerHTML=`<button class="ib bell" id="bell" aria-label="Thông báo">${I.bell}${ME.unread?`<span class="bd">${ME.unread>9?"9+":ME.unread}</span>`:""}</button><button class="me" id="mebtn" aria-label="Tài khoản">${esc((ME.name||"?")[0].toUpperCase())}</button><div class="dd" id="dd" hidden></div>`;
}
const NL=n=>W({slug:n.movie_slug},n.season||1,n.episode||1);
const nItem=(n,cls)=>`<a class="${cls} ${n.read?"":"unread"}" href="${NL(n)}" data-nid="${n.id}"><b>${esc(n.movie_title)}</b>${esc(n.text)}<br><small>${ago(n.created_at)}</small></a>`;
async function openDD(kind){
  const dd=$("dd");
  if(!dd.hidden&&dd.dataset.k===kind){dd.hidden=true;return}
  dd.dataset.k=kind;dd.hidden=false;
  if(kind==="menu"){
    dd.innerHTML=`<div class="hd"><b>${esc(ME.name)}</b><small>${esc(ME.email)}</small></div>
    <a href="/tai-khoan">${I.user}Thông tin tài khoản</a><a href="/tai-khoan/da-luu">${I.book}Phim đã lưu · ${ME.saved.length}</a>
    <a href="/tai-khoan/yeu-thich">${I.heart}Yêu thích · ${ME.liked.length}</a><a href="/tai-khoan/theo-doi">${I.bell}Nhận thông báo · ${ME.follows.length}</a><a href="/tai-khoan/lich-su">${I.play}Đã xem gần đây</a>
    <button class="it" id="logout">${I.login}Đăng xuất</button>`;
  }else{
    dd.innerHTML='<p class="empty" style="padding:16px">Đang tải...</p>';
    try{const j=await api("/api/me/notifications/list?limit=8");
      dd.innerHTML=`<div class="hd"><b>Thông báo</b><small>${j.unread?j.unread+" chưa đọc":"Không có thông báo mới"}</small></div>`+
        (j.items.length?j.items.map(n=>nItem(n,"n")).join(""):'<p class="muted" style="padding:10px;font-size:14px">Bấm "Nhận thông báo" ở trang phim để được báo khi có tập mới.</p>')+
        `<div class="ft"><a href="/thong-bao">Xem tất cả</a>${j.unread?'<button id="readall">Đánh dấu đã đọc</button>':""}</div>`;
    }catch(e){dd.innerHTML=`<p class="empty" style="padding:16px">${esc(e.message)}</p>`}
  }
}
function openAuth(mode,why){
  $("am").hidden=false;setAuthMode(mode);
  $("aerr").textContent=why||"";
  setTimeout(()=>$("ae").focus(),30);
}
function setAuthMode(mode){
  $("af").dataset.mode=mode;
  document.querySelectorAll("[data-am]").forEach(b=>b.classList.toggle("on",b.dataset.am===mode));
  $("anw").hidden=mode!=="register";
  $("an").required=mode==="register";
  $("ap").autocomplete=mode==="register"?"new-password":"current-password";
  $("asub").textContent=mode==="register"?"Tạo tài khoản":"Đăng nhập";
}
// Sau khi đăng nhập/đăng xuất, vẽ lại trang hiện tại để nút Lưu/Thích và form bình luận đúng trạng thái
const rerender=()=>P3.page&&P3.page();

// Báo lỗi: nút có data-report mở form; trang gán P3.rep = {id, season?, episode?, label}
const RREASONS=[["video","Video không phát"],["wrong_episode","Sai tập / sai phim"],["subtitle","Phụ đề lỗi"],["audio","Âm thanh lỗi"],["info","Sai thông tin phim"],["other","Khác"]];
function openReport(){
  const r=P3.rep;if(!r)return;
  if(!APIMODE)return toast("Báo lỗi chỉ gửi được khi chạy web qua backend.");
  const ep=r.episode!=null;
  $("rwhat").textContent=r.label||"";
  $("rr").innerHTML=RREASONS.filter(([k])=>ep?k!=="info":!["subtitle","audio"].includes(k))
    .map(([k,l],i)=>`<label><input type="radio" name="rsn" value="${k}" ${i?"":"checked"}><span>${l}</span></label>`).join("");
  $("rn").value="";$("rerr").textContent="";$("rhp").value="";$("rreq").textContent="(không bắt buộc)";
  $("rm").hidden=false;
}
function bindReport(){
  $("rm").addEventListener("click",e=>{if(e.target.id==="rm"||e.target.closest("#rmx"))$("rm").hidden=true});
  $("rr").addEventListener("change",()=>{const o=$("rf").rsn.value==="other";$("rreq").textContent=o?"(bắt buộc)":"(không bắt buộc)";$("rn").required=o});
  $("rf").addEventListener("submit",async e=>{
    e.preventDefault();const r=P3.rep,b=$("rsub");if(!r)return;
    const body={movie_id:r.id,season:r.season??null,episode:r.episode??null,reason:$("rf").rsn.value,note:$("rn").value.trim(),page_url:location.href,website:$("rhp").value};
    b.disabled=true;$("rerr").textContent="";
    try{await api("/api/reports",{method:"POST",body:JSON.stringify(body)});$("rm").hidden=true;toast("Đã gửi báo lỗi. Cảm ơn bạn!")}
    catch(x){$("rerr").textContent=x.message}
    b.disabled=false;
  });
}

function bindShell(){
  bindReport();
  $("am").addEventListener("click",e=>{
    if(e.target.id==="am"||e.target.closest("#amx"))$("am").hidden=true;
    const t=e.target.closest("[data-am]");if(t)setAuthMode(t.dataset.am);
  });
  addEventListener("keydown",e=>{if(e.key==="Escape"){$("am").hidden=true;$("rm").hidden=true;const dd=$("dd");if(dd)dd.hidden=true}});
  $("af").addEventListener("submit",async e=>{
    e.preventDefault();
    const mode=e.target.dataset.mode,b=$("asub"),err=$("aerr");
    const body={email:$("ae").value.trim(),password:$("ap").value};
    if(mode==="register")body.name=$("an").value.trim();
    b.disabled=true;err.textContent="";
    try{await api(`/api/auth/${mode}`,{method:"POST",body:JSON.stringify(body)});
      $("am").hidden=true;$("ap").value="";
      await loadMe();toast(mode==="register"?`Chào ${ME.name}, tài khoản đã được tạo`:`Chào ${ME.name}`);rerender();
    }catch(x){err.textContent=x.message}
    b.disabled=false;
  });
  document.addEventListener("click",async e=>{
    const t=e.target;
    if(t.closest("#login")){if(!APIMODE)return toast("Tài khoản chỉ dùng được khi chạy web qua backend.");return openAuth("login")}
    if(t.closest("#mebtn"))return openDD("menu");
    if(t.closest("#bell"))return openDD("notif");
    if(t.closest("#logout")){await api("/api/auth/logout",{method:"POST"}).catch(()=>{});ME=null;drawAuth();toast("Đã đăng xuất");rerender();return}
    if(t.closest("#readall")){await api("/api/me/notifications/read",{method:"POST",body:JSON.stringify({ids:[]})}).catch(()=>{});if(ME)ME.unread=0;const dd=$("dd");if(dd)dd.hidden=true;drawAuth();if(P3.onReadAll)P3.onReadAll();return}
    const na=t.closest("[data-nid]");
    if(na&&ME&&na.classList.contains("unread"))api("/api/me/notifications/read",{method:"POST",body:JSON.stringify({ids:[na.dataset.nid]})}).catch(()=>{});
    const dd=$("dd");
    if(dd&&!dd.hidden&&(!t.closest("#authbox")||t.closest("#dd a")))dd.hidden=true;
    const u=t.closest("[data-ul]");
    if(u){
      if(!APIMODE)return toast("Tài khoản chỉ dùng được khi chạy web qua backend.");
      if(!ME)return openAuth("login","Đăng nhập để "+UL[u.dataset.ul][0].toLowerCase()+".");
      const k=u.dataset.ul,mid=+u.dataset.mid,on=!ME[k].includes(mid);
      try{await api(`/api/me/${k}/${mid}`,{method:on?"PUT":"DELETE"});
        ME[k]=on?[mid,...ME[k]]:ME[k].filter(x=>x!==mid);
        document.querySelectorAll(`[data-ul="${k}"][data-mid="${mid}"]`).forEach(b=>{b.classList.toggle("on",on);b.querySelector("span").textContent=UL[k][on?1:0]});
        toast(on?{saved:"Đã lưu phim",liked:"Đã thêm vào yêu thích",follows:"Bạn sẽ nhận thông báo khi có tập mới"}[k]:{saved:"Đã bỏ lưu",liked:"Đã bỏ thích",follows:"Đã tắt thông báo phim này"}[k]);
      }catch(x){toast(x.message)}
      return;
    }
    const rmh=t.closest("[data-rmh]");
    if(rmh){e.preventDefault();try{await api(`/api/me/history/${rmh.dataset.rmh}`,{method:"DELETE"});rmh.closest(".wide").remove();toast("Đã xoá khỏi lịch sử xem")}catch(x){toast(x.message)}return}
    const rm=t.closest("[data-rm]");
    if(rm){const [k,mid]=rm.dataset.rm.split(":");try{await api(`/api/me/${k}/${mid}`,{method:"DELETE"});ME[k]=ME[k].filter(x=>x!=mid);rm.closest(".itm").remove();toast("Đã bỏ khỏi danh sách")}catch(x){toast(x.message)}return}
    // Nút nhỏ dùng chung trong nội dung trang
    if(!t.closest("#app"))return;
    if(t.closest("[data-report]"))return openReport();
    const tb=t.closest("[data-t]");
    if(tb){toast(tb.dataset.t);return}
    const cp=t.closest("[data-copy]");
    if(cp){navigator.clipboard?.writeText(cp.dataset.copy).then(()=>toast("Đã chép tên gốc"),()=>toast("Không chép được, bạn bôi đen để chép nhé."));return}
    const lk=t.closest("[data-like]");
    if(lk){const on=lk.classList.toggle("on"),n=+lk.dataset.like+(on?1:0);lk.textContent="👍 Thích"+(n?" · "+n:"");return}
  });
  // Gửi bình luận
  document.addEventListener("submit",ev=>{
    if(ev.target.id!=="cf")return;ev.preventDefault();
    const c=P3.cmt;if(!c)return;
    const body={name:$("cn").value.trim(),content:$("cc").value.trim()};
    if(c.season){body.season=c.season;body.episode=c.episode}
    if(!body.name||!body.content)return;
    fetch(`/api/movies/${c.id}/comments`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})
      .then(r=>{if(!r.ok)throw 0;$("cc").value="";toast("Đã gửi bình luận");loadComments()}).catch(()=>toast("Gửi bình luận không thành công."));
  });
  // Cập nhật số thông báo chưa đọc mỗi phút
  setInterval(()=>{if(APIMODE&&ME&&!document.hidden)fetch("/api/me").then(r=>r.ok?r.json():null).then(d=>{if(d&&d.unread!==ME.unread){Object.assign(ME,d);drawAuth()}}).catch(()=>{})},60000);
}

/* ---------- Lịch sử xem (chỉ khi đã đăng nhập) ---------- */
const tfmt=x=>{x=Math.max(0,Math.floor(x||0));const h=Math.floor(x/3600),mi=Math.floor(x%3600/60),se=x%60;return (h?h+":"+pad(mi):mi)+":"+pad(se)};
const pct=h=>h&&h.duration?Math.min(100,Math.round(h.position/h.duration*100)):0;
const progBar=h=>pct(h)?`<span class="prog"><i style="width:${pct(h)}%"></i></span>`:"";
/** Lưu vị trí đang xem. keepalive=true khi rời trang để trình duyệt vẫn gửi đi. */
function saveProgress(movieId,season,episode,position,duration,keepalive){
  if(!APIMODE||!ME||!(position>=0))return Promise.resolve();
  return fetch("/api/me/history",{method:"PUT",keepalive:!!keepalive,headers:{"Content-Type":"application/json"},
    body:JSON.stringify({movie_id:movieId,season,episode,position:Math.round(position),duration:Math.round(duration||0)})}).catch(()=>{});
}
async function movieProgress(movieId){
  await meReady;
  if(!APIMODE||!ME)return [];
  try{return (await api(`/api/me/history/${movieId}`)).items}catch(_){return []}
}
async function recentHistory(limit=12){
  await meReady;
  if(!APIMODE||!ME)return [];
  try{return (await api(`/api/me/history?limit=${limit}`)).items.map(d=>({m:fromApi(d),h:d.last}))}catch(_){return []}
}
// Thẻ ngang "xem tiếp": bấm vào mở đúng tập đã xem, trang xem sẽ tự phát tiếp từ đoạn đã lưu
const contCard=({m,h},rm)=>`<a class="wide" href="${W(m,h.season,h.episode)}">${art(m,480,270,false)}${rm?`<button class="hrm" data-rmh="${m.id}" title="Xoá khỏi lịch sử">✕ Xoá</button>`:""}<div><h3>${esc(m.t)}</h3><small>${m.ep?`Phần ${h.season} · Tập ${h.episode}`:"FULL"}</small><span class="left">${h.duration&&h.position>=h.duration-15?"Đã xem hết":`Đã xem ${tfmt(h.position)}${h.duration?" / "+tfmt(h.duration):""}`}</span></div>${progBar(h)}</a>`;

/* ---------- Khởi động trang ---------- */
// active: mục menu đang sáng. page: hàm vẽ nội dung trang (có thể async), được gọi lại sau khi đăng nhập/đăng xuất.
P3.start = async (active, page) => {
  drawShell(active);
  bindShell();
  P3.page = async () => { try { await page(); } catch (e) { console.error(e); msg("Không tải được dữ liệu. Kiểm tra lại máy chủ."); } };
  if (BOOT) APIMODE = true; // có dữ liệu nhúng nghĩa là backend và database đang chạy
  else try {
    const r = await fetch("/api/health");
    APIMODE = r.ok && (r.headers.get("content-type")||"").includes("json");
  } catch (_) { APIMODE = false; }
  // Vẽ nội dung phim ngay, không chờ thông tin đăng nhập
  if (APIMODE) meReady = loadMe(); else drawAuth();
  await P3.page();
  await meReady;
  syncMe();
};
Object.assign(P3, {G,CATS,esc,norm,slugify,pad,$,D,W,L,SEARCH,I,toast,setMain,msg,fromApi,api,movies,movieBySlug,schedule,art,card,row,
  nS,nE,sNum,totalE,dur,day0,fmt,views,likes,epName,thumb,ago,comments,loadComments,ub,nItem,skCards,skBox,tfmt,progBar,saveProgress,movieProgress,recentHistory,contCard,openAuth,drawAuth,TYPES,
  get APIMODE(){return APIMODE}, get ME(){return ME}, set ME(v){ME=v}});
