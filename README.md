# Vitrina: chụp ảnh sản phẩm bằng AI cho shop thời trang

MVP viết bằng **Nuxt 4**:
- **Tạo ảnh:** chủ shop tải ảnh quần áo lên, chọn người mẫu và bối cảnh, nhập % giảm giá nếu muốn, rồi nhận **3 ảnh có người mẫu mặc sản phẩm**.
- **Khung hình:** mỗi ảnh có 3 khung Feed 4:5, Vuông 1:1, Story 9:16.
- **Nhãn giảm giá:** nhãn "-20% OFF" do code vẽ, không phải AI, nên không bao giờ sai số.
- **Ngôn ngữ:** giao diện tiếng Tây Ban Nha trung tính (dùng được cho Chile, Mexico, Colombia, Peru, Argentina…) và tiếng Anh. Giá hiển thị bằng USD.

| Thành phần | Công nghệ |
| --- | --- |
| Đăng nhập | Google OAuth (`nuxt-auth-utils`) **hoặc** email + mã 6 số gửi qua [Resend](https://resend.com). Cùng email = cùng tài khoản |
| Tạo ảnh AI | [FASHN API](https://docs.fashn.ai), model `product-to-model`, 3 ảnh mỗi lần tạo |
| Thanh toán | [Dodo Payments](https://dodopayments.com): bán gói credit trả 1 lần, webhook cộng credit |
| Cơ sở dữ liệu + lưu ảnh | **Supabase** (Postgres + Storage) |
| Xử lý ảnh | WebAssembly (`@cf-wasm/photon` + `@cf-wasm/resvg`), chạy được cả Node lẫn Cloudflare |
| Hosting | **Cloudflare Workers** (`npm run build:cf`) |

---

## 1. Chạy thử trên máy (không cần key nào)

```bash
npm install
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
npm run dev                 # mở http://localhost:3000
```

> ⚠️ Bắt buộc điền `NUXT_SESSION_PASSWORD` (chuỗi ngẫu nhiên ≥ 32 ký tự; lệnh tạo có trong `.env.example`). Để **trống** thì mọi kiểu đăng nhập đều lỗi `Empty password`.

Khi các key khác để trống, app chạy **chế độ demo**:
- **Đăng nhập:** bằng email ở `/login`. Chưa có Resend thì mã 6 số **hiện ngay trên màn hình** và trong terminal, không gửi email thật.
- **Ảnh:** ảnh giả, không gọi AI nên không tốn tiền.
- **Thanh toán:** giả lập.
- **Lưu dữ liệu:** vào thư mục `.data/`.
- **Nút DEMO màu vàng:** thêm credit, reset tài khoản, và cho biết đang dùng AI/thanh toán/database thật hay giả.

Để thử giống môi trường Cloudflare ngay trên máy: `npm run preview:cf` (chạy bằng `wrangler dev`, tức workerd).

---

## 2. ✅ Checklist để MVP chạy thật

Làm **theo đúng thứ tự** dưới đây. Mỗi bước có ghi kết quả cần đạt.

### Bước 0: Chuẩn bị tài khoản và chi phí

| Dịch vụ | Dùng để | Chi phí (ước tính, tự kiểm tra lại) |
| --- | --- | --- |
| **Cloudflare Workers Paid** | Chạy website | khoảng **US$5/tháng**. ⚠️ Gói Free chỉ cho 10 ms CPU mỗi request, không đủ để xử lý ảnh |
| Tên miền (domain) | Ví dụ `vitrina.app` | khoảng US$10–15/năm (mua ngay trên Cloudflare cho tiện) |
| Supabase | Database + lưu ảnh | Free lúc đầu (500 MB database, 1 GB Storage) |
| Google Cloud | Đăng nhập Google | Miễn phí |
| Resend | Gửi mã đăng nhập qua email | Free 3.000 email/tháng (100/ngày) |
| FASHN | AI tạo ảnh | Mua credit trước; mỗi lượt (3 ảnh) tốn 3 credit ở chế độ `fast` |
| Dodo Payments | Thu tiền thẻ, nộp thuế hộ | Mất phí trên mỗi giao dịch (xem trang giá của Dodo) |

### Bước 1: Supabase (database và lưu ảnh)

1. Vào [supabase.com](https://supabase.com), tạo project. Chọn vùng **South America (São Paulo)** cho gần khách.
2. Vào **SQL Editor → New query**, dán **toàn bộ** file [`supabase/schema.sql`](supabase/schema.sql) rồi bấm **Run**.
   - ⚠️ **Mỗi lần file này được cập nhật, hãy chạy lại.** Bản mới nhất có thêm bảng `login_codes` (mã đăng nhập email) và lệnh cấp quyền cho server. Chạy lại an toàn, không mất dữ liệu.
3. Vào **Project Settings → API keys**, copy **Project URL** và **Secret key** (`sb_secret_…`).
4. **Kết quả cần đạt:** trong **Table Editor** có 4 bảng `accounts`, `jobs`, `payments`, `login_codes`; trong **Storage** có bucket `generated` ở chế độ private.

> 🔒 **Secret key có toàn quyền với database.** Chỉ để nó trong `.env` (file này không bị commit) và trong biến bí mật trên Cloudflare. **Không bao giờ** ghi vào `.env.example`, không gửi qua chat, không commit lên GitHub. Nếu lỡ để lộ: vào Supabase tạo key mới và xóa key cũ.

### Bước 2: Đăng nhập Google

1. Vào [Google Cloud Console](https://console.cloud.google.com/) và tạo project.
2. Vào **APIs & Services → OAuth consent screen** (Google Auth Platform):
   - User type: **External**.
   - Điền tên app, email hỗ trợ và logo.
   - Scopes chỉ chọn `openid`, `email`, `profile`. Đây là scope cơ bản nên Google không yêu cầu duyệt bảo mật.
3. Vào **Credentials → Create credentials → OAuth client ID → Web application**, thêm **Authorized redirect URIs**:
   - `http://localhost:3000/auth/google`
   - `https://<domain-của-bạn>/auth/google` (thêm khi đã có domain ở Bước 5)
4. Copy **Client ID** và **Client secret**.
5. Khi sẵn sàng mở cho mọi người, bấm **Publish app** (chuyển từ *Testing* sang *In production*). Lúc còn *Testing*, chỉ các email bạn thêm vào **Test users** mới đăng nhập được.
6. **Kết quả cần đạt:** chạy `npm run dev`, bấm "Continuar con Google", đăng nhập xong được đưa về `/studio`.

### Bước 2b: Đăng nhập bằng email (Resend)

1. Đăng ký [resend.com](https://resend.com) và vào **API Keys → Create API key**.
2. Vào **Domains → Add domain**, nhập domain của bạn rồi thêm các bản ghi DNS mà Resend đưa ra. Nếu domain dùng DNS của Cloudflare, Resend có nút tự thêm.
   - Chưa verify domain thì Resend **chỉ gửi được đến email chủ tài khoản Resend**, khách không nhận được mã.
3. Điền vào `.env` (và vào biến của Cloudflare ở Bước 5):
   ```
   NUXT_RESEND_API_KEY=re_...
   NUXT_EMAIL_FROM=Vitrina <hola@domain-cua-ban.com>
   ```
4. **Kết quả cần đạt:** ở `/login` nhập email, bấm "Enviar código", rồi nhận được email có mã 6 số (kiểm tra cả thư mục spam); nhập mã xong được đưa vào `/studio`.

**Quy tắc bảo mật đã có sẵn trong code:**
- Mã hết hạn sau 10 phút.
- Nhập sai 5 lần thì mã bị khóa.
- Mỗi email chỉ gửi lại sau 60 giây, tối đa 5 lần/giờ.
- Chỉ lưu bản băm (hash) của mã, không lưu mã gốc.

### Bước 3: Google Gemini qua Vertex AI (AI tạo ảnh, ưu tiên dùng)

Dùng được credit Google Cloud (kể cả Free Trial). Lưu ý: credit Free Trial **không** trả cho API key của AI Studio, nên dùng Vertex AI.

1. Google Cloud Console → chọn project → **APIs & Services → Library** → bật **Vertex AI API**.
2. **IAM & Admin → Service Accounts → Create service account** (tên ví dụ `vitrina-ai`), cấp role **Vertex AI User**.
3. Mở service account → **Keys → Add key → Create new key → JSON** → tải file về. File này là mật khẩu: không commit, không gửi qua chat.
4. Đặt vào `.env` (nội dung JSON trên **một dòng**, bọc trong dấu nháy đơn):
   `NUXT_GOOGLE_CLOUD_CREDENTIALS='{"type":"service_account",...}'`
5. Trên Cloudflare: `npx wrangler secret put NUXT_GOOGLE_CLOUD_CREDENTIALS --name hoquang190799-bit-vitrina` rồi dán nội dung JSON.
6. Tạo 10 người mẫu catalog: `npm run presets:models`, xem lại ảnh trong `public/presets/models/`, rồi deploy.
7. Đổi model bằng `NUXT_GEMINI_IMAGE_MODEL`, danh sách `model@vùng` thử lần lượt (mặc định Nano Banana 2 ở `global`, nếu Google báo bận thì dùng `gemini-2.5-flash-image@us-central1` giá US$0.039/ảnh). Nano Banana 2 `gemini-3.1-flash-image`, khoảng US$0.067/ảnh ≈ US$0.20/lượt 3 ảnh; `gemini-3-pro-image` = Nano Banana Pro, gấp đôi giá).

Khi đã đặt Gemini thì app dùng Gemini; FASHN (Bước 3b) chỉ dùng khi không có Gemini.

### Bước 3b: FASHN (AI tạo ảnh, phương án thay thế)

1. Đăng ký tại [app.fashn.ai](https://app.fashn.ai), **nạp credit API** trước, rồi tạo API key ở trang `/api`.
2. ⚠️ **Tính lãi lỗ trước khi bán:**
   - Mỗi lượt tạo = 3 ảnh = **3 credit FASHN** (chế độ `fast`). Chế độ `balanced` tốn 6 credit, `quality` tốn 9 credit.
   - Gói Inicial **US$9 = 8 lượt**: mỗi lượt tốn 3 credit FASHN (AI tự tạo người mẫu) hoặc 6 credit (dùng ảnh người mẫu: try-on + tách nền). Lấy giá 1 credit FASHN thực tế nhân lên, trừ thêm phí Dodo, xem còn lãi không.
   - Nếu lỗ: sửa số credit hoặc giá trong `shared/catalog.ts` (`PACKS`) **và** sửa giá sản phẩm trên Dodo cho khớp.
3. **Thử chất lượng trước:** chạy `npm run dev` có key FASHN, tạo ảnh từ khoảng 10 ảnh quần áo thật của shop nhỏ (trải trên giường, treo móc, ánh sáng xấu). Đếm xem bao nhiêu ảnh "đăng được ngay". Đây là rủi ro lớn nhất của sản phẩm.
4. **Kết quả cần đạt:** bấm "Crear 3 fotos" và sau khoảng 20–60 giây có 3 ảnh người mẫu thật, không còn chữ "DEMO".

### Bước 4: Dodo Payments (thu tiền)

1. Đăng ký [Dodo Payments](https://dodopayments.com) và gửi giấy tờ để được duyệt tài khoản bán hàng.
   - **Làm sớm:** việc duyệt mất vài ngày, và cần xác nhận Dodo nhận người bán cá nhân ở Việt Nam.
   - Dodo sẽ kiểm tra website có trang Điều khoản, Bảo mật, Hoàn tiền: app đã có sẵn ở `/legal/terms`, `/legal/privacy`, `/legal/refunds`.
2. Ở **Test mode**, tạo **3 sản phẩm**:
   - "Inicial": **One-time**, **US$9** (8 credit).
   - "Tienda": **Subscription**, hàng tháng, **US$19** (20 credit/tháng).
   - "Tienda Pro": **Subscription**, hàng tháng, **US$59** (70 credit/tháng).
   - Giá phải khớp với `PACKS` trong `shared/catalog.ts`. Copy 3 **Product ID**.
   - Bật **Customer Portal** (Settings) để khách tự đổi/hủy gói qua nút "Gestionar plan".
3. Vào **Developer → API Keys**, tạo API key.
4. Vào **Developer → Webhooks**, thêm endpoint (làm sau Bước 5, khi đã có domain):
   - URL: `https://<domain-của-bạn>/api/webhooks/dodo`
   - Sự kiện: `payment.succeeded`, `refund.succeeded` và **tất cả** `subscription.*` (active, renewed, cancelled, expired, on_hold, failed, updated, plan_changed…)
   - Copy **Webhook secret**.
5. Lúc đầu để `NUXT_DODO_ENVIRONMENT=test_mode`. Khi đã test xong và được duyệt live:
   - tạo lại 3 sản phẩm và webhook ở **Live mode** (ID và key sẽ khác);
   - đổi sang `live_mode`.
6. **Kết quả cần đạt (ở test mode):** mua gói bằng thẻ test của Dodo, quay về `/checkout/success`, credit tăng đúng; trong Supabase bảng `payments` có 1 dòng.

### Bước 5: Deploy lên Cloudflare Workers

**Cách A (khuyên dùng): deploy tự động từ GitHub**
1. Đẩy code lên một repo GitHub **private**. Kiểm tra `.env` **không** có trong repo (đã nằm trong `.gitignore`).
2. Vào Cloudflare Dashboard → **Workers & Pages → Create → Import a repository**, chọn repo.
3. Cấu hình build:
   - **Build command:** `npm run build:cf`
   - **Deploy command:** `npx wrangler deploy`
4. Nâng cấp gói **Workers Paid** (Bước 0).

**Cách B: deploy từ máy bạn**
```bash
npx wrangler login
npm run deploy:cf
```

**Thêm biến môi trường:** vào Worker `vitrina-studio` → **Settings → Variables and Secrets**. Các key bí mật chọn kiểu **Secret**:

| Tên biến | Giá trị |
| --- | --- |
| `NUXT_SESSION_PASSWORD` | Chuỗi ngẫu nhiên **≥ 32 ký tự** (Secret) |
| `NUXT_OAUTH_GOOGLE_CLIENT_ID` | Client ID Google |
| `NUXT_OAUTH_GOOGLE_CLIENT_SECRET` | Client secret Google (Secret) |
| `NUXT_RESEND_API_KEY` | API key Resend (Secret) |
| `NUXT_EMAIL_FROM` | `Vitrina <hola@domain-của-bạn>` |
| `NUXT_SUPABASE_URL` | `https://xxxx.supabase.co` |
| `NUXT_SUPABASE_SECRET_KEY` | `sb_secret_…` (Secret) |
| `NUXT_FASHN_API_KEY` | API key FASHN (Secret) |
| `NUXT_FASHN_GENERATION_MODE` | `fast` |
| `NUXT_DODO_API_KEY` | API key Dodo (Secret) |
| `NUXT_DODO_WEBHOOK_KEY` | Webhook secret Dodo (Secret) |
| `NUXT_DODO_ENVIRONMENT` | `test_mode` (sau này đổi `live_mode`) |
| `NUXT_DODO_PRODUCT_STARTER` | Product ID gói 1 lần US$9 |
| `NUXT_DODO_PRODUCT_SHOP` | Product ID gói tháng US$19 |
| `NUXT_DODO_PRODUCT_PRO` | Product ID gói tháng US$59 |
| `NUXT_PUBLIC_SITE_URL` | `https://<domain-của-bạn>` |

- ❌ **Không** thêm `NUXT_DEMO_TOOLS` trên site thật, nếu không ai cũng tự cộng credit được.
- Đây là biến **runtime**. Đừng đặt key bí mật ở mục *Build variables*.

**Gắn domain:** vào Worker → **Settings → Domains & Routes → Add → Custom domain**. Domain cần đang dùng DNS của Cloudflare.

**Sau khi có domain, quay lại cập nhật:**
- Google OAuth: thêm redirect URI `https://<domain>/auth/google` (Bước 2).
- Dodo: tạo webhook `https://<domain>/api/webhooks/dodo` (Bước 4).
- Biến `NUXT_PUBLIC_SITE_URL`.

### Bước 6: Kiểm tra sau khi deploy (vẫn ở test mode)

1. Mở `https://<domain>/api/status`. Phải thấy:
   ```json
   {"googleEnabled":true,"emailLogin":true,"demoTools":false,"aiEnabled":true,"paymentsEnabled":true,"storage":"supabase"}
   ```
   - `storage: "missing"` nghĩa là thiếu biến Supabase.
   - Có giá trị nào `false` nghĩa là thiếu biến tương ứng.
2. Đăng nhập Google bằng một Gmail mới, rồi tạo ảnh miễn phí: phải ra 3 ảnh **có watermark "MUESTRA"**.
3. Bấm tạo lần 2: phải hiện bảng mua credit.
4. Mua gói Inicial bằng thẻ test: credit lên **8**, tạo ảnh không còn watermark.
5. Thử trên **điện thoại**, mở link **từ trong Instagram/Facebook**: trang đăng nhập phải đưa ô **email** lên trên kèm hướng dẫn. Google chặn đăng nhập trong trình duyệt có sẵn của Instagram/Facebook, nhưng đăng nhập bằng email vẫn chạy được.
6. Đăng nhập bằng email (mã gửi qua Resend) với **cùng** Gmail đã dùng ở bước 2: phải thấy đúng số credit cũ, vì cùng một tài khoản.
7. Trong Supabase, xem bảng `accounts`, `jobs`, `payments` và bucket `generated` có dữ liệu.

### Bước 7: Trước khi chạy quảng cáo, mở bán thật

- [ ] Sửa `shared/catalog.ts` → `SITE`: email hỗ trợ thật, tên pháp lý, và **ảnh trước/sau thật** cho trang chủ (`landingBefore`, `landingAfter`).
- [ ] Đọc lại và chỉnh các trang pháp lý ở `app/i18n/legal.ts`, nhờ người bản xứ đọc lại câu chữ tiếng Tây Ban Nha.
- [ ] Dodo đã được duyệt live: đổi sang `live_mode` với Product ID, API key và webhook của live mode.
- [ ] Google OAuth đã **Publish app**.
- [ ] Đã tính xong lãi lỗ theo giá FASHN (Bước 3).
- [ ] Đã gắn **Meta Pixel** (chưa có trong code; cần thêm để đo chuyển đổi khi chạy quảng cáo).
- [ ] Mua thử 1 gói thật bằng thẻ của bạn, rồi hoàn tiền trên Dodo: credit phải bị trừ lại.

---

## 3. Quy tắc kinh doanh trong code

- **Lượt miễn phí:** mỗi tài khoản mới được **1 lượt tạo miễn phí** (3 ảnh, có watermark do server đóng dấu nên không gỡ được).
- **Credit:** 1 credit = 1 lượt tạo = 3 ảnh. Các gói khai báo ở `shared/catalog.ts` (`PACKS`).
- **Khi AI lỗi:** credit được giữ trước khi gọi AI và **tự hoàn lại** nếu AI lỗi.
- **Cộng credit:** chỉ webhook của Dodo được cộng, **mỗi thanh toán đúng 1 lần**; hoàn tiền thì trừ lại.
- **Chống trừ trùng:** trừ và cộng credit chạy trong hàm SQL có khóa dòng, nên nhiều server cùng lúc cũng không bị trừ trùng.

## 4. Muốn sửa gì thì sửa ở đâu

| Muốn sửa | File |
| --- | --- |
| Tên thương hiệu, giá, gói credit, người mẫu, bối cảnh | `shared/catalog.ts` |
| Toàn bộ chữ trên giao diện (es / en) | `app/i18n/es.ts`, `app/i18n/en.ts` |
| Trang pháp lý | `app/i18n/legal.ts` |
| Câu lệnh gửi cho AI (prompt) | `server/utils/fashn.ts` → `buildPrompt()` |
| Thiết kế nhãn giảm giá, watermark | `server/utils/imaging.ts` |
| Màu sắc, font giao diện | `app/assets/css/main.css` |
| Bảng database, hàm credit | `supabase/schema.sql` |

## 5. Xử lý sự cố thường gặp

| Hiện tượng | Nguyên nhân và cách sửa |
| --- | --- |
| `/api/status` báo `storage: "missing"` | Chưa đặt `NUXT_SUPABASE_URL` / `NUXT_SUPABASE_SECRET_KEY` trên Cloudflare |
| Log báo `permission denied for table accounts` | Chạy lại `supabase/schema.sql` (bản mới có lệnh cấp quyền) |
| Google báo `Error 403: disallowed_useragent` | Khách mở trong trình duyệt của Instagram/Facebook; app tự hướng dẫn dùng email hoặc mở Chrome/Safari |
| Đăng nhập lỗi `Empty password` | `NUXT_SESSION_PASSWORD` đang để trống; điền chuỗi ngẫu nhiên ≥ 32 ký tự |
| Không nhận được email mã | Kiểm tra spam; domain đã verify trong Resend chưa; `NUXT_EMAIL_FROM` có dùng đúng domain đó không |
| Log báo lỗi `login_codes` | Chưa chạy lại `supabase/schema.sql` bản mới |
| Google báo `redirect_uri_mismatch` | Thiếu `https://<domain>/auth/google` trong Authorized redirect URIs |
| Mua xong mà credit không tăng | Kiểm tra webhook Dodo đúng URL, đúng sự kiện, `NUXT_DODO_WEBHOOK_KEY` đúng, và Product ID khớp |
| Cloudflare báo lỗi 1102 (vượt giới hạn CPU) | Đang dùng gói Workers Free; nâng lên Workers Paid |
| Chữ "DEMO · sin IA" trên ảnh | Chưa đặt `NUXT_FASHN_API_KEY` |

> **File `.env` trên máy:** `npm run dev` nhận cả tên biến cũ (`SUPABASE_URL`, `FASHN_API_KEY`…) lẫn tên mới `NUXT_…`. Trên Cloudflare **chỉ** dùng tên `NUXT_…`. Các key không bao giờ bị nhúng vào file build.
