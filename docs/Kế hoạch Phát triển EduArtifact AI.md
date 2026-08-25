# Kế hoạch Phát triển EduArtifact AI - Cập nhật lần cuối

> **Ngày cập nhật**: 24/08/2026
> **Trạng thái**: Đã thống nhất với người dùng, chờ phê duyệt để triển khai

---

## 1. Tổng quan Dự án

**EduArtifact AI** là hệ thống tạo minigame tự động từ bài giảng (PDF/PPTX) sử dụng AI (Gemini), hỗ trợ giáo viên tạo quiz tương tác cho học sinh với game room real-time và leaderboard.

### Kiến trúc hệ thống

```mermaid
graph LR
    User[Gi\u00e1o vi\u00ean/H\u1ecdc sinh] -->|HTTP/WS| Frontend[React Frontend]
    Frontend -->|REST API| Backend[Spring Boot Backend]
    Backend -->|JDBC| DB[(PostgreSQL)]
    Backend -->|HTTP| AI[Python AI Service]
    AI -->|API| Gemini[Google Gemini]
    
    Backend -.->|.env| Config[Config Files]
```

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React + Vite (chưa bắt đầu) |
| Backend | Java Spring Boot 4.1.0 |
| Database | PostgreSQL |
| AI Service | Python FastAPI + Gemini API |
| Auth | JWT + Spring Security |
| Real-time | WebSocket (planned) |

---

## 2. Đánh giá Hiện trạng (tính đến 24/08/2026)

### 2.1 Đã hoàn thành (Core MVP ~70%)

#### Backend Java Spring Boot (`edu_minigame`)
- Authentication: Đăng ký / Đăng nhập JWT hoàn chỉnh
- Security: Spring Security + JWT Filter + BCrypt Password
- Game Generation: API upload file + gọi AI tạo quiz
- Entity / Repository: 5 entity (User, Lecture, GameArtifact, GameRoom, ParticipantScore)
- Exception Handling: GlobalExceptionHandler với ApiResponse wrapper
- API Documentation: Swagger / OpenAPI với JWT Bearer Auth

#### Python AI Service (`edu_minigame_AI`)
- Document Extraction: PDF (pymupdf) và PPTX (python-pptx)
- AI Integration: Gemini API với async / await
- API Endpoint: `/api/ai/generate` nhận file + cấu hình

### 2.2 Tuân thủ Luật `system.mdc`

#### Đã tuân thủ
- Layer architecture đúng: Controller -> Service -> Repository -> Entity
- Không gọi Repository trực tiếp từ Controller
- Sử dụng DTO cho Request / Response
- Secret key được inject qua `@Value` (chưa có default fallback)
- Security config đúng chuẩn Spring Security
- Python: async / await cho I / O, type hints đầy đủ

#### Cần cải thiện

| Luật | Tình trạng | Vấn đề |
|------|-----------|--------|
| `application.properties` | CẦN CẢI THIỆN | Hardcode mật khẩu DB + JWT secret (vi phạm luật bảo mật) |
| Validation DTO | CHƯA ĐỦ | `AuthRequest`, `RegisterRequest` thiếu annotation |
| Logging | THIẾU | Không có SLF4J logger trong Service / Controller |
| JavaDoc | THIẾU | Chỉ có 1 - 2 comment trong toàn bộ codebase |
| API Response Wrapper | KHÔNG ĐỒNG NHẤT | `GameArtifactController` trả entity thay vì `ApiResponse<T>` |
| Pydantic Models | THIẾU | Python service không dùng Pydantic cho request / response |

### 2.3 Module còn thiếu

```mermaid
graph TD
    A[EduArtifact AI - MVP] --> B[Backend Java]
    A --> C[AI Python Service]
    A --> D[Frontend React]
    
    B --> B1[Done Auth: Register/Login]
    B --> B2[Done File Upload and AI Generate]
    B --> B3[Pending Game Room Management]
    B --> B4[Pending WebSocket Real-time]
    B --> B5[Pending Leaderboard/Analytics]
    B --> B6[Pending Human-in-the-Loop Editor]
    B --> B7[Pending Export Excel/CSV]
    
    C --> C1[Done PDF/PPTX Extraction]
    C --> C2[Done Gemini API Integration]
    C --> C3[Pending JSON Schema Enforcement]
    C --> C4[Pending Matching Game Template]
    C --> C5[Pending Crossword Template]
    
    D --> D1[Pending CHUA BAT DAU]
```

### 2.4 Phân tích 3 loại Mini-Game theo Báo cáo Đề tài

Theo mục 3.3 của [Báo cáo Chi tiết Đề tài](docs/Báo cáo Chi tiết Đề tài EduArtifact AI - System Architecture & Product Specification.md), hệ thống phải hỗ trợ 3 Template Game lõi. Đây là đánh giá thực tế dựa trên code hiện tại:

#### Loại 1: Dynamic Speed Quiz (Trắc nghiệm tốc độ)

**Trạng thái**: DA HOAN THANH (chỉ thiếu UI Frontend)

**Bằng chứng trong code**:

| Layer | File | Chi tiết |
|-------|------|----------|
| AI Prompt | [`edu_minigame_AI/app/services/ai_service.py`](edu_minigame_AI/app/services/ai_service.py) dòng 18, 31-39 | Prompt ép Gemini sinh JSON với `questions[]` chứa `question`, `options[4]`, `answer_index` |
| AI Response | [`edu_minigame_AI/app/services/ai_service.py`](edu_minigame_AI/app/services/ai_service.py) dòng 67-72 | Trả về `artifactType = "SPEED_QUIZ"` |
| Backend DTO | [`edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Response/AiGameResponse.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Response/AiGameResponse.java) dòng 11 | Comment: `artifactType` (Sẽ là "SPEED_QUIZ" cho MVP hiện tại) |
| Entity | [`edu_minigame/src/main/java/com/fabulous/edu_minigame/entity/GameArtifact.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/entity/GameArtifact.java) dòng 23 | Comment: `artifactType` (Ví dụ: "SPEED_QUIZ") |
| Controller | [`edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java) dòng 29-51 | API `/api/artifacts/generate` đã nhận file + 5 params cấu hình |
| Service | [`edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java) dòng 49-70 | Pipeline: Upload file -> Gọi AI -> Lưu GameArtifact (transactional) |

**Cấu trúc JSON Speed Quiz (đã chuẩn hóa)**:

```json
{
  "title": "Tiêu đề trò chơi",
  "artifactType": "SPEED_QUIZ",
  "contentJson": "[
    {
      "question": "Nội dung câu hỏi?",
      "options": ["A", "B", "C", "D"],
      "answer_index": 0
    }
  ]"
}
```

**Còn thiếu**:
- Frontend React template để hiển thị câu hỏi, đồng hồ đếm ngược, tính điểm streak
- WebSocket để đồng bộ real-time giữa các người chơi

#### Loại 2: Drag & Drop Matching (Kéo thả ghép nối)

**Trạng thái**: CHUA LAM (0%)

**Mô tả yêu cầu** (theo Báo cáo mục 3.1 + 3.3):
- AI sinh JSON với `pairs[]` chứa `id`, `term`, `definition`
- Frontend cho phép kéo thẻ thuật ngữ vào thẻ định nghĩa tương ứng
- Ứng dụng: Môn chuyên ngành, Từ vựng Tiếng Anh, Định lý Toán/Lý

**Cấu trúc JSON cần triển khai** (tham khảo Báo cáo mục 3.1):

```json
{
  "artifactType": "MATCHING_PAIR",
  "title": "Thử thách Ghép nối Thuật ngữ",
  "time_limit_seconds": 60,
  "pairs": [
    {
      "id": 1,
      "term": "Giao thức TCP",
      "definition": "Giao thức hướng kết nối, đảm bảo truyền dữ liệu tin cậy..."
    }
  ]
}
```

**Cần làm**:

| STT | Công việc | File |
|-----|-----------|------|
| 1 | Thêm function `generate_matching_game_from_text()` | `edu_minigame_AI/app/services/ai_service.py` |
| 2 | Tạo Pydantic schema `MatchingPair`, `MatchingGameResponse` | `edu_minigame_AI/app/schemas/ai_schemas.py` (file mới) |
| 3 | Cập nhật Prompt trong Python để hỗ trợ `artifactType=MATCHING_PAIR` | `edu_minigame_AI/app/services/ai_service.py` |
| 4 | Thêm Pydantic model trong Java | `edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Response/AiGameResponse.java` |
| 5 | Frontend React component Drag & Drop | `frontend/.../MatchingGame.jsx` (file mới) |
| 6 | (Optional) WebSocket handler riêng cho matching game | Backend WebSocket module |

#### Loại 3: Interactive Crossword (Ô chữ thông minh)

**Trạng thái**: CHUA LAM (0%)

**Mô tả yêu cầu** (theo Báo cáo mục 3.3):
- AI tự xếp chữ thành ma trận dọc/ngang dựa trên các từ khóa bài học
- Ứng dụng: Tổng kết chương, củng cố thuật ngữ cốt lõi

**Độ phức tạp cao nhất trong 3 loại** vì:
- AI phải tính toán giao điểm các từ (intersection algorithm)
- Phải sinh `grid[][]`, `clues[]`, `answers[]` có logic chặt chẽ
- Frontend phải render lưới ô chữ + ô input + validate real-time

**Cấu trúc JSON cần triển khai** (đề xuất):

```json
{
  "artifactType": "CROSSWORD",
  "title": "Ô chữ Thuật ngữ Mạng Máy Tính",
  "grid": [
    ["T", "C", "P", "_"],
    ["_", "_", "_", "_"],
    ["U", "D", "P", "_"]
  ],
  "clues": [
    {"id": 1, "direction": "across", "row": 0, "col": 0, "length": 3, "hint": "Giao thức hướng kết nối"},
    {"id": 2, "direction": "down", "row": 0, "col": 0, "length": 4, "hint": "User Datagram Protocol"}
  ]
}
```

**Cần làm**:

| STT | Công việc | File |
|-----|-----------|------|
| 1 | Thêm function `generate_crossword_from_text()` | `edu_minigame_AI/app/services/ai_service.py` |
| 2 | Algorithm Python tính giao điểm các từ | `edu_minigame_AI/app/utils/crossword_solver.py` (file mới) |
| 3 | Pydantic schema cho Crossword | `edu_minigame_AI/app/schemas/ai_schemas.py` |
| 4 | Prompt Gemini yêu cầu trả về danh sách từ + gợi ý | `edu_minigame_AI/app/services/ai_service.py` |
| 5 | Frontend component render grid + input | `frontend/.../CrosswordGame.jsx` (file mới) |

#### Tổng hợp trạng thái

| Game Type | Backend (Java) | AI Service (Python) | Frontend (React) | Tổng |
|-----------|----------------|----------------------|-------------------|------|
| **Speed Quiz** | 100% | 100% | 0% | 70% |
| **Drag & Drop Matching** | 0% | 0% | 0% | 0% |
| **Interactive Crossword** | 0% | 0% | 0% | 0% |

**Nhận xét**:
1. Hệ thống hiện tại mới chỉ hoàn thiện 1/3 số loại game được cam kết trong báo cáo
2. Speed Quiz đã có pipeline Backend + AI hoàn chỉnh, chỉ thiếu Frontend để người dùng tương tác
3. Matching và Crossword cần đầu tư thêm ở cả 3 layer (Backend, AI, Frontend)
4. Đề xuất ưu tiên: Speed Quiz UI (Tuần 2) -> Matching Game (Tuần 3) -> Crossword (Tuần 4)

#### Tác động đến Kế hoạch Phát triển

Việc bổ sung 2 loại game còn thiếu ảnh hưởng đến lộ trình:

```mermaid
graph LR
    Now[Tuan 1: Fix Backend Core] --> T2[Tuan 2: Speed Quiz UI]
    T2 --> T3[Tuan 3: Matching Game Full-stack]
    T3 --> T4[Tuan 4: Crossword + Analytics]
    
    T2 -.parallel.-> W1[WebSocket Real-time]
    T3 -.parallel.-> W1
    T4 -.parallel.-> W1
```

Các TODO mới cần thêm vào kế hoạch:
- `feature-matching-backend`: Tạo function `generate_matching_game_from_text()` + Pydantic schema
- `feature-crossword-backend`: Tạo function `generate_crossword_from_text()` + algorithm Python
- `feature-game-router`: Mở rộng `ai_router.py` để route theo `artifactType`

---

## 3. Quyết định Kiến trúc Quan trọng

### 3.1 Quản lý Biến môi trường

**Quyết định đã thống nhất**: Sử dụng file `.env` + thư viện `io.github.cdimascio:dotenv-java:3.0.0`

**Lý do**:
1. Cân bằng giữa bảo mật và tiện lợi cho giai đoạn development
2. Mỗi dev có file `.env` riêng, dễ quản lý và onboarding
3. Khi deploy production, có thể chuyển sang biến môi trường hệ thống mà không sửa code Java (vì dotenv có `ignoreIfMissing()`)

**Chiến lược giá trị mặc định**:

| Loại config | Chiến lược | Lý do |
|-------------|------------|-------|
| `DB_PASSWORD` | KHÔNG default (throw exception) | Secret nhạy cảm, bắt buộc phải set |
| `JWT_SECRET` | KHÔNG default (throw exception) | Secret bảo mật, không thể default |
| `DB_HOST`, `DB_PORT`, `DB_NAME` | Có default | Config kết nối, không nhạy cảm |
| `UPLOAD_DIR` | Có default (`./uploads`) | Path local, an toàn |
| `PYTHON_API_URL` | Có default | URL nội bộ |
| `SERVER_PORT` | Có default (`8080`) | Port tiêu chuẩn |

**Quy trình làm việc với secret**:
1. Dev mới clone project về
2. Copy `.env.example` thành `.env`
3. Điền `DB_PASSWORD` và `JWT_SECRET`
4. Chạy `openssl rand -base64 32` để tạo JWT secret
5. File `.env` KHÔNG được commit (đã có trong `.gitignore`)

---

## 4. Kế hoạch Sửa Code Hiện tại

### 4.1 Sửa lỗi Nghiêm trọng (Must Fix - Tuần 1)

#### [HIGH-1] Sửa file `application.properties`

**File**: [`edu_minigame/src/main/resources/application.properties`](edu_minigame/src/main/resources/application.properties)

**Vấn đề hiện tại**:
- Hardcode mật khẩu database `123456`
- Hardcode JWT secret trong file
- Thiếu cấu hình Multipart (cho upload PDF lớn)
- Thiếu cấu hình Server port linh hoạt

**Nội dung mới**:

```properties
# === Application Name ===
spring.application.name=edu_minigame

# === PostgreSQL Database (Dung bien moi truong) ===
spring.datasource.url=jdbc:postgresql://${DB_HOST:localhost}:${DB_PORT:5432}/${DB_NAME:edu_minigame_db}
spring.datasource.username=${DB_USERNAME:postgres}
spring.datasource.password=${DB_PASSWORD}
spring.datasource.driver-class-name=org.postgresql.Driver

# === Spring Data JPA ===
spring.jpa.hibernate.ddl-auto=update
spring.jpa.show-sql=false
spring.jpa.properties.hibernate.format_sql=true

# === JWT Config (Lay tu bien moi truong) ===
jwt.secret=${JWT_SECRET}
jwt.expiration=86400000

# === File Upload ===
file.upload-dir=${UPLOAD_DIR:./uploads}

# === Python AI API ===
python.api.url=${PYTHON_API_URL:http://localhost:8000/api/ai/generate}

# === Multipart (Gioi han file upload ~50MB) ===
spring.servlet.multipart.max-file-size=50MB
spring.servlet.multipart.max-request-size=55MB
spring.servlet.multipart.enabled=true

# === Server ===
server.port=${SERVER_PORT:8080}
```

#### [HIGH-1.1] Tạo file `.env.example`

**File mới**: [`edu_minigame/.env.example`](edu_minigame/.env.example)

```bash
# === BAT BUOC - Khong co gia tri mac dinh, phai dien ===
DB_PASSWORD=
JWT_SECRET=

# === Tuy chon - Da co gia tri mac dinh trong application.properties ===
DB_HOST=localhost
DB_PORT=5432
DB_NAME=edu_minigame_db
DB_USERNAME=postgres
UPLOAD_DIR=./uploads
PYTHON_API_URL=http://localhost:8000/api/ai/generate
SERVER_PORT=8080
```

#### [HIGH-1.2] Cập nhật `pom.xml` - Thêm dotenv-java

**File**: [`edu_minigame/pom.xml`](edu_minigame/pom.xml)

```xml
<dependency>
    <groupId>io.github.cdimascio</groupId>
    <artifactId>dotenv-java</artifactId>
    <version>3.0.0</version>
</dependency>
```

#### [HIGH-1.3] Cập nhật `EduMinigameApplication.java`

**File**: [`edu_minigame/src/main/java/com/fabulous/edu_minigame/EduMinigameApplication.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/EduMinigameApplication.java)

```java
import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class EduMinigameApplication {
    public static void main(String[] args) {
        // Load .env truoc khi Spring Boot start
        Dotenv dotenv = Dotenv.configure().ignoreIfMissing().load();
        dotenv.entries().forEach(e -> System.setProperty(e.getKey(), e.getValue()));
        SpringApplication.run(EduMinigameApplication.class, args);
    }
}
```

#### [HIGH-1.4] Cập nhật `.gitignore`

**File**: [`edu_minigame/.gitignore`](edu_minigame/.gitignore)

Thêm dòng:
```
# Environment variables
.env
```

#### [HIGH-2] Thêm Validation cho DTO

**Files cần sửa**:
- [`edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/AuthRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/AuthRequest.java)
- [`edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/RegisterRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/RegisterRequest.java)

```java
// AuthRequest.java
@Data
public class AuthRequest {
    @NotBlank(message = "Email khong duoc de trong")
    @Email(message = "Email khong hop le")
    private String email;
    
    @NotBlank(message = "Mat khau khong duoc de trong")
    private String password;
}

// RegisterRequest.java
@Data
public class RegisterRequest {
    @NotBlank @Email
    private String email;
    
    @NotBlank @Size(min = 3, max = 50)
    private String username;
    
    @NotBlank @Size(min = 6)
    private String password;
}
```

#### [HIGH-3] Sửa API Response cho đồng nhất

**File**: [`edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java)

```java
@PostMapping(value = "/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
public ResponseEntity<ApiResponse<GameArtifact>> generateGame(...) {
    try {
        GameArtifact artifact = gameArtifactService.generateGameFromLecture(...);
        return ResponseEntity.ok(new ApiResponse<>(
            200, "Tao game thanh cong", artifact));
    } catch (Exception e) {
        log.error("Loi khi tao game: {}", e.getMessage());
        throw new IllegalArgumentException("Loi khi tao game: " + e.getMessage());
    }
}
```

### 4.2 Cải thiện Code Quality (Should Fix - Tuần 1)

#### [MED-1] Thêm SLF4J Logging

**File**: [`edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java)

```java
@Service
@RequiredArgsConstructor
@Slf4j
public class GameArtifactService {
    
    public GameArtifact generateGameFromLecture(...) {
        log.info("Bat dau tao game tu file: {}", title);
        try {
            // ... logic
            log.info("Tao game thanh cong, artifact ID: {}", saved.getId());
        } catch (Exception e) {
            log.error("Loi khi tao game: {}", e.getMessage());
            throw e;
        }
    }
}
```

#### [MED-2] Thêm Pydantic Models cho Python

**File mới**: [`edu_minigame_AI/app/schemas/ai_schemas.py`](edu_minigame_AI/app/schemas/ai_schemas.py)

```python
from pydantic import BaseModel, Field
from typing import Optional

class GenerationConfig(BaseModel):
    num_questions: int = Field(default=5, ge=1, le=50)
    time_per_question: int = Field(default=15, ge=5, le=120)
    difficulty: str = Field(default="Trung binh")
    language: str = Field(default="Tieng Viet")
    focus_area: str = Field(default="Tong hop kien thuc cot loi")

class AIQuestion(BaseModel):
    question: str
    options: list[str] = Field(min_length=4, max_length=4)
    answer_index: int = Field(ge=0, le=3)

class AIMinigameResponse(BaseModel):
    title: str
    artifactType: str = "SPEED_QUIZ"
    contentJson: str
```

---

## 5. Kế hoạch Phát triển Tiếp theo

### Phase 1: Hoàn thiện Backend Core (Tuần 1)

| STT | Công việc | File liên quan | Trạng thái |
|-----|-----------|----------------|------------|
| 1 | Sửa `application.properties` | `application.properties` | Pending |
| 2 | Tạo `.env.example` | `.env.example` | Pending |
| 3 | Thêm dotenv-java | `pom.xml` | Pending |
| 4 | Load dotenv khi start | `EduMinigameApplication.java` | Pending |
| 5 | Cập nhật `.gitignore` | `.gitignore` | Pending |
| 6 | Thêm Validation DTO | `AuthRequest.java`, `RegisterRequest.java` | Pending |
| 7 | Sửa Response wrapper | `GameArtifactController.java` | Pending |
| 8 | Thêm Logging | `GameArtifactService.java` | Pending |
| 9 | Pydantic models | `ai_schemas.py` | Pending |

### Phase 2: Speed Quiz Frontend + Matching Game Backend + Human-in-the-Loop Editor (Tuần 2)

**Ưu tiên**: Hoàn thiện 2/3 loại game theo báo cáo + Editor Dashboard (Giá trị cốt lõi của dự án)

| STT | Công việc | Layer | Module (mục 2.3) | Trạng thái |
|-----|-----------|-------|-------------------|------------|
| 1 | React project setup với Vite + Tailwind | Frontend | D1 (khởi tạo) | Pending |
| 2 | Auth pages (Login / Register) | Frontend | D1 | Pending |
| 3 | Dashboard cho Educator | Frontend | D1 | Pending |
| 4 | **Human-in-the-Loop Editor UI** (Live Preview, sửa câu hỏi, nút AI Regenerate) | Frontend | **B6** | Pending |
| 5 | Speed Quiz UI (hiển thị câu hỏi, đồng hồ, điểm streak) | Frontend | D1 | Pending |
| 6 | `generate_matching_game_from_text()` trong Python | AI Service | C4 | Pending |
| 7 | Pydantic schemas cho Matching Pair | AI Service | C3, C4 | Pending |
| 8 | Mở rộng `ai_router.py` route theo `artifactType` | AI Service | C3, C4 | Pending |
| 9 | Java DTO mở rộng cho Matching Pair | Backend | C4 | Pending |
| 10 | **Java API `PUT /api/artifacts/{id}`** cho phép giáo viên sửa nội dung | Backend | **B6** | Pending |
| 11 | **Java API `POST /api/artifacts/{id}/regenerate/{questionIndex}`** cho nút AI Regenerate | Backend | **B6** | Pending |

**Chi tiết Human-in-the-Loop Editor (B6) cần triển khai:**

```mermaid
graph LR
    A[AI sinh game] --> B[Educator Dashboard]
    B --> C{Live Preview}
    C -->|Sửa thủ công| D[PUT /api/artifacts/id]
    C -->|AI Regenerate| E[POST /regenerate/index]
    D --> F[Update DB]
    E --> G[AI goi lai 1 cau]
    G --> F
    F --> C
```

**API endpoints cần thêm cho B6:**

| Method | Endpoint | Chức năng |
|--------|----------|-----------|
| `PUT` | `/api/artifacts/{id}` | Cập nhật `contentJson` sau khi giáo viên sửa |
| `POST` | `/api/artifacts/{id}/regenerate/{questionIndex}` | AI sinh lại 1 câu hỏi cụ thể |
| `GET` | `/api/artifacts/{id}` | Lấy chi tiết 1 artifact (cần expose từ Repository) |

**File cần tạo/sửa cho B6:**

| File | Thay đổi |
|------|----------|
| `edu_minigame/.../service/GameArtifactService.java` | Thêm method `updateArtifact()`, `regenerateQuestion()` |
| `edu_minigame/.../controller/GameArtifactController.java` | Thêm endpoint PUT và POST regenerate |
| `edu_minigame_AI/app/services/ai_service.py` | Thêm function `regenerate_single_question()` |
| `frontend/.../pages/ArtifactEditor.jsx` | Trang chỉnh sửa với Live Preview |
| `frontend/.../components/QuestionCard.jsx` | Component sửa từng câu hỏi |

### Phase 3: Matching Game UI + WebSocket (Tuần 3)

1. Frontend Drag & Drop component cho Matching Game
2. Thêm Spring WebSocket dependency
3. Tạo WebSocket config
4. Implement STOMP endpoints cho:
   - Player join room
   - Submit answer
   - Broadcast leaderboard
5. Tạo `GameRoomService` + Controller
6. Implement Room Code generation + PIN access

### Phase 4: Crossword Game + Analytics (Tuần 4)

1. `generate_crossword_from_text()` với intersection algorithm
2. Algorithm Python tính giao điểm (`crossword_solver.py`)
3. Frontend Crossword component render grid
4. `ParticipantScoreService` với aggregation queries
5. Leaderboard calculation
6. Export Excel / CSV với Apache POI
7. Đóng gói demo

---

## 6. Danh sách File thay đổi

### Files cần sửa

| File | Thay đổi |
|------|----------|
| [`edu_minigame/src/main/resources/application.properties`](edu_minigame/src/main/resources/application.properties) | Chuyển sang biến môi trường, thêm Multipart config |
| [`edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/AuthRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/AuthRequest.java) | Thêm validation annotations |
| [`edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/RegisterRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/RegisterRequest.java) | Thêm validation annotations |
| [`edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java) | Sửa response wrapper |
| [`edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java) | Thêm SLF4J logging |
| [`edu_minigame/src/main/java/com/fabulous/edu_minigame/EduMinigameApplication.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/EduMinigameApplication.java) | Load dotenv khi khởi động |
| [`edu_minigame/pom.xml`](edu_minigame/pom.xml) | Thêm dotenv-java dependency |
| [`edu_minigame/.gitignore`](edu_minigame/.gitignore) | Ignore file `.env` |

### Files cần tạo mới

| File | Mục đích |
|------|----------|
| `edu_minigame/.env` | Chứa secret thật (KHÔNG commit) |
| `edu_minigame/.env.example` | Hướng dẫn cho dev mới (CÓ commit) |
| `edu_minigame/.../controller/GameRoomController.java` | Controller cho room |
| `edu_minigame/.../service/GameRoomService.java` | Logic nghiệp vụ room |
| `edu_minigame/.../dto/Request/CreateRoomRequest.java` | DTO tạo room |
| `edu_minigame/.../dto/Response/GameRoomResponse.java` | DTO trả về room |
| `edu_minigame_AI/app/schemas/ai_schemas.py` | Pydantic validation models (cả 3 loại game) |
| `edu_minigame_AI/app/utils/crossword_solver.py` | Algorithm Python tính giao điểm ô chữ |
| `frontend/.../pages/SpeedQuizGame.jsx` | Frontend cho Dynamic Speed Quiz |
| `frontend/.../pages/MatchingGame.jsx` | Frontend cho Drag & Drop Matching |
| `frontend/.../pages/CrosswordGame.jsx` | Frontend cho Interactive Crossword |
| `edu_minigame/.../dto/Response/MatchingPairResponse.java` | DTO cho Matching game |
| `edu_minigame/.../dto/Response/CrosswordResponse.java` | DTO cho Crossword game |

---

## 7. Checklist Triển khai

### Trước khi bắt đầu
- [ ] Đã đọc kỹ luật `system.mdc`
- [ ] Đã có PostgreSQL chạy trên port 5432
- [ ] Đã có database `edu_minigame_db`
- [ ] Đã cài OpenSSL để tạo JWT secret

### Bước 1: Cấu hình môi trường
- [ ] Sửa `application.properties`
- [ ] Tạo `.env.example`
- [ ] Thêm dotenv-java vào `pom.xml`
- [ ] Cập nhật `EduMinigameApplication.java`
- [ ] Cập nhật `.gitignore`
- [ ] Copy `.env.example` thành `.env`
- [ ] Tạo JWT secret: `openssl rand -base64 32`
- [ ] Điền `DB_PASSWORD` và `JWT_SECRET` vào `.env`

### Bước 2: Cải thiện code quality
- [ ] Thêm validation cho DTO
- [ ] Sửa response wrapper
- [ ] Thêm SLF4J logging
- [ ] Thêm Pydantic models

### Bước 3: Verify
- [ ] Build thành công: `mvn clean install`
- [ ] App khởi động thành công
- [ ] Test login / register qua Swagger
- [ ] Test upload file tạo game

---

## 8. Liên hệ với Tài liệu khác

- **Báo cáo chi tiết đề tài**: [`docs/Báo cáo Chi tiết Đề tài EduArtifact AI - System Architecture & Product Specification.md`](docs/Báo cáo Chi tiết Đề tài EduArtifact AI - System Architecture & Product Specification.md)
- **Luật phát triển**: [`.cursor/rules/system.mdc`](.cursor/rules/system.mdc)

---

> **Ghi chú**: File này được tạo tự động từ kế hoạch phát triển, phản ánh các quyết định đã thống nhất với người dùng. Khi cần cập nhật, vui lòng chỉnh sửa cả file này và file plan trong Cursor.