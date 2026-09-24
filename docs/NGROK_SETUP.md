# Hướng dẫn Setup Ngrok cho Mobile Testing

## Tổng quan

Ngrok tạo tunnel công khai để test ứng dụng localhost trên thiết bị di động thật. QR code trong GameLobbyPage sẽ tự động sử dụng ngrok URL khi bạn test.

## Bước 1: Cài đặt Ngrok

### Cách 1: Tải trực tiếp
1. Truy cập: https://ngrok.com/download
2. Tải file `.zip` cho Windows
3. Giải nén vào thư mục (ví dụ: `C:\ngrok`)
4. Thêm đường dẫn vào System PATH hoặc copy `ngrok.exe` vào `C:\Windows\System32`

### Cách 2: Chocolatey (khuyến nghị)
```powershell
choco install ngrok
```

## Bước 2: Đăng ký tài khoản Ngrok (Free)

1. Truy cập: https://dashboard.ngrok.com/signup
2. Đăng ký tài khoản miễn phí
3. Sau khi đăng nhập, copy **Authtoken** từ dashboard
4. Chạy lệnh để authenticate:

```powershell
ngrok config add-authtoken YOUR_AUTH_TOKEN_HERE
```

## Bước 3: Khởi động Backend và Frontend

**Terminal 1 - Backend:**
```powershell
cd edu_minigame
mvn spring-boot:run
```

**Terminal 2 - Frontend:**
```powershell
cd edu_frontend
npm run dev -- --host 0.0.0.0
```

> **Lưu ý:** Flag `--host 0.0.0.0` cho phép Vite lắng nghe từ mọi interface, cần thiết cho ngrok.

## Bước 4: Chạy Script Ngrok

Chạy script PowerShell đã tạo sẵn:

```powershell
.\start-ngrok.ps1
```

Script sẽ:
- ✅ Kiểm tra ngrok đã cài đặt
- ✅ Kiểm tra backend và frontend đang chạy
- ✅ Mở 2 terminal mới với ngrok tunnels
- ✅ Hiển thị hướng dẫn cấu hình

## Bước 5: Copy Ngrok URLs

Trong 2 terminal ngrok vừa mở, tìm dòng:

```
Forwarding  https://abc123.ngrok-free.app -> http://localhost:8080
```

Copy **2 URLs**:
- **Backend URL**: Ví dụ `https://abc123.ngrok-free.app`
- **Frontend URL**: Ví dụ `https://def456.ngrok-free.app`

## Bước 6: Cấu hình Environment Variables

Mở file `edu_frontend/.env.local` và cập nhật:

```env
VITE_API_BASE_URL=https://abc123.ngrok-free.app/api
VITE_WS_BASE_URL=wss://abc123.ngrok-free.app
```

> **Thay `abc123`** bằng subdomain ngrok thực tế của bạn!

## Bước 7: Restart Frontend Dev Server

Quay lại terminal frontend (Terminal 2):

1. Nhấn `Ctrl+C` để dừng Vite
2. Chạy lại:
   ```powershell
   npm run dev -- --host 0.0.0.0
   ```

## Bước 8: Test trên Mobile

### Trên Mobile/Tablet:

1. **Mở browser** (Chrome/Safari) trên mobile
2. **Truy cập frontend ngrok URL**: `https://def456.ngrok-free.app`
3. **Nhấn "Visit Site"** (ngrok free plan hiển thị warning page, nhấn nút để bypass)

### Host tạo phòng chơi:

1. **Login** với tài khoản giáo viên trên desktop
2. **Tạo game room** từ artifact
3. **GameLobbyPage sẽ hiển thị:**
   - Mã PIN lớn (6 ký tự)
   - **QR code 280x280px** (desktop) / 240x240px (mobile) bên cạnh PIN
4. **Chiếu màn hình** lên projector/TV trong lớp học

### Học sinh join:

**Cách 1: Quét QR code (Khuyến nghị)**
- Mở ứng dụng Camera trên điện thoại
- Quét QR code từ màn hình projector
- Link tự động mở browser và chuyển đến trang join

**Cách 2: Nhập PIN thủ công**
- Vào `https://def456.ngrok-free.app`
- Nhập 6 ký tự PIN
- Nhấn "Tham gia"

## Testing Checklist

### ✅ QR Code Features
- [ ] QR code hiển thị đúng kích thước bên cạnh PIN
- [ ] Quét QR code bằng camera điện thoại → mở đúng URL
- [ ] QR code chứa ngrok URL (không phải localhost)

### ✅ Responsive Design

**CrosswordGame:**
- [ ] Grid cells scale xuống 24px trên mobile (<768px)
- [ ] Grid scroll ngang nếu quá lớn
- [ ] Font chữ trong cell dễ đọc
- [ ] Input clues không bị overflow

**SpeedQuizGame:**
- [ ] Countdown ring: 96px (mobile) / 128px (desktop)
- [ ] Question title responsive
- [ ] Answer buttons tối thiểu 44px height (touch target)
- [ ] Grid 1 column mobile / 2 columns desktop

**MatchingGame:**
- [ ] Columns stacked (1 column) trên mobile
- [ ] Side-by-side (2 columns) trên desktop
- [ ] Term/definition buttons tối thiểu 44px height

**GameLobbyPage:**
- [ ] Room code font giảm xuống mobile (36px)
- [ ] Info cards: 1 column mobile / 3 columns desktop
- [ ] QR code + PIN layout responsive (dọc mobile, ngang desktop)

**JoinGamePage:**
- [ ] PIN input font: 30px (mobile) / 48px (desktop)
- [ ] Không bị overflow trên màn hình nhỏ

### ✅ Gameplay Flow
- [ ] Host tạo room → QR code xuất hiện
- [ ] Học sinh quét QR → join thành công
- [ ] Real-time: danh sách participants cập nhật
- [ ] Host bấm "Bắt đầu game" → học sinh vào GamePlayPage
- [ ] Game chạy mượt, không lag
- [ ] Submit score → leaderboard cập nhật real-time
- [ ] Host kết thúc game → leaderboard hiển thị

## Lưu ý quan trọng

### ⚠️ Ngrok Free Plan Limitations:
- **Random subdomain**: URL thay đổi mỗi lần restart ngrok
- **Cần cập nhật `.env.local`** mỗi lần chạy lại
- **40 connections/minute limit**
- **Warning page**: Người dùng phải nhấn "Visit Site" lần đầu

### 💡 Tips:
- **Paid plan** ($8/tháng): Fixed subdomain, không có warning page
- **Alternative**: Dùng Cloudflare Tunnel (miễn phí) hoặc deploy lên VPS
- **LAN testing**: Không cần ngrok nếu tất cả thiết bị cùng WiFi (dùng IP local)

## Troubleshooting

### Vấn đề: QR code không quét được
- **Nguyên nhân**: QR code chứa localhost URL thay vì ngrok URL
- **Giải pháp**: Kiểm tra `.env.local` đã cập nhật đúng và restart Vite

### Vấn đề: Ngrok tunnel bị đứng
- **Nguyên nhân**: Free plan có giới hạn thời gian (8 giờ) và connections
- **Giải pháp**: Restart ngrok tunnel

### Vấn đề: Mobile không kết nối được WebSocket
- **Nguyên nhân**: VITE_WS_BASE_URL chưa cấu hình hoặc dùng `ws://` thay vì `wss://`
- **Giải pháp**: 
  ```env
  VITE_WS_BASE_URL=wss://abc123.ngrok-free.app
  ```

### Vấn đề: Backend API trả về CORS error
- **Nguyên nhân**: Spring Boot chưa cho phép ngrok origin
- **Giải pháp**: Thêm vào `application.yml`:
  ```yaml
  cors:
    allowed-origins:
      - https://*.ngrok-free.app
  ```

## Tài liệu tham khảo

- [Ngrok Documentation](https://ngrok.com/docs)
- [Ngrok Dashboard](https://dashboard.ngrok.com/)
- [Vite Environment Variables](https://vitejs.dev/guide/env-and-mode.html)
