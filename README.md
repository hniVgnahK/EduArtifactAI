# EduArtifact AI

> **Hệ thống Tự động Sinh Hoạt động Tương tác & Web Mini-Game từ Slide Bài giảng bằng Trí tuệ Nhân tạo**

![Java](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.1-6DB33F?logo=springboot&logoColor=white)
![Python](https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.141-009688?logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)

**EduArtifact AI** giúp giảng viên/giáo viên chuyển đổi nhanh tài liệu bài giảng (**PDF**, **PPTX**) thành các **Mini-Game tương tác thời gian thực** (Speed Quiz, Drag & Drop Matching, Interactive Crossword). Giáo viên có thể duyệt/chỉnh sửa nội dung theo mô hình **Human-in-the-Loop**, mở phòng chơi với **mã QR / mã PIN** cho học sinh tham gia ngay trên trình duyệt mà không cần đăng ký tài khoản, và theo dõi báo cáo phân tích lỗ hổng kiến thức ngay trong lớp học.

---

## Mục lục

- [Tính năng chính](#tính-năng-chính)
- [Kiến trúc hệ thống](#kiến-trúc-hệ-thống)
- [Công nghệ sử dụng](#công-nghệ-sử-dụng)
- [Cấu trúc dự án](#cấu-trúc-dự-án)
- [Hướng dẫn cài đặt & chạy cục bộ](#hướng-dẫn-cài-đặt--chạy-cục-bộ)
- [Kiểm thử](#kiểm-thử)
- [Triển khai (Deployment)](#triển-khai-deployment)
- [Tài liệu tham khảo](#tài-liệu-tham-khảo)

---

## Tính năng chính

### 1. Trích xuất bài giảng & Sinh Minigame tự động bằng AI
- Hỗ trợ tải lên file **PDF** và **PPTX** (tối đa **50 MB**, **50 trang/slide**, bao gồm cả ghi chú slide PPTX).
- Sử dụng **Google Gemini API** kết hợp **Structured JSON Output** và kiểm tra schema bằng **Pydantic** để tạo dữ liệu cho 3 dạng trò chơi:
  - **Speed Quiz (Trắc nghiệm tốc độ):** Đếm ngược từng câu, tính điểm theo tốc độ phản xạ và chuỗi trả lời đúng liên tiếp (Streak).
  - **Drag & Drop Matching (Ghép cặp Thuật ngữ – Định nghĩa):** Hỗ trợ kéo thả, chọn thẻ và điều khiển bàn phím.
  - **Interactive Crossword (Ô chữ tương tác):** Thuật toán tự động xếp từ khóa giao nhau thành lưới **10×10**, **12×12** hoặc **15×15**, tự động lưu nháp khi người chơi đang làm bài.

### 2. Human-in-the-Loop Editor & Live Preview
- Giáo viên chỉnh sửa trực tiếp câu hỏi, đáp án, thời gian, tiêu đề trước khi phát hành.
- **AI Regenerate:** Sinh lại riêng từng câu hỏi (Speed Quiz), từng cặp từ (Matching) hoặc từng từ khóa/gợi ý (Crossword) dựa trên bài giảng gốc và bản nháp hiện tại.
- **Strict Crossword Rebuild:** Tự động dựng lại toàn bộ lưới ô chữ khi giáo viên thay đổi từ khóa.
- **Live Preview:** Chơi thử cả 3 loại game ngay trong trình biên tập mà không tạo phòng thật hay ghi điểm vào cơ sở dữ liệu.

### 3. Phòng chơi Real-time & Cơ chế Chống gian lận (Server-Authoritative)
- Tạo phòng chơi với **mã PIN** và **mã QR**, hỗ trợ tối đa **100 người chơi** cùng lúc qua **WebSocket**.
- Học sinh tham gia nhanh dưới dạng **Guest** (không cần tạo tài khoản), được cấp token phiên riêng (`X-Participant-Token`) lưu theo phòng để tự động khôi phục tiến độ khi tải lại trang.
- **Chấm điểm hoàn toàn tại máy chủ:** Payload gửi cho người chơi không chứa đáp án; mọi lần nộp bài dùng UUID (`submissionId`) chống cộng điểm trùng lặp; phòng chơi lưu **snapshot** đề nên việc chỉnh sửa artifact sau đó không ảnh hưởng đến phòng đã mở.
- Bảng xếp hạng (**Leaderboard**) và màn hình vinh danh (**Awards**) cập nhật thời gian thực.

### 4. Phân tích kết quả (Analytics) & Xuất báo cáo
- Thống kê lịch sử phiên chơi, phân tích tỷ lệ đúng/sai/chưa trả lời theo từng câu hỏi (**Item Analysis**) và theo từng phiên bản đề.
- Cập nhật sự kiện analytics theo thời gian thực cho Host/Admin.
- Xuất kết quả chi tiết ra file **CSV (UTF-8 BOM)** và **Excel (XLSX)**.

### 5. Xác thực & Quản trị hệ thống
- Xác thực **JWT**, hỗ trợ đăng nhập/liên kết tài khoản **Google OAuth** và khôi phục mật khẩu qua email (**Resend**).
- Trang quản trị **`/admin`**: Quản lý tài khoản (tìm kiếm, phân trang, khóa/mở khóa, đổi vai trò), bật/tắt template game & cấu hình mặc định, kiểm tra trạng thái kết nối Database và AI Service.

---

## Kiến trúc hệ thống

Dự án theo kiến trúc **3 dịch vụ tách biệt (Monorepo)**:

```mermaid
flowchart LR
    User["Giảng viên / Học sinh<br/>(Trình duyệt Web & Mobile)"]
    FE["edu_frontend<br/>React 19 + Vite + Tailwind CSS<br/>(:5173)"]
    BE["edu_minigame<br/>Java 21 + Spring Boot 4.1<br/>REST API & WebSocket (:8080)"]
    AI["edu_minigame_AI<br/>Python + FastAPI<br/>Document Extractor & AI Engine (:8000)"]
    DB[("PostgreSQL<br/>(:5432)")]
    Gemini["Google Gemini API"]

    User <-->|"HTTP / WebSocket"| FE
    FE <-->|"REST JSON & /ws/game"| BE
    BE <-->|"JPA / JDBC"| DB
    BE <-->|"HTTP Multipart / JSON"| AI
    AI <-->|"Structured Output"| Gemini
```

---

## Công nghệ sử dụng

| Thành phần | Công nghệ chính |
| :--- | :--- |
| **Frontend (`edu_frontend`)** | React 19, TypeScript, Vite 8, Tailwind CSS 3, React Router 7, Axios, Recharts, `qrcode`, Oxlint |
| **Backend (`edu_minigame`)** | Java 21, Spring Boot 4.1, Spring Security (JWT + Google OAuth2 JOSE), Spring Data JPA, Spring WebSocket, Spring WebFlux (`WebClient`), Apache POI (XLSX), SpringDoc OpenAPI (Swagger UI) |
| **AI Service (`edu_minigame_AI`)** | Python 3.12+, FastAPI, Uvicorn, Pydantic v2, `google-genai`, PyMuPDF (`pymupdf`), `python-pptx` |
| **Database** | PostgreSQL (hỗ trợ PostgreSQL 16/18) |
| **Triển khai** | Docker, Render (`render.yaml`), Vercel (`edu_frontend/vercel.json`) |

---

## Cấu trúc dự án

```text
EduArtifact_AI/
├── edu_frontend/                # Ứng dụng Web Frontend (React + Vite + TypeScript)
│   ├── src/
│   │   ├── components/          # UI components, GameBoards, Editors, Profile, Auth
│   │   ├── pages/               # Auth, Dashboard, Artifact Editor, Analytics, Admin, Game Room
│   │   ├── context/             # AuthContext, ToastContext
│   │   └── services/            # REST API & WebSocket clients
│   ├── tests/                   # Node test suite cho frontend
│   ├── .env.example
│   └── vercel.json              # Cấu hình triển khai Vercel
│
├── edu_minigame/                # Backend Core (Java 21 + Spring Boot)
│   ├── src/main/java/com/fabulous/edu_minigame/
│   │   ├── config/              # WebSocket, WebClient, OpenAPI, Scheduler, Jackson
│   │   ├── controller/          # Auth, AccountAccess, GameArtifact, GameRoom, Analytics, Admin, Template, User
│   │   ├── security/            # JWT, Google Identity Verifier, Participant Token, SecurityConfig
│   │   ├── service/             # Business logic, Server-authoritative game engine, Export CSV/XLSX
│   │   └── websocket/           # Real-time room events & access control
│   ├── src/main/resources/
│   │   ├── application.yml      # Cấu hình Spring Boot theo biến môi trường
│   │   └── db/migration/        # SQL migrations (V1 -> V5)
│   ├── Dockerfile
│   ├── .env.example
│   └── pom.xml
│
├── edu_minigame_AI/             # AI Microservice (Python + FastAPI)
│   ├── app/
│   │   ├── main.py              # FastAPI entrypoint, timeout middleware, health metrics
│   │   ├── routers/             # /api/ai/generate/*, /rebuild, /regenerate
│   │   ├── schemas/             # Pydantic contracts & structured output schemas
│   │   └── services/            # Gemini AI service, PDF/PPTX extractor, Crossword solver
│   ├── tests/                   # Python unittest suite
│   ├── tools/                   # Scripts kiểm thử tải, restart, migration và AI benchmark
│   ├── Dockerfile
│   ├── .env.example
│   └── requirements.txt
│
├── docs/                        # Tài liệu thiết kế hệ thống, hướng dẫn vận hành & báo cáo kiểm chứng
├── render.yaml                  # Render Blueprint (API + AI Service + PostgreSQL)
└── launch-ngrok.ps1             # Script mở tunnel Ngrok nhanh để demo trên thiết bị di động
```

---

## Hướng dẫn cài đặt & chạy cục bộ

### Yêu cầu hệ thống
- **Java JDK 21** (dùng sẵn Maven Wrapper `./mvnw` hoặc `.\mvnw.cmd`)
- **Python 3.12+**
- **Node.js 20+** & **npm**
- **PostgreSQL** (khuyến nghị phiên bản 16 hoặc 18)
- **Google Gemini API Key**

### Bước 1: Clone dự án & tạo Database

```bash
git clone <repository-url>
cd EduArtifact_AI
```

Tạo cơ sở dữ liệu PostgreSQL (mặc định là `edu_minigame_db`):

```sql
CREATE DATABASE edu_minigame_db;
```

> **Lưu ý về Migration:** Trong môi trường phát triển, Hibernate (`DB_DDL_AUTO=update`) sẽ tự khởi tạo bảng. Nếu nâng cấp từ cơ sở dữ liệu cũ hoặc chạy trên môi trường `DB_DDL_AUTO=validate`, hãy chạy lần lượt các file SQL trong [`edu_minigame/src/main/resources/db/migration/`](edu_minigame/src/main/resources/db/migration/) (từ `V1` đến `V5`).

### Bước 2: Cấu hình biến môi trường

Sao chép `.env.example` thành `.env` tại từng thư mục con và điền giá trị thực tế (không commit file `.env` lên Git):

1. **AI Service (`edu_minigame_AI/.env`)**
   ```env
   GEMINI_API_KEY=your_gemini_api_key
   GEMINI_MODEL=gemini-3.6-flash
   GEMINI_THINKING_LEVEL=minimal
   ENVIRONMENT=development
   ```
   *(Chọn `GEMINI_MODEL` khả dụng với tài khoản Gemini API của bạn.)*

2. **Java Backend (`edu_minigame/.env`)**
   ```env
   DB_HOST=localhost
   DB_PORT=5432
   DB_NAME=edu_minigame_db
   DB_USERNAME=postgres
   DB_PASSWORD=your_postgres_password
   JWT_SECRET=your_base64_32byte_secret
   SERVER_PORT=8080
   ALLOWED_ORIGINS=http://localhost:5173
   PYTHON_BASE_URL=http://localhost:8000
   DB_DDL_AUTO=update
   ```
   *(Tùy chọn thêm `GOOGLE_CLIENT_ID`, `AUTH_PUBLIC_URL`, `RESEND_API_KEY`, `RESEND_FROM` nếu dùng Google OAuth hoặc email khôi phục mật khẩu.)*

3. **Frontend (`edu_frontend/.env`)**
   ```env
   VITE_API_BASE_URL=http://localhost:8080/api
   VITE_WS_BASE_URL=ws://localhost:8080
   VITE_PUBLIC_URL=http://localhost:5173
   ```

### Bước 3: Khởi chạy 3 dịch vụ

Mở **3 terminal riêng biệt** để chạy song song:

**1. Python AI Service (`http://localhost:8000`)**
```powershell
cd edu_minigame_AI
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**2. Java Spring Boot Backend (`http://localhost:8080`)**
```powershell
cd edu_minigame
.\mvnw.cmd spring-boot:run          # Linux/macOS: ./mvnw spring-boot:run
```
- Swagger UI (API Docs): `http://localhost:8080/swagger-ui/index.html`
- Health Check: `http://localhost:8080/actuator/health`

**3. React Frontend (`http://localhost:5173`)**
```powershell
cd edu_frontend
npm install
npm run dev
```

### Tạo tài khoản Admin đầu tiên
Hệ thống không có tài khoản Admin mặc định để đảm bảo bảo mật. Hãy đăng ký một tài khoản bình thường trên giao diện web, sau đó nâng quyền trực tiếp trong PostgreSQL:
```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'your-email@example.com';
```

### Demo qua điện thoại bằng Ngrok (Windows)
Để học sinh quét mã QR từ điện thoại ngoài mạng localhost, có thể chạy script:
```powershell
.\launch-ngrok.ps1
```
Sau đó cập nhật `VITE_API_BASE_URL`, `VITE_WS_BASE_URL`, `VITE_PUBLIC_URL` trong `edu_frontend/.env.local` và `ALLOWED_ORIGINS` trong `edu_minigame/.env` theo URL Ngrok vừa tạo. Xem chi tiết tại [`docs/NGROK_SETUP.md`](docs/NGROK_SETUP.md).

---

## Kiểm thử

```powershell
# 1. Backend Java (yêu cầu PostgreSQL đang chạy; dùng schema tạm riêng biệt)
cd edu_minigame
.\mvnw.cmd test

# 2. AI Service Python
cd edu_minigame_AI
python -m unittest discover -s tests -v

# 3. Frontend
cd edu_frontend
npm test
npm run lint
npm run build
```

Ngoài ra, thư mục `edu_minigame_AI/tools/` còn cung cấp các script kiểm thử nâng cao: kiểm thử tải 50–100 người chơi đồng thời (`load_game.py`), kiểm thử giữ trạng thái qua restart (`restart_game.py`), kiểm thử migration (`verify_migration.py`) và benchmark AI (`benchmark_ai.py`).

---

## Triển khai (Deployment)

Dự án đã có sẵn cấu hình triển khai tách biệt cho **Render** và **Vercel**:
- **Backend + AI Service + PostgreSQL:** Cấu hình qua Blueprint [`render.yaml`](render.yaml) sử dụng `edu_minigame/Dockerfile` (Web Service) và `edu_minigame_AI/Dockerfile` (Private Service).
- **Frontend:** Cấu hình qua [`edu_frontend/vercel.json`](edu_frontend/vercel.json) (Vite SPA rewrite & security headers).

---

## Tài liệu tham khảo

- [Báo cáo Chi tiết Đề tài & Kiến trúc Hệ thống](docs/B%C3%A1o%20c%C3%A1o%20Chi%20ti%E1%BA%BFt%20%C4%90%E1%BB%81%20t%C3%A0i%20EduArtifact%20AI%20-%20System%20Architecture%20%26%20Product%20Specification.md)
- [Hướng dẫn Vận hành, Nâng cấp & Demo](docs/checkpoints/2026-10-26-operations-and-demo.md)
- [Báo cáo Triển khai & Kiểm chứng Hệ thống](docs/checkpoints/2026-10-26-implementation-report.md)
- [Hướng dẫn cấu hình Ngrok](docs/NGROK_SETUP.md)
