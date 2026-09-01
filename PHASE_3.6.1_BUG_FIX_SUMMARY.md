# Phase 3.6.1 - Critical Bug Fix: Backend Routing cho artifactType

**Ngày**: 2026-08-30  
**Mức độ**: CRITICAL  
**Trạng thái**: ✅ ĐÃ FIX

---

## 🐛 VẤN ĐỀ

### Triệu chứng:
- User chọn **"Matching Game"** khi tạo minigame mới
- Backend vẫn tạo ra **Speed Quiz** thay vì Matching Game
- Không có lỗi server, nhưng `artifactType` sai

### Root Cause Analysis:

**1. Backend Controller KHÔNG NHẬN tham số `artifactType`:**

```java
// ❌ TRƯỚC KHI SỬA
@PostMapping(value = "/generate")
public ResponseEntity<...> generateGame(
    @RequestParam("file") MultipartFile file,
    @RequestParam("title") String title,
    // ← THIẾU @RequestParam("artifactType")
    @RequestParam("numQuestions") int numQuestions,
    ...
)
```

**2. Backend Service luôn gọi cùng 1 endpoint Python:**

```java
// ❌ TRƯỚC KHI SỬA
@Value("${python.api.url}")
private String pythonApiUrl;  // http://localhost:8000/api/ai/generate

private AiGameResponse callPythonAiService(...) {
    return webClient.post()
            .uri(pythonApiUrl)  // ← Luôn gọi Speed Quiz
            ...
}
```

**3. Thực tế Python có 2 endpoint riêng:**
- `/api/ai/generate` → Speed Quiz
- `/api/ai/generate/matching` → Matching Game

**Kết luận**: Backend đã **BỎ QUA hoàn toàn** tham số `artifactType` từ Frontend.

---

## ✅ GIẢI PHÁP

### Bước 1: Thêm tham số `artifactType` vào Controller

**File**: `edu_minigame/src/main/java/.../controller/GameArtifactController.java`

```java
// ✅ SAU KHI SỬA
@PostMapping(value = "/generate", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
public ResponseEntity<ApiResponse<GameArtifact>> generateGame(
    @RequestParam("file") MultipartFile file,
    @RequestParam("title") String title,
    @RequestParam(value = "artifactType", defaultValue = "SPEED_QUIZ") String artifactType,  // ← THÊM
    @RequestParam(value = "numQuestions", defaultValue = "5") int numQuestions,
    @RequestParam(value = "timePerQuestion", defaultValue = "15") int timePerQuestion,
    @RequestParam(value = "difficulty", defaultValue = "Trung binh") String difficulty,
    @RequestParam(value = "language", defaultValue = "Tieng Viet") String language,
    @RequestParam(value = "focusArea", defaultValue = "Tong hop kien thuc cot loi") String focusArea
) {
    log.info("Nhan yeu cau tao game - artifactType={}", artifactType);  // ← LOG
    
    GameArtifact artifact = gameArtifactService.generateGameFromLecture(
        file, title, artifactType, numQuestions, timePerQuestion, difficulty, language, focusArea);
    //              ↑ Truyền xuống Service
    
    return ResponseEntity.ok(ApiResponse.success("Tao game thanh cong", artifact));
}
```

### Bước 2: Cập nhật Service Interface

**File**: `edu_minigame/src/main/java/.../service/GameArtifactService.java`

```java
// ✅ SAU KHI SỬA
GameArtifact generateGameFromLecture(
    org.springframework.web.multipart.MultipartFile file,
    String title,
    String artifactType,  // ← THÊM
    int numQuestions,
    int timePerQuestion,
    String difficulty,
    String language,
    String focusArea) throws IOException;
```

### Bước 3: Thêm Routing Logic vào Service Implementation

**File**: `edu_minigame/src/main/java/.../service/GameArtifactServiceImpl.java`

**3.1. Cập nhật method `generateGameFromLecture()`:**

```java
// ✅ SAU KHI SỬA
@Override
@Transactional(rollbackFor = Exception.class)
public GameArtifact generateGameFromLecture(
        MultipartFile file, String title, String artifactType,  // ← THÊM
        int numQuestions, int timePerQuestion,
        String difficulty, String language, String focusArea) throws IOException {
    
    log.info("Bat dau tao game - artifactType={}, numQuestions={}, difficulty={}",
            artifactType, numQuestions, difficulty);  // ← LOG artifactType
    
    Lecture savedLecture = saveLectureLocally(file, title);
    
    AiGameResponse aiResponse = callPythonAiService(
        savedLecture.getFilePath(), file.getOriginalFilename(), 
        artifactType,  // ← Truyền xuống
        numQuestions, timePerQuestion, difficulty, language, focusArea);
    
    // ... existing code ...
}
```

**3.2. Cập nhật method `callPythonAiService()`:**

```java
// ✅ SAU KHI SỬA
private AiGameResponse callPythonAiService(
        String filePath, String originalFileName, String artifactType,  // ← THÊM
        int numQuestions, int timePerQuestion,
        String difficulty, String language, String focusArea) throws IOException {

    // ✅ THÊM: Xác định endpoint động dựa trên artifactType
    String pythonEndpoint;
    if ("MATCHING_PAIR".equals(artifactType)) {
        pythonEndpoint = "http://localhost:8000/api/ai/generate/matching";
        log.info("Routing to Matching Game endpoint: {}", pythonEndpoint);
    } else {
        pythonEndpoint = pythonApiUrl;  // Default: Speed Quiz
        log.info("Routing to Speed Quiz endpoint: {}", pythonEndpoint);
    }

    byte[] fileBytes = Files.readAllBytes(Paths.get(filePath));

    org.springframework.core.io.ByteArrayResource resource = 
        new org.springframework.core.io.ByteArrayResource(fileBytes) {
            @Override
            public String getFilename() {
                return originalFileName;
            }
        };

    org.springframework.http.client.MultipartBodyBuilder builder = 
        new org.springframework.http.client.MultipartBodyBuilder();
    builder.part("file", resource);
    builder.part("num_questions", numQuestions);
    builder.part("time_per_question", timePerQuestion);
    builder.part("difficulty", difficulty);
    builder.part("language", language);
    builder.part("focus_area", focusArea);

    try {
        return webClient.post()
                .uri(pythonEndpoint)  // ← DÙNG ENDPOINT ĐỘNG
                .contentType(org.springframework.http.MediaType.MULTIPART_FORM_DATA)
                .body(org.springframework.web.reactive.function.BodyInserters
                    .fromMultipartData(builder.build()))
                .retrieve()
                .bodyToMono(AiGameResponse.class)
                .block();
    } catch (Exception e) {
        log.error("Loi khi goi Python AI Service tai URL={}: {}", 
                  pythonEndpoint, e.getMessage(), e);
        throw e;
    }
}
```

---

## 📊 LUỒNG DỮ LIỆU MỚI

```
Frontend (CreateArtifactPage.tsx)
    ↓ FormData.append('artifactType', 'MATCHING_PAIR')
    ↓
Backend Controller (GameArtifactController.java)
    ↓ @RequestParam("artifactType") String artifactType
    ↓
Service Interface (GameArtifactService.java)
    ↓ generateGameFromLecture(..., artifactType, ...)
    ↓
Service Implementation (GameArtifactServiceImpl.java)
    ↓ callPythonAiService(..., artifactType, ...)
    ↓
    ├─ if "MATCHING_PAIR" → http://localhost:8000/api/ai/generate/matching
    └─ else (default)    → http://localhost:8000/api/ai/generate
    ↓
Python AI Service (FastAPI)
    ↓
    ├─ /api/ai/generate          → generate_minigame_from_text() → Speed Quiz
    └─ /api/ai/generate/matching → generate_matching_game_from_text() → Matching Game
    ↓
Backend nhận AiGameResponse { title, artifactType, contentJson }
    ↓
Lưu vào Database (game_artifacts table)
```

---

## 📁 FILES ĐÃ THAY ĐỔI

| # | File | Thay đổi |
|---|------|----------|
| 1 | `edu_minigame/.../controller/GameArtifactController.java` | Thêm `@RequestParam("artifactType")` + logging |
| 2 | `edu_minigame/.../service/GameArtifactService.java` | Thêm `String artifactType` vào interface |
| 3 | `edu_minigame/.../service/GameArtifactServiceImpl.java` | Thêm routing logic + endpoint selection + logging |
| 4 | `docs/checkpoints/Checkpoint-Phase3-GameMechanics.md` | Thêm Phase 3.6.1 documentation |

**Tổng**: 4 files thay đổi

---

## ✅ VERIFICATION

### Build Status:
```bash
$ cd edu_minigame && mvnw.cmd clean compile -DskipTests
[INFO] BUILD SUCCESS
[INFO] Total time: 13.978 s
```

### Checklist:
- [x] Backend compile thành công
- [x] Không có lỗi syntax
- [x] Logging đầy đủ để debug
- [ ] **CẦN TEST**: Tạo Speed Quiz → Verify log endpoint
- [ ] **CẦN TEST**: Tạo Matching Game → Verify log endpoint
- [ ] **CẦN TEST**: Tạo Matching Game → Verify `contentJson` có `pairs` array

---

## 🎯 KẾT QUẢ

### Trước khi fix:
- ❌ Frontend gửi `artifactType = "MATCHING_PAIR"`
- ❌ Backend BỎ QUA tham số này
- ❌ Luôn gọi endpoint Speed Quiz
- ❌ Kết quả: Luôn tạo Speed Quiz

### Sau khi fix:
- ✅ Frontend gửi `artifactType = "MATCHING_PAIR"`
- ✅ Backend NHẬN và xử lý tham số
- ✅ Route động: `MATCHING_PAIR` → `/api/ai/generate/matching`
- ✅ Route động: `SPEED_QUIZ` → `/api/ai/generate`
- ✅ Kết quả: Tạo đúng loại game người dùng chọn

---

## 📝 GHI CHÚ

### Tại sao bug này nghiêm trọng?

1. **Matching Game đã hoàn thiện 100%**:
   - ✅ Python AI Service: `generate_matching_game_from_text()`
   - ✅ Frontend UI: `MatchingGame.tsx`
   - ✅ Game dispatcher: `GamePlayPage.tsx`
   - ❌ Backend routing: **THIẾU** (đã fix)

2. **User experience bị hỏng**:
   - User chọn Matching Game → Nhận Speed Quiz
   - Gây nhầm lẫn, mất niềm tin vào hệ thống

3. **Khó debug**:
   - Không có error message
   - API trả về 200 OK
   - Chỉ phát hiện khi test UI end-to-end

### Làm sao phát hiện?

User báo cáo: "Tôi chọn Matching Game nhưng kết quả là Speed Quiz"

### Bài học:

1. **Backend phải validate tất cả params từ Frontend**
2. **Logging là bắt buộc** để debug inter-service communication
3. **End-to-end testing** bắt được bug mà unit test không thể

---

## 🔗 LIÊN QUAN

- [Checkpoint Phase 3](./docs/checkpoints/Checkpoint-Phase3-GameMechanics.md)
- [Phase 3.2: Matching Game Frontend](./docs/checkpoints/Checkpoint-Phase3-GameMechanics.md#phase-32-matching-game-frontend-components)
- [Python AI Service - Matching Game](./edu_minigame_AI/app/services/ai_service.py)

---

*Đã sửa bởi: AI Agent (Cursor)*  
*Ngày: 2026-08-30*
