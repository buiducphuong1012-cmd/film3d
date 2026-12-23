# Phim3D Web

Web xem phim Phim3D: API (FastAPI, Python) + giao diện (HTML/CSS/JS thuần), chạy trên cổng 3000.

Phim và tập do repo **phim3d-crawler** đưa vào MongoDB. Hai repo không dùng chung code, chỉ dùng chung
một database MongoDB: cấu trúc dữ liệu xem ở [docs/MONGODB.md](docs/MONGODB.md).

```
phim3d-web/
├─ backend/            API FastAPI (app/), seed.py + sample_movies.json (phim mẫu)
├─ frontend/           các trang HTML + assets/css, assets/js
├─ frontend-react/     giao diện mới bằng React + TypeScript, đang chuyển dần từng trang
├─ docs/MONGODB.md     cấu trúc database dùng chung với crawler
├─ Dockerfile, docker-compose.yml (kèm MongoDB local tuỳ chọn)
├─ start.sh, run-web.bat   chạy không cần Docker
└─ .env.example        copy thành .env
```

## Cấu hình

```
cp .env.example .env      # điền MONGODB_URI, AUTH_SECRET
```

- `MONGODB_URI`, `MONGODB_DB`: phải giống với `.env` của crawler.
- `AUTH_SECRET`: khoá ký phiên đăng nhập, tạo bằng `python -c "import secrets;print(secrets.token_urlsafe(48))"`.
  Đổi khoá này thì mọi người phải đăng nhập lại. Khi web chạy HTTPS, đặt `COOKIE_SECURE=true`.
- MongoDB Atlas → Network Access phải cho phép IP của server.

## Chạy bằng Docker

```
docker compose up -d --build                      # web, MongoDB ở Atlas/server khác
docker compose --profile local-db up -d --build   # web + MongoDB trên máy này (để thử)
docker compose run --rm web python seed.py        # nạp 22 phim mẫu (xoá: python seed.py --remove)
```

Mở http://localhost:3000. Với MongoDB local, `.env` dùng
`MONGODB_URI=mongodb://phim3d:phim3d_local@host.docker.internal:27017/?authSource=admin`; crawler (repo kia) dùng
cùng dòng này. Xoá sạch dữ liệu thử: `docker compose --profile local-db down -v`.

## Chạy không Docker

- Windows: bấm đúp `run-web.bat` (thêm `--seed` để nạp phim mẫu).
- Linux/macOS/Git Bash: `./start.sh` (`--seed`, `--dev`).

Cần Python 3.10 trở lên. Các trang phải mở qua `http://localhost:3000`, không mở thẳng file HTML.

## Đường dẫn web phim

| Đường dẫn | Trang (file trong `frontend/`) |
|---|---|
| `/` | Trang chủ (`index.html`) |
| `/phim/<slug>` | Chi tiết phim (`phim.html`) |
| `/xem/<slug>/phan-<n>/tap-<n>` | Xem phim (`xem.html`) |
| `/tim-kiem?q=<từ khoá>&loai=bo\|le\|3d\|hh&trang=2` | Tìm kiếm (`tim-kiem.html`), không cần gõ dấu |
| `/phim-moi`, `/xem-nhieu` (chỉ bản React), `/phim-bo`, `/phim-le`, `/phim-3d`, `/hoat-hinh` (`?trang=2`), `/lich-chieu` | Danh mục (`danh-muc.html`) |
| `/tai-khoan`, `/tai-khoan/da-luu`, `/tai-khoan/yeu-thich`, `/tai-khoan/theo-doi`, `/tai-khoan/lich-su`, `/thong-bao` | Tài khoản (`tai-khoan.html`) |

Cấu trúc frontend:

```
frontend/
  index.html  phim.html  xem.html  tim-kiem.html  danh-muc.html  tai-khoan.html
  assets/css/app.css          giao diện chung
  assets/js/core.js           đầu trang, chân trang, đăng nhập, thẻ phim, bình luận, gọi API
  assets/js/sample.js         dữ liệu mẫu khi chưa có API
  assets/js/home.js | category.js | detail.js | watch.js | search.js | account.js   mỗi trang một file
```

- Không còn dấu `#` trên đường dẫn. Link cũ dạng `/#phim-1` vẫn tự chuyển sang `/phim/<slug>`.
- Các trang cần mở qua backend (`http://localhost:3000`), không mở thẳng file HTML được vì đường dẫn đẹp do backend trả về.
- Sau khi sửa CSS/JS, tăng số `?v=1` trong 6 file HTML để trình duyệt tải bản mới.
- Nếu đặt Nginx phía trước, chỉ cần chuyển tiếp mọi đường dẫn về backend.

## Giao diện React (đang chuyển dần)

`frontend-react/` là giao diện mới, chạy song song với `frontend/`. Biến `REACT_PAGES` trong `.env` chọn trang nào dùng
bản React: `REACT_PAGES=tat-ca` là tất cả, hoặc chọn từng trang như `REACT_PAGES=trang-chu,phim`; để trống là tất cả dùng bản cũ. Trang React bị lỗi thì bỏ tên trang đó đi rồi chạy
`docker compose up -d`. Trên Render: sửa giá trị `REACT_PAGES` trong `render.yaml` rồi push (`ban-cu` là tất cả dùng bản cũ).

- Tên trang: `trang-chu`, `danh-muc` (gồm lịch chiếu), `tim-kiem`, `tai-khoan` (gồm thông báo), `phim`, `xem`.
- Trong `frontend-react/src`: `pages/` mỗi trang một file, `components/` phần dùng chung, `player/` trình phát, `lib/` gọi API.
- Docker tự build phần React. Chạy không Docker thì cần Node.js 22.22 trở lên: `cd frontend-react`, `npm ci`, `npm run build`.
- Khi sửa giao diện React: chạy web ở cổng 3000, rồi `npm run dev` trong `frontend-react/` và mở http://localhost:5173.
- `app.css` dùng chung cho cả hai bản.

## API web phim

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | /api/health | kiểm tra kết nối DB |
| GET | /api/movies?type=bo\|le\|3d\|hh&q=&genre=&sort=new\|top\|views&page=&limit= | danh sách, tìm không dấu |
| GET | /api/movies/{id} | chi tiết phim kèm phần/tập |
| GET | /api/schedule?day=0..6 | lịch chiếu (0 = Thứ 2) |
| POST | /api/movies/{id}/view | +1 lượt xem |
| GET/POST | /api/movies/{id}/comments | bình luận `{"name","content","season","episode"}`; đã đăng nhập thì lấy tên tài khoản |
| POST | /api/auth/register, /api/auth/login, /api/auth/logout | `{"email","name","password"}`, phiên lưu trong cookie HttpOnly |
| GET | /api/me | tài khoản hiện tại + số thông báo chưa đọc |
| POST | /api/me/profile, /api/me/password | đổi tên/email, đổi mật khẩu |
| PUT/DELETE | /api/me/{saved\|liked\|follows}/{movie_id} | lưu phim, yêu thích, nhận thông báo |
| GET | /api/me/{saved\|liked\|follows} | danh sách phim tương ứng |
| GET | /api/me/notifications/list | thông báo tập mới |
| POST | /api/me/notifications/read | `{"ids": []}` (rỗng = đánh dấu tất cả đã đọc) |
| PUT | /api/me/history | lưu vị trí xem `{"movie_id","season","episode","position","duration"}` (giây) |
| GET | /api/me/history?limit= | phim xem gần nhất, mỗi phim kèm tập và vị trí xem sau cùng (`last`) |
| GET/DELETE | /api/me/history/{movie_id} | vị trí đã xem từng tập của 1 phim / xoá khỏi lịch sử |

Khi đã đăng nhập, trang xem phim tự lưu vị trí đang xem (mỗi 5 phút, khi dừng và khi rời trang); mở lại tập đó sẽ phát tiếp từ đoạn đã lưu. Trang chủ có hàng "Xem tiếp".

Khi crawler thêm một tập mới, mọi tài khoản bật "Nhận thông báo" cho phim đó sẽ có thông báo trong chuông.

Cấu trúc dữ liệu: [docs/MONGODB.md](docs/MONGODB.md).

## Bảo mật

- `.env` nằm trong `.gitignore`, không commit.
- Mật khẩu lưu dạng băm scrypt. Đăng nhập sai 10 lần trong 10 phút sẽ bị chặn tạm.
- Bình luận vẫn cho khách chưa đăng nhập; trước khi mở công khai nên thêm chống spam.
