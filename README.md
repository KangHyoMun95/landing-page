# ToolBox Studio — Landing Page

Trang landing page giới thiệu studio chuyên **thiết kế và phát triển website, ứng dụng mobile và các sản phẩm liên quan tới trò chơi**, kèm một **mini game rắn săn mồi** chơi trực tiếp ngay trên trang.

Viết bằng **HTML, CSS và JavaScript thuần** — không framework, không thư viện, không CDN, không bước build. Tải về là chạy được.

---

## Tính năng

- **8 khu vực nội dung:** header cố định, hero, dịch vụ, dự án, mini game, quy trình, liên hệ, footer.
- **Mini game rắn săn mồi** vẽ bằng Canvas 2D — chơi được bằng bàn phím, vuốt màn hình hoặc d-pad cảm ứng.
- **Responsive** đầy đủ từ 320px tới desktop, menu hamburger dưới 768px.
- **Form liên hệ** có kiểm tra dữ liệu bằng JavaScript thuần, thông báo lỗi theo từng ô.
- **Hiệu ứng cuộn** nhẹ nhàng: nội dung hiện dần, đánh dấu mục đang xem trên thanh nav, đếm số ở phần thống kê.
- **Tôn trọng `prefers-reduced-motion`** — người dùng tắt hiệu ứng thì trang tắt animation theo.
- **Không phụ thuộc mạng ngoài:** toàn bộ icon là SVG inline, font dùng font hệ thống.

---

## Chạy thử ở máy

Cần một web server tĩnh bất kỳ (mở thẳng `index.html` bằng `file://` cũng chạy được, nhưng nên dùng server để giống môi trường thật):

```bash
python3 -m http.server 8000
# hoặc
npm start
```

Rồi mở <http://localhost:8000>.

---

## Triển khai bằng Docker

```bash
docker build -t toolbox-landing .
docker run -d --name toolbox -p 80:80 --restart unless-stopped toolbox-landing
```

Trang sẽ phục vụ ở cổng **80**. Image dựa trên `nginx:1.27-alpine`, dung lượng khoảng **48MB**.

Cấu hình nginx trong [`nginx.conf`](nginx.conf) đã bật sẵn:

| Mục | Thiết lập |
|---|---|
| Nén | gzip cho HTML, CSS, JS, SVG, JSON |
| Cache | HTML `no-cache`; CSS/JS/ảnh/font cache 7 ngày |
| Bảo mật | `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, CSP siết chặt `'self'` |
| Khác | Ẩn phiên bản nginx, chặn truy cập file ẩn (`.git`, `.env`, …) |
| Giám sát | `HEALTHCHECK` kiểm tra trang mỗi 30 giây |

> **Lưu ý khi sửa `nginx.conf`:** đừng thêm `add_header` vào trong block `location` — nginx sẽ bỏ toàn bộ header kế thừa từ block `server`, làm mất luôn CSP và các header bảo mật. Dùng directive `expires` để đặt cache thay cho `add_header`.

Nếu server đã có reverse proxy lo TLS, nên map ra cổng nội bộ (`-p 8080:80`) và thêm header `Strict-Transport-Security` ở lớp proxy.

---

## Mini game rắn săn mồi

Toàn bộ logic nằm trong [`js/snake.js`](js/snake.js), đóng gói trong IIFE và chỉ lộ ra `window.SnakeGame`.

### Điều khiển

| Thao tác | Phím / cử chỉ |
|---|---|
| Di chuyển | `↑` `↓` `←` `→` hoặc `W` `A` `S` `D`, vuốt trên màn hình cảm ứng, hoặc d-pad |
| Tạm dừng / tiếp tục | `Space` (hoặc `Esc` để dừng) |
| Chơi lại | `R` |

### Luật chơi

- Ăn mồi để dài thêm và được 1 điểm.
- Cứ **5 điểm** lên 1 cấp, mỗi cấp rắn đi nhanh hơn (từ 160ms xuống tối thiểu 70ms mỗi bước).
- Đâm vào tường hoặc vào chính thân mình là thua.
- Kỷ lục lưu trong `localStorage` của trình duyệt (khoá `toolbox.snake.best`), **không gửi đi đâu cả**.

### Chi tiết kỹ thuật

- Vẽ bằng Canvas 2D trên lưới 22×22 ô, canvas tự co giãn theo bề rộng khung chứa và xử lý `devicePixelRatio` để không bị mờ trên màn hình retina.
- Vòng lặp dùng `requestAnimationFrame` kèm bộ tích luỹ thời gian nên tốc độ game **không phụ thuộc tần số quét màn hình**; delta được giới hạn 120ms để không nhảy nhiều bước khi quay lại tab.
- Vị trí rắn được **nội suy** giữa hai bước nên chuyển động mượt thay vì giật theo từng ô.
- Hàng đợi input tối đa 2 lệnh và chặn quay đầu 180°, tránh tình huống tự cắn do bấm nhanh.
- Game **không tự chạy khi tải trang**; tự tạm dừng khi cuộn ra khỏi màn hình (`IntersectionObserver`) hoặc khi tab bị ẩn.
- Phím mũi tên chỉ bị chiếm khi đang chơi hoặc đang focus vào khung game — không cản việc cuộn trang bình thường.

---

## Cấu trúc thư mục

```
/
├── index.html          # Toàn bộ landing page (single page)
├── css/
│   ├── main.css        # Reset, biến CSS, layout, các section
│   └── game.css        # Style riêng cho khu vực mini game
├── js/
│   ├── main.js         # Nav, scroll, hiệu ứng, form liên hệ
│   └── snake.js        # Toàn bộ logic mini game rắn săn mồi
├── assets/
│   ├── favicon.svg
│   └── hero-panel.png  # Ảnh minh hoạ ở hero (render từ tools/)
├── tools/
│   └── hero-panel.html # Nguồn dựng hero-panel.png, không nằm trong bản deploy
├── Dockerfile          # Đóng gói bằng nginx, phục vụ ở cổng 80
├── nginx.conf          # Cấu hình nginx cho trang tĩnh
└── CLAUDE.md           # Yêu cầu và quy ước của dự án
```

---

## Tuỳ biến

### Đổi màu thương hiệu

Toàn bộ bảng màu khai báo bằng biến CSS ở đầu [`css/main.css`](css/main.css):

```css
:root {
  --c-bg:       #0a0c14;   /* nền chính */
  --c-surface:  #141829;   /* nền thẻ, khung */
  --c-text:     #e8ebf7;   /* chữ */
  --c-accent:   #5cf2c0;   /* xanh neon — màu nhấn chính */
  --c-accent-2: #7b6cff;   /* tím */
  --c-accent-3: #ff5c8a;   /* hồng */
}
```

Đổi mấy dòng này là đổi màu cả trang lẫn mini game.

### Đổi tên studio

Tên hiển thị nằm trong [`index.html`](index.html) ở hai chỗ (header và footer):

```html
<span class="logo__text">Tool<span class="logo__text-accent">Box</span></span>
```

### Đổi độ khó mini game

Sửa các hằng số ở đầu [`js/snake.js`](js/snake.js):

```js
const COLS = 22;               // số ô ngang
const ROWS = 22;               // số ô dọc
const BASE_STEP_MS = 160;      // tốc độ ở cấp 1 (ms mỗi bước)
const MIN_STEP_MS = 70;        // tốc độ nhanh nhất
const SPEED_UP_PER_LEVEL = 9;  // mỗi cấp nhanh thêm bao nhiêu ms
const POINTS_PER_LEVEL = 5;    // bao nhiêu điểm thì lên cấp
```

### Tạo lại ảnh panel ở hero

Ảnh `assets/hero-panel.png` không vẽ bằng phần mềm đồ hoạ mà **render từ HTML/CSS** — nguồn nằm ở [`tools/hero-panel.html`](tools/hero-panel.html). Sửa file đó rồi chạy lại hai lệnh sau (cần Google Chrome và ImageMagick):

```bash
google-chrome --headless=new --hide-scrollbars \
  --window-size=600,537 --force-device-scale-factor=2 \
  --default-background-color=00000000 --virtual-time-budget=2000 \
  --screenshot=/tmp/raw.png "file://$PWD/tools/hero-panel.html"

convert /tmp/raw.png -crop 1200x900+0+0 +repage \
  -strip -define png:compression-level=9 assets/hero-panel.png
```

Vài điểm cần biết:

- **Vì sao `--window-size=600,537` mà ảnh lại là 600×450?** Headless Chrome để lại khoảng 87px chiều cao cho khung cửa sổ, nên viewport thật chỉ cao `537 − 87 = 450`. Bước `-crop` cắt bỏ dải thừa ở đáy.
- `--force-device-scale-factor=2` cho ảnh 2x (1200×900) để nét trên màn hình retina.
- `--default-background-color=00000000` giữ nền trong suốt.
- Quầng sáng phía sau panel **cố ý không nướng vào PNG** mà đặt ở CSS (`.hero__visual::before`): gradient mờ làm PNG phình từ 207KB lên 355KB, đặt ở CSS vừa nhẹ hơn vừa co giãn theo layout.

### Kết nối form liên hệ với backend

Form hiện chỉ hiển thị thông báo mô phỏng, chưa gửi dữ liệu đi đâu. Chỗ cần sửa nằm trong hàm `initForm()` của [`js/main.js`](js/main.js), ngay sau khi kiểm tra dữ liệu hợp lệ — thay đoạn thông báo bằng lời gọi `fetch()` tới API của bạn.

Nếu gọi tới domain khác, nhớ nới `connect-src` trong CSP ở [`nginx.conf`](nginx.conf), vì mặc định CSP chỉ cho phép `'self'`.

---

## Trình duyệt hỗ trợ

Chrome, Firefox, Safari và Edge phiên bản mới. Trang dùng các API tiêu chuẩn hiện đại: `IntersectionObserver`, `ResizeObserver`, CSS Grid, `aspect-ratio` và biến CSS.

---

## Giấy phép

Dự án nội bộ, chưa cấp phép công khai.
