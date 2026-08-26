# CLAUDE.md

Tài liệu hướng dẫn cho Claude Code khi làm việc trong repo này.

## Tổng quan dự án

Landing page giới thiệu một studio/agency chuyên **thiết kế và phát triển website, ứng dụng mobile và các sản phẩm liên quan tới trò chơi (game)**.

Trang có một khu vực **mini game rắn săn mồi (Snake)** chơi trực tiếp trên trang — vừa là điểm nhấn tương tác, vừa là "demo sống" cho năng lực làm game của studio.

## Ràng buộc kỹ thuật (BẮT BUỘC)

- **Thuần HTML + CSS + JavaScript.** Không dùng bất kỳ thư viện hay framework nào: không React/Vue/jQuery, không Tailwind/Bootstrap, không GSAP, không thư viện game engine.
- **Không dùng CDN, không font/icon/script từ bên ngoài.** Mọi thứ phải tự viết và nằm trong repo. Icon dùng SVG inline hoặc ký tự Unicode.
- **Không build step, không bundler, không transpile.** Mở `index.html` bằng trình duyệt là chạy được ngay.
- **Không cài npm package.** `package.json` chỉ tồn tại như placeholder — đừng thêm dependency vào đó. Nếu cần server tĩnh để dev, dùng lệnh có sẵn của hệ thống (ví dụ `python3 -m http.server`).
- JavaScript viết bằng ES6+ chạy thẳng trên trình duyệt hiện đại; dùng `<script type="module">` nếu cần tách file, import qua đường dẫn tương đối.
- Không dùng inline `onclick` trong HTML — gắn sự kiện bằng `addEventListener` trong JS.

## Cấu trúc thư mục

```
/
├── index.html          # Toàn bộ landing page (single page)
├── css/
│   ├── main.css        # Reset, biến CSS, layout, các section
│   └── game.css        # Style riêng cho khu vực mini game
├── js/
│   ├── main.js         # Nav, scroll, hiệu ứng, form
│   └── snake.js        # Toàn bộ logic mini game rắn săn mồi
├── assets/             # Ảnh, SVG, favicon (tự chứa, không link ngoài)
├── tools/              # Nguồn HTML để render ảnh, không nằm trong bản deploy
├── Dockerfile          # Đóng gói bằng nginx, phục vụ ở cổng 80
└── nginx.conf          # Cấu hình nginx cho trang tĩnh
```

## Các section của landing page

1. **Header / Nav** — logo, menu neo tới các section, nút CTA, menu hamburger cho mobile.
2. **Hero** — tiêu đề, mô tả ngắn về studio, 2 nút CTA (liên hệ / chơi thử game).
3. **Dịch vụ** — website, mobile app (iOS/Android), phát triển game, thiết kế UI/UX.
4. **Dự án / Portfolio** — lưới các sản phẩm đã làm.
5. **Mini game (Snake)** — khu vực chơi game, xem chi tiết bên dưới.
6. **Quy trình làm việc** — các bước từ tiếp nhận yêu cầu tới bàn giao.
7. **Liên hệ** — form liên hệ (validate bằng JS thuần) + thông tin liên lạc.
8. **Footer** — bản quyền, liên kết mạng xã hội.

## Yêu cầu mini game rắn săn mồi

- Vẽ bằng `<canvas>` + Canvas 2D API, vòng lặp game dùng `requestAnimationFrame` với bộ đếm thời gian để cố định tốc độ (không dùng `setInterval` cho render).
- Toàn bộ logic nằm trong `js/snake.js`, đóng gói trong module/IIFE, không làm ô nhiễm biến toàn cục.
- Điều khiển: phím mũi tên + WASD; hỗ trợ vuốt (touch) trên mobile; có nút bấm trên màn hình cho thiết bị cảm ứng.
- Trạng thái: chờ bắt đầu (idle) → đang chơi → tạm dừng (phím Space/Esc) → thua (game over) → chơi lại.
- Tính năng: điểm hiện tại, điểm cao nhất lưu trong `localStorage`, tốc độ tăng dần theo điểm, chết khi đâm tường hoặc đâm vào thân.
- Canvas responsive theo chiều rộng khu vực chứa, có xử lý `devicePixelRatio` để không bị mờ trên màn hình retina.
- Không tự động chạy khi tải trang: chỉ khởi động khi người dùng bấm nút hoặc khu vực game lọt vào viewport (dùng `IntersectionObserver`), và tạm dừng khi cuộn ra khỏi màn hình hoặc tab bị ẩn.
- Phím mũi tên chỉ chặn hành vi cuộn trang khi game đang chạy và đang được focus.

## Quy ước code

- HTML: dùng thẻ ngữ nghĩa (`<header>`, `<nav>`, `<section>`, `<footer>`), mỗi section có `id` để nav neo tới.
- CSS: khai báo biến màu/spacing/font trong `:root`; đặt tên class theo BEM (`.block__element--modifier`); layout dùng Flexbox/Grid; mobile-first, breakpoint chính ở 768px và 1024px.
- JS: `const`/`let` (không `var`), hàm nhỏ và rõ mục đích, tên biến bằng tiếng Anh, comment giải thích bằng tiếng Việt cho phần logic phức tạp.
- Nội dung hiển thị trên trang viết bằng **tiếng Việt**.

## Yêu cầu chất lượng

- **Responsive** đầy đủ từ 320px tới desktop.
- **Accessibility**: đủ thẻ `alt`, `aria-label` cho nút icon, focus nhìn thấy được, tương phản màu đạt chuẩn, tôn trọng `prefers-reduced-motion`.
- **Hiệu năng**: ảnh tối ưu, animation ưu tiên `transform`/`opacity`, không chặn render.
- Chạy đúng trên Chrome, Firefox, Safari, Edge phiên bản mới.

## Triển khai

Dùng Docker với nginx (không có bước build, chỉ copy file tĩnh):

```bash
docker build -t toolbox-landing .
docker run -d --name toolbox -p 80:80 --restart unless-stopped toolbox-landing
```

- [Dockerfile](Dockerfile) — nền `nginx:1.27-alpine`, lắng nghe cổng 80, có HEALTHCHECK.
- [nginx.conf](nginx.conf) — gzip, cache (HTML `no-cache`, tài nguyên tĩnh 7 ngày), các header bảo mật và CSP siết chặt `'self'`.
- **Lưu ý khi sửa nginx.conf:** không thêm `add_header` vào trong block `location`, vì làm vậy nginx sẽ bỏ toàn bộ header kế thừa từ block `server` (mất luôn CSP). Dùng directive `expires` để đặt cache thay cho `add_header`.
- CSP chỉ cho phép tài nguyên `'self'` — nếu sau này thêm inline `<script>`/`style=` hoặc tài nguyên từ CDN thì trang sẽ bị chặn; hãy giữ nguyên nguyên tắc không dùng thư viện ngoài.

## Kiểm thử

Không có test framework. Kiểm tra thủ công:

```bash
python3 -m http.server 8000     # rồi mở http://localhost:8000
```

Trước khi coi là xong, tự kiểm tra: trang chạy không lỗi console, nav neo đúng, form validate đúng, mini game chơi được bằng cả bàn phím và cảm ứng, điểm cao được lưu lại, và bố cục không vỡ ở màn hình hẹp.
