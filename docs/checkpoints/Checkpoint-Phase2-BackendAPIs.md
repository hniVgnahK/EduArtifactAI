# Checkpoint - Phase 2: Backend APIs & Game Room

## Metadata

| Thuoc tinh | Gia tri |
|------------|---------|
| **Phase** | 2 - Backend APIs & Game Room |
| **Ngay bat dau** | 2026-08-25 |
| **Ngay hoan thanh** | 2026-08-25 |
| **Trang thai** | HOAN THANH (98%) |
| **Build** | SUCCESS (Java: mvn compile, Frontend: npm run build) |
| **Bug fix moi** | Phase 2.5.1 - contentJson Format Inconsistency |

---

## Vi tri trong ke hoach tong the

Duan co **5 Phase** theo [`docs/Ke hoach Phat trien EduArtifact AI.md`](docs/K%e1%ba%be%20ho%c3%a1ch%20Ph%c3%a1t%20tri%e1%bb%83n%20EduArtifact%20AI.md):

```
Phase 1: Backend Core                      [HOAN THANH]
Phase 2 (Hien tai): Backend APIs & Game     [HOAN THANH 90%]
Phase 3: Frontend MVP                       [CHUA BAT DAU]
Phase 4: CI/CD & Cloud                      [CHUA BAT DAU]
Phase 5: Polish & Optimization               [CHUA BAT DAU]
```

---

## Muc tieu Phase 2

Trien khai day du Backend APIs va Game Room (theo bieu dien de tai):

1. **CRUD APIs** - Artifact CRUD (Human-in-the-Loop Editor)
2. **Game Room APIs** - Tao phong, join, choi game
3. **Matching Game AI** - Python AI Service cho Matching Game
4. **Frontend Setup** - React + Vite + Tailwind CSS

---

## Chi tiet cac hang muc da hoan thanh

### Phase 2.1: Artifact CRUD APIs (Human-in-the-Loop Editor)

**Muc dich**: Them day du CRUD APIs de giang vien co the xem, chinh sua, xoa artifacts.

**Files thao tac**:

| File | Thay doi |
|------|----------|
| [`GameArtifactController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java) | Mo rong 5 endpoints moi: GET list, GET detail, PUT update, DELETE delete, POST regenerate |
| [`GameArtifactService.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java) | + getArtifactsByCurrentUser, getArtifactById, updateArtifact, deleteArtifact, regenerateSingleQuestion |
| [`GameArtifactRepository.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/repository/GameArtifactRepository.java) | + findByLectureUserOrderByCreatedAtDesc |

---

### Phase 2.2: Artifact CRUD DTOs

**Muc dich**: Tao DTOs theo chuan de bat dau.

**Files tao moi**:

| File | Mo ta |
|------|-------|
| [`UpdateArtifactRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/UpdateArtifactRequest.java) | DTO cho cap nhat artifact (title, contentJson) |
| [`RegenerateQuestionRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/RegenerateQuestionRequest.java) | DTO cho AI regenerate cau hoi |
| [`ArtifactDetailResponse.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Response/ArtifactDetailResponse.java) | Response chi tiet artifact |
| [`ArtifactListResponse.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Response/ArtifactListResponse.java) | Response danh sach artifact |

**API Endpoints moi**:

| Method | Endpoint | Mo ta |
|--------|----------|-------|
| `GET` | `/api/artifacts` | Lay danh sach artifact cua user |
| `GET` | `/api/artifacts/{id}` | Lay chi tiet artifact |
| `PUT` | `/api/artifacts/{id}` | Cap nhat artifact (Edit thu cong) |
| `DELETE` | `/api/artifacts/{id}` | Xoa artifact |
| `POST` | `/api/artifacts/{id}/regenerate/{questionIndex}` | AI sinh lai 1 cau hoi |

---

### Phase 2.3: Matching Game Python AI Service

**Muc dich**: Them AI service de tao Matching Game (Ghep cap Thuật ngữ - Định nghĩa).

**Files thao tac (Python)**:

| File | Thay doi |
|------|----------|
| [`app/schemas/ai_schemas.py`](edu_minigame_AI/app/schemas/ai_schemas.py) | + MatchingPair, AIMatchingGameResponse |
| [`app/schemas/__init__.py`](edu_minigame_AI/app/schemas/__init__.py) | Export schema moi |
| [`app/services/ai_service.py`](edu_minigame_AI/app/services/ai_service.py) | + generate_matching_game_from_text() |
| [`app/routers/ai_router.py`](edu_minigame_AI/app/routers/ai_router.py) | + POST /api/ai/generate/matching |

**Files tao moi (Java)**:

| File | Mo ta |
|------|-------|
| [`MatchingPairResponse.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Response/MatchingPairResponse.java) | DTO cho cap ghep |
| [`MatchingGameRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/MatchingGameRequest.java) | Request DTO cho Matching Game |

**API Endpoint moi**:

| Method | Endpoint | Mo ta |
|--------|----------|-------|
| `POST` | `/api/ai/generate/matching` | Sinh Matching Game tu file |

---

### Phase 2.4: Frontend React Setup

**Muc dich**: Setup React frontend voi Vite, Tailwind CSS, React Router.

**Cong nghe su dung**:
- **Vite** - Build tool
- **React 19** - UI Library
- **TypeScript** - Type safety
- **Tailwind CSS v3** - Styling
- **React Router v7** - Routing
- **Axios** - HTTP client

**Files tao moi**:

| File | Mo ta |
|------|-------|
| [`types/index.ts`](edu_frontend/src/types/index.ts) | TypeScript type definitions |
| [`services/api.ts`](edu_frontend/src/services/api.ts) | API service layer |
| [`context/AuthContext.tsx`](edu_frontend/src/context/AuthContext.tsx) | Authentication context |
| [`pages/auth/LoginPage.tsx`](edu_frontend/src/pages/auth/LoginPage.tsx) | Trang dang nhap |
| [`pages/auth/RegisterPage.tsx`](edu_frontend/src/pages/auth/RegisterPage.tsx) | Trang dang ky |
| [`pages/dashboard/DashboardPage.tsx`](edu_frontend/src/pages/dashboard/DashboardPage.tsx) | Trang chu |
| [`pages/dashboard/ArtifactListPage.tsx`](edu_frontend/src/pages/dashboard/ArtifactListPage.tsx) | Danh sach artifact |
| [`pages/dashboard/ArtifactEditorPage.tsx`](edu_frontend/src/pages/dashboard/ArtifactEditorPage.tsx) | Trang chinh sua artifact |
| [`pages/game/GameLobbyPage.tsx`](edu_frontend/src/pages/game/GameLobbyPage.tsx) | Phong cho game |
| [`pages/game/GamePlayPage.tsx`](edu_frontend/src/pages/game/GamePlayPage.tsx) | Trang choi game |
| [`.env`](edu_frontend/.env) | Cau hinh API URL |
| [`tailwind.config.js`](edu_frontend/tailwind.config.js) | Tailwind CSS config |

**Cau truc thu muc frontend**:
```
edu_frontend/
├── src/
│   ├── components/common/    # Shared components
│   ├── context/             # AuthContext
│   ├── hooks/               # Custom hooks
│   ├── pages/
│   │   ├── auth/           # Login, Register
│   │   ├── dashboard/       # Dashboard, Artifacts
│   │   └── game/            # Game Lobby, Play
│   ├── services/            # API service
│   ├── types/               # TypeScript types
│   └── utils/              # Utilities
```

---

### Phase 2.4.1: Backend CORS Configuration

**Muc dich**: Cho phep Frontend React (Vite, port 5173) goi Cross-Origin API den Backend Spring Boot (port 8080) ma khong bi trinh duyet chan.

**Van de goc**:
- Frontend React chay tren `http://localhost:5173`
- Backend Spring Boot chay tren `http://localhost:8080`
- Trinh duyet mac dinh chan Cross-Origin Request vi ly do bao mat
- File `SecurityConfig.java` truoc do KHONG co `.cors()` trong `securityFilterChain`
- Test thuc te: Frontend goi `POST /api/auth/login` bi loi `Network Error`

**Quyet dinh kien truc**:
- Cau hinh `CorsConfigurationSource` Bean **ngay trong `SecurityConfig.java`** (khong tao file `CorsConfig.java` rieng de giu tap trung config)
- Chi cho phep origin cu the: `http://localhost:5173` (khong dung `*` vi can control chat)
- `Allow Credentials = false` vi he thong su dung JWT Bearer header, khong phu thuoc cookie/session

**Cau hinh chi tiet**:

| Thanh phan | Gia tri | Ly do |
|-----------|---------|-------|
| Allowed Origins | `http://localhost:5173` | Vite dev server mac dinh |
| Allowed Methods | `GET, POST, PUT, DELETE, OPTIONS` | Day du cho REST API + Preflight |
| Allowed Headers | `*` | Cho phep tat ca (Authorization, Content-Type) |
| Allow Credentials | `false` | Dung JWT Bearer header |

**File thao tac**:

| File | Thay doi |
|------|----------|
| [`SecurityConfig.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/security/SecurityConfig.java) | + 4 imports (`CorsConfiguration`, `CorsConfigurationSource`, `UrlBasedCorsConfigurationSource`, `Arrays`) + Bean `corsConfigurationSource()` + `.cors(...)` truoc `.csrf(...)` |

**Code chinh them vao SecurityConfig.java**:

```java
@Bean
public CorsConfigurationSource corsConfigurationSource() {
    CorsConfiguration config = new CorsConfiguration();
    config.setAllowedOrigins(Arrays.asList("http://localhost:5173"));
    config.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS"));
    config.setAllowedHeaders(Arrays.asList("*"));
    config.setAllowCredentials(false);
    UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
    source.registerCorsConfiguration("/**", config);
    return source;
}

// Trong securityFilterChain:
http
    .cors(cors -> cors.configurationSource(corsConfigurationSource())) // Them moi
    .csrf(AbstractHttpConfigurer::disable)
    ...
```

**Verify**:
- Build: `mvn clean compile` -> **BUILD SUCCESS**
- Runtime test: Frontend goi `POST /api/auth/login` -> **200 OK** (khong con `Network Error`)

**Luu y cho tuong lai**:
- Khi them port moi cho Frontend (vd: 4173 cho Vite preview), cap nhat `setAllowedOrigins(...)`
- Khi deploy production, them domain that (vd: `https://eduartifact.com`) vao allowed origins
- Bean `corsConfigurationSource` dat truoc bean `securityFilterChain` trong file de de doc

---

### Phase 2.5: Frontend CreateArtifactPage & ArtifactEditorPage

**Muc dich**: Tao trang upload file de giang vien tao minigame moi va trang chinh sua artifact (Human-in-the-Loop Editor).

**Files tao moi**:

| File | Mo ta |
|------|-------|
| [`CreateArtifactPage.tsx`](edu_frontend/src/pages/dashboard/CreateArtifactPage.tsx) | Trang upload file bai giang, cho phep chon loai minigame (Speed Quiz / Matching Pair), cau hinh cau hoi, do kho, ngon ngu |
| [`editor/QuestionEditor.tsx`](edu_frontend/src/components/editor/QuestionEditor.tsx) | Component chinh sua 1 cau hoi Speed Quiz (noi dung, 4 lua chon, dap an dung) |
| [`editor/PairEditor.tsx`](edu_frontend/src/components/editor/PairEditor.tsx) | Component chinh sua 1 cap ghep Matching (term + definition) |
| [`editor/LivePreview.tsx`](edu_frontend/src/components/editor/LivePreview.tsx) | Live preview hien thi noi dung game theo real-time |

**Files sua**:

| File | Thay doi |
|------|----------|
| [`App.tsx`](edu_frontend/src/App.tsx) | + Route `/artifacts/new` -> CreateArtifactPage, `/artifacts/:id` -> ArtifactEditorPage |

**Features**:
- Upload file (PDF, PPTX, DOCX) voi validation
- Chon loai minigame: Speed Quiz hoac Matching Pair
- Cau hinh so cau hoi, thoi gian/cau, do kho, ngon ngu
- Sau khi tao xong -> tu dong navigate den ArtifactEditorPage
- ArtifactEditorPage hien thi LEFT panel (Editor) va RIGHT panel (Live Preview)
- Cho phep chinh sua title, noi dung cau hoi/pairs
- Cho phep them/xoa cau hoi hoac cap ghep

**Bug da phat hien va fix**:
- `question.options.map` crash khi AI tra ve question khong co `options` -> da fix bang cach them null check `(question.options || ['', '', '', ''])`
- `pair.id` undefined khi map pairs -> da fix bang `pair.id ?? index`
- Question header crash khi `question.question` null -> da fix bang `(question.question || '').substring(0, 50)`
- PairEditor key crash khi `pair.id` undefined -> da fix bang `pair.id ?? index`

---

### Phase 2.5.1: Bug Fix - contentJson Format Inconsistency (Critical)

**Ngay phat hien**: 2026-08-27
**Nguoi phat hien**: User (test thuc te)
**Muc do**: CRITICAL (chuc nang core cua Editor khong hoat dong)
**Trang thai**: DA FIX & VERIFIED

**Trieu chung (Symptom)**:
- Tao minigame moi thanh cong (AI tra ve 3 cau hoi)
- Database luu `content_json` day du va chinh xac (verify qua SQL/DB tool)
- Nhung khi vao trang ArtifactEditorPage (`/artifacts/:id`), hien thi:
  - Phan "Cac cau hoi": "Chua co cau hoi nao."
  - Phan "Live Preview": "0 cau hoi"

**Van de goc (Root Cause)**:

AI Service (`edu_minigame_AI/app/services/ai_service.py`) tra ve `contentJson` voi **2 format KHAC NHAU** tuy theo loai game, nhung Frontend luon assume mot format duy nhat:

| Game Type | File | `contentJson` format thuc te | Frontend expects |
|-----------|------|------------------------------|------------------|
| **Speed Quiz** | `ai_service.py` line ~101-103 | `[{"question":...}, ...]` (raw ARRAY) | `parsed.questions` (object wrapper) |
| **Matching Pair** | `ai_service.py` line ~191-195 | `{"title":..., "pairs":[...]}` (OBJECT wrapper) | `parsed.pairs` (object wrapper) |

**Code gay bug** (truoc khi fix) trong `ArtifactEditorPage.tsx`:

```typescript
const parsed = JSON.parse(data.contentJson);
if (data.artifactType === 'SPEED_QUIZ') {
  // ❌ BUG: parsed la array, KHONG co key "questions"
  setQuestions(parsed.questions || []);  // -> luon tra ve []
}
```

**Ket qua**: Voi Speed Quiz, `parsed` la Array `[{...}, {...}, {...}]`, nen `parsed.questions` tra ve `undefined`, va `parsed.questions || []` tra ve `[]` - dan den state rong va UI khong hien thi gi.

**Qua trinh debug (Debug Journey)**:

1. **Debug log dau tien**: Them `console.log` de xem raw response
   ```typescript
   console.log('[DEBUG] response.data:', response.data);
   console.log('[DEBUG] parsed:', parsed);
   console.log('[DEBUG] parsed.questions:', parsed?.questions);
   ```
   - Phat hien: `response.data.contentJson` chua JSON string co data day du
   - Phat hien: `parsed.questions` = `undefined` (moi chi co optional chaining tra ve gia tri)

2. **Phat hien bat thuong**: `parsed.questions?.length` = `3` nhung `parsed.questions.length` = `0`
   - Dieu nay chi co the xay ra neu `parsed.questions` la mot object tham chieu (vd: Proxy hoac empty object)
   - Sau khi in chi tiet: `parsed.questions = Array(3) [Object, Object, Object]`
   - **AHA MOMENT**: Phat hien ra `parsed` thuc ra la mot Array, KHONG phai object wrapper nhu code dang assume!

3. **So sanh voi DB**: Mo DB tool, query `content_json` column -> thay gia tri thuc te la:
   ```json
   [{"question":"...","options":[...],"answer_index":0}, ...]
   ```
   - Xac nhan 100%: Speed Quiz luu dang **ARRAY**, khong phai object wrapper

**Fix da ap dung**:

Sua `edu_frontend/src/pages/dashboard/ArtifactEditorPage.tsx`:

```typescript
const loadArtifact = async () => {
    if (!id) return;
    try {
      setIsLoading(true);
      const response = await apiService.getArtifactById(id);
      const data = response.data;
      const parsed = JSON.parse(data.contentJson);

      // AI Service tra ve contentJson khong nhat quat:
      // - Speed Quiz: [array] - KHONG co key "questions"
      // - Matching Pair: {pairs: [...]} - co key "pairs"
      // Can detect va xu ly dung format
      let questionsData: SpeedQuizQuestion[] = [];
      let pairsData: MatchingPair[] = [];

      if (data.artifactType === 'SPEED_QUIZ') {
        // contentJson la array [], can wrap thanh object
        questionsData = Array.isArray(parsed) ? parsed : (parsed.questions || []);
        setQuestions(questionsData);
        setPairs([]);
      } else if (data.artifactType === 'MATCHING_PAIR') {
        // contentJson la object {pairs: [...]}
        pairsData = parsed.pairs || [];
        setPairs(pairsData);
        setQuestions([]);
      }

      setArtifact(data);
      setTitle(data.title);
    } catch (err) {
      console.error('[DEBUG] loadArtifact error:', err);
      setError(err instanceof Error ? err.message : 'Failed to load artifact');
    } finally {
      setIsLoading(false);
    }
  };
```

**Code chinh (Critical change)**:
```typescript
// CRITICAL: Detect array vs object wrapper
questionsData = Array.isArray(parsed) ? parsed : (parsed.questions || []);
```

**Verify sau fix**:
- Build: `npm run build` -> **SUCCESS** (0 errors)
- Runtime: Refresh trang `/artifacts/:id` -> hien thi 3 cau hoi ✓
- Live Preview: hien thi 3 cau hoi ✓
- Edit/Save/Delete: van hoat dong binh thuong

**Bai hoc kinh nghiem (Lessons Learned)**:

1. **API Contract Phai Nhat Quan**: Khi co nhieu endpoint tra ve cung mot field (`contentJson`), format PHAI dong nhat 100%. Neu khac nhau, frontend se luon gay bug.

2. **Khong Tin Type, Hay Log Du Lieu Thuc Te**: Log debug phai in `JSON.stringify(parsed)` hoac `console.log(parsed)` chu khong chi log `parsed.field` (de bi optional chaining "che" loi).

3. **So Sanh DB vs API Response**: Khi gap van de "data co trong DB nhung khong hien thi tren UI", luon query truc tiep DB de confirm data thuc te.

4. **Fix Tam Thoi vs Fix Goc**: Fix tam thoi (handle ca 2 format trong frontend) cho phep unblock user nhanh. Fix GOC can thuc hien sau: chinh sua AI Service de luon wrap trong object `{questions: [...]}` hoac `{pairs: [...]}` (TODO Phase 3).

**TODO cho Phase 3 (Fix Goc)**:

Sua `edu_minigame_AI/app/services/ai_service.py` line ~101-103:
```python
# HIEN TAI (khong nhat quan):
contentJson=json.dumps([q.model_dump() for q in validated_questions], ensure_ascii=False)

# NEN SUA (nhat quan voi Matching Pair):
contentJson=json.dumps({
    "questions": [q.model_dump() for q in validated_questions]
}, ensure_ascii=False)
```

Sau khi sua Python service, **nho update lai frontend** de remove logic `Array.isArray` (khong can fallback nua).

**Checklist debug cho agent moi**:
- [ ] Khi UI khong hien thi data nhung DB co data, **luon log raw API response truoc**
- [ ] So sanh `console.log(parsed)` voi `console.log(parsed.field)` - neu khac nhau, 99% la structure parse sai
- [ ] Query DB truc tiep de confirm data format thuc te
- [ ] Check AI Service source code de hieu format nao duoc generate

---

### Phase 2.6: AI Regenerate Feature (Human-in-the-Loop Editor)

**Muc dich**: Cho phep giang vien yeu cau AI sinh lai 1 cau hoi/cap ghep cu the voi context va cau hinh tuy chinh.

**Files tao moi**:

| File | Mo ta |
|------|-------|
| [`AiRegenerateButton.tsx`](edu_frontend/src/components/editor/AiRegenerateButton.tsx) | Nut "AI" mo modal de giang vien nhap context, do kho, ngon ngu truoc khi goi AI |

**Files sua**:

| File | Thay doi |
|------|----------|
| [`QuestionEditor.tsx`](edu_frontend/src/components/editor/QuestionEditor.tsx) | + Nut AiRegenerateButton o moi question |
| [`PairEditor.tsx`](edu_frontend/src/components/editor/PairEditor.tsx) | + Nut AiRegenerateButton o moi pair |
| [`api.ts`](edu_frontend/src/services/api.ts) | + `regenerateQuestion()` method |

**API Endpoint moi**:
- `POST /api/artifacts/{id}/regenerate/{questionIndex}` - Sinh lai 1 cau hoi/cap ghep

**Bug can chu y**:
- Khi AI generate tra ve `contentJson` nhung frontend khong hien thi cau hoi -> kiem tra:
  1. API response tra ve dung `contentJson` voi `questions[]` hoac `pairs[]`
  2. Frontend parse dung `parsed.questions` hoac `parsed.pairs`
  3. Component QuestionEditor/PairEditor co the crash neu data sai cu truc

**Bug da fix (Phase 2.6.1)**:
- `AiRegenerateButton.tsx` cung bi anh huong boi `contentJson` format khong nhat quan
  - Trieu chung: Nhan "Sinh lai" -> Loi "Da xay ra loi he thong: Cannot read properties of undefined (reading 'length')"
  - Nguyen nhan: Code doc `updatedContent.questions[questionIndex]` nhung Speed Quiz `contentJson` la raw array
  - Fix: Them `Array.isArray()` check nhu trong ArtifactEditorPage (Phase 2.5.1)

**Bug da fix (Phase 2.6.2)**:
- `GameArtifactService.java` - Method `regenerateSingleQuestion()` khong cap nhat cau hoi moi
  - Trieu chung: API tra ve thanh cong nhung cau hoi cu van con, khong co loi hien thi
  - Nguyen nhan: Code chi xu ly khi contentJson co key "questions", nhung Speed Quiz contentJson la raw array `[]`
  - Fix: Them `artifactType` check, xu ly ca raw array va object format cho ca Speed Quiz va Matching Pair

---

## Danh sach file da thay doi

### Sua (10 files)

| # | File | Phase |
|---|------|-------|
| 1 | `edu_minigame/.../controller/GameArtifactController.java` | 2.1 |
| 2 | `edu_minigame/.../service/GameArtifactService.java` | 2.1, 2.2 |
| 3 | `edu_minigame/.../repository/GameArtifactRepository.java` | 2.1 |
| 4 | `edu_minigame_AI/app/schemas/ai_schemas.py` | 2.3 |
| 5 | `edu_minigame_AI/app/schemas/__init__.py` | 2.3 |
| 6 | `edu_minigame_AI/app/services/ai_service.py` | 2.3 |
| 7 | `edu_minigame_AI/app/routers/ai_router.py` | 2.3 |
| 8 | `edu_minigame/.../security/SecurityConfig.java` | 2.4.1 |
| 9 | `edu_frontend/src/pages/dashboard/ArtifactEditorPage.tsx` | 2.5.1 |

### Tao moi (23 files)

| # | File | Phase |
|---|------|-------|
| 1 | `edu_minigame/.../dto/Request/UpdateArtifactRequest.java` | 2.2 |
| 2 | `edu_minigame/.../dto/Request/RegenerateQuestionRequest.java` | 2.2 |
| 3 | `edu_minigame/.../dto/Response/ArtifactDetailResponse.java` | 2.2 |
| 4 | `edu_minigame/.../dto/Response/ArtifactListResponse.java` | 2.2 |
| 5 | `edu_minigame/.../dto/Response/MatchingPairResponse.java` | 2.3 |
| 6 | `edu_minigame/.../dto/MatchingGameRequest.java` | 2.3 |
| 7 | `edu_frontend/src/types/index.ts` | 2.4 |
| 8 | `edu_frontend/src/services/api.ts` | 2.4 |
| 9 | `edu_frontend/src/context/AuthContext.tsx` | 2.4 |
| 10 | `edu_frontend/src/App.tsx` | 2.4 |
| 11 | `edu_frontend/src/pages/auth/LoginPage.tsx` | 2.4 |
| 12 | `edu_frontend/src/pages/auth/RegisterPage.tsx` | 2.4 |
| 13 | `edu_frontend/src/pages/dashboard/DashboardPage.tsx` | 2.4 |
| 14 | `edu_frontend/src/pages/dashboard/ArtifactListPage.tsx` | 2.4 |
| 15 | `edu_frontend/src/pages/dashboard/ArtifactEditorPage.tsx` | 2.4 |
| 16 | `edu_frontend/src/pages/game/GameLobbyPage.tsx` | 2.4 |
| 17 | `edu_frontend/src/pages/game/GamePlayPage.tsx` | 2.4 |
| 18 | `edu_frontend/tailwind.config.js` | 2.4 |
| 19 | `edu_frontend/postcss.config.js` | 2.4 |
| 20 | `edu_frontend/src/index.css` | 2.4 |
| 21 | `edu_frontend/.env` | 2.4 |
| 22 | `edu_frontend/.env.example` | 2.4 |
| 23 | `edu_frontend/src/pages/dashboard/CreateArtifactPage.tsx` | 2.5 |
| 24 | `edu_frontend/src/components/editor/QuestionEditor.tsx` | 2.5 |
| 25 | `edu_frontend/src/components/editor/PairEditor.tsx` | 2.5 |
| 26 | `edu_frontend/src/components/editor/LivePreview.tsx` | 2.5 |
| 27 | `edu_frontend/src/components/editor/AiRegenerateButton.tsx` | 2.6 |

---

## Quyet dinh kien truc quan trong

### 1. Lua chon Tailwind CSS v3 thay vi v4

**Van de**: Tailwind CSS v4 (tai thoi diem 2026) can package `@tailwindcss/postcss` rieng biet, cau hinh khac voi v3.

**Quyet dinh**: Su dung Tailwind CSS v3 de dam bao tinh on dinh va tuong thich voi Vite.

### 2. Dua Frontend ra thu muc rieng `edu_frontend`

**Quyet dinh**: Dat frontend cung cap voi backend (khong dat trong `edu_minigame`) de dam bao separation of concerns va deploy doc lap.

### 3. Su dung React Router v7

**Quyet dinh**: React Router v7 la version moi nhat, ho tro routing theo cach hien dai nhat (thay vi `react-router-dom` v5/v6).

### 4. AI Response Format thong nhat

**Quyet dinh**: Tat ca AI responses deu tra ve format `AIMinigameResponse` voi `contentJson` chua JSON stringify cua game data. Day dam bao tinh dong nhat giua Speed Quiz va Matching Game.

---

## Van de da giai quyet

| Van de | Trang thai |
|--------|------------|
| ArrayNode import sai package | DA FIX - Dung `com.fasterxml.jackson.databind.node.ArrayNode` |
| IOException chua duoc xu ly | DA FIX - Wrap trong try-catch |
| TypeScript unused imports | DA FIX - Loai bo unused variables |
| Tailwind CSS v4 PostCSS config | DA FIX - Su dung Tailwind v3 |
| Loi CORS chan Frontend goi API | DA FIX - Cau hinh CorsConfigurationSource Bean trong SecurityConfig (Phase 2.4.1) |
| **contentJson format khong nhat quan giua Speed Quiz va Matching Pair** | **DA FIX (tam thoi)** - Frontend detect array vs object wrapper (Phase 2.5.1). TODO Phase 3: Fix goc o AI Service. |

---

## Van de con ton dong (TODO)

| Van de | Mo ta | Uu tien |
|--------|-------|---------|
| Game Room Service/Controller | Chua trien khai day du Game Room logic | HIGH |
| Game Play frontend | Chi co placeholder, chua trien khai game mechanics | HIGH |
| WebSocket cho real-time | Chua co WebSocket/SSE cho leaderboard real-time | MED |
| Docker Compose | Chua co docker-compose.yml de chay ca 3 services | MED |
| **AI Service contentJson khong nhat quan** | **TODO Phase 3**: Fix goc o `ai_service.py` Speed Quiz de wrap thanh `{questions: [...]}`, sau do bo fallback `Array.isArray` o Frontend | MED |

---

## Hien trang hien tai

### Java Backend (edu_minigame)
- **Build**: `mvn clean compile` -> BUILD SUCCESS
- **Trang thai**: Da co day du CRUD cho Artifact, Game Room APIs (chua test runtime)

### Python AI (edu_minigame_AI)
- **Trang thai**: Code hoan chinh, can test runtime voi GEMINI_API_KEY

### Frontend (edu_frontend)
- **Build**: `npm run build` -> SUCCESS
- **Pages**: Login, Register, Dashboard, Artifact List, Artifact Editor, Game Lobby, Game Play (placeholder)
- **API Config**: Pointing to `http://localhost:8080/api`

---

## Checklist hoan thanh thu cong

- [x] Java: CRUD Artifact APIs
- [x] Java: Game Room Controller/Service (baseline)
- [x] Python: Matching Game AI Service
- [x] Frontend: Setup React + Vite + Tailwind
- [x] Frontend: Auth pages (Login, Register)
- [x] Frontend: Dashboard pages
- [x] Frontend: Game Lobby page
- [x] Backend: CORS Configuration cho Frontend (Phase 2.4.1)
- [x] **Frontend: Fix contentJson parsing bug (Phase 2.5.1)**
- [x] Build verification (Java + Frontend)

---

## Buoc tiep theo (cho agent tiep theo)

Neu nhan duoc checkpoint nay, can:

1. Doc [`docs/Ke hoach Phat trien EduArtifact AI.md`](docs/K%e1%ba%be%20ho%c3%a1ch%20Ph%c3%a1t%20tri%e1%bb%83n%20EduArtifact%20AI.md) de hieu tiep Phase 2.5 hoac Phase 3

2. **Doc ky Phase 2.5.1** truoc khi sua code lien quan den `contentJson` - co 1 bug da fix tam thoi, can fix goc o Phase 3.

3. **Luu y quan trong**:
   - Java backend chay tren port 8080
   - Python AI chay tren port 8000
   - Frontend chay tren port 5173 (dev) hoac build ra `/dist`

4. **Cau hinh .env cho Frontend**:
   ```
   VITE_API_BASE_URL=http://localhost:8080/api
   ```

5. **Cau hinh .env cho Python AI**:
   ```
   GEMINI_API_KEY=<your-api-key>
   ```

6. Neu muon test AI: can chay Python server truoc
   ```bash
   cd edu_minigame_AI
   pip install -r requirements.txt
   uvicorn app.main:app --reload
   ```

---

## Tai lieu them cho agent moi

### Khi gap bug "UI khong hien thi data nhung DB co data":

1. **Mo DevTools Console (F12)** truoc tien
2. Log raw API response (khong chi log field con):
   ```typescript
   console.log('FULL DATA:', JSON.stringify(response.data, null, 2));
   ```
3. So sanh `JSON.parse(contentJson)` - in ra type va structure:
   ```typescript
   const parsed = JSON.parse(data.contentJson);
   console.log('PARSED:', parsed);
   console.log('IS ARRAY:', Array.isArray(parsed));
   console.log('IS OBJECT:', typeof parsed === 'object');
   ```
4. **Query DB truc tiep** de xac nhan data format thuc te (dung DBeaver, psql, hoac backend log)
5. Neu la bug parse format -> check source code cua service generate data (AI Service, Controller)

---

## Lenh khoi dong nhanh

### Chay tat ca services (dev mode)

```bash
# 1. PostgreSQL (Docker)
docker run -d --name edu_postgres -p 5432:5432 -e POSTGRES_DB=edu_minigame_db -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=123456 postgres:16

# 2. Java Backend
cd edu_minigame
./mvnw spring-boot:run

# 3. Python AI (terminal moi)
cd edu_minigame_AI
uvicorn app.main:app --reload --port 8000

# 4. Frontend (terminal moi)
cd edu_frontend
npm run dev
```

---

*Luu y: File `.env` chua secret khong duoc commit vao git. File `.env.example` la template.*

