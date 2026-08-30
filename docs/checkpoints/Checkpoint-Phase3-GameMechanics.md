# Checkpoint - Phase 3: Game Mechanics & Real-time

## Metadata

| Thuoc tinh | Gia tri |
|------------|---------|
| **Phase** | 3 - Game Mechanics & Real-time |
| **Ngay bat dau** | 2026-08-27 |
| **Trang thai** | DANG TRIEN KHAI |
| **Build** | PENDING |

---

## Vi tri trong ke hoach tong the

```
Phase 1: Backend Core                      [HOAN THANH]
Phase 2: Backend APIs & Game Room          [HOAN THANH]
Phase 3 (Hien tai): Game Mechanics         [DANG TRIEN KHAI]
Phase 4: CI/CD & Cloud                     [CHUA BAT DAU]
Phase 5: Polish & Optimization             [CHUA BAT DAU]
```

---

## Muc tieu Phase 3

Hoan thien game mechanics cho Matching Game, them WebSocket real-time, va fix contentJson format inconsistency.

### Danh sach task

| Task | Mo ta | Trang thai |
|------|-------|------------|
| 3.1 | Fix contentJson Format Inconsistency | HOAN THANH |
| 3.2 | Matching Game Frontend Components | HOAN THANH |
| 3.3 | WebSocket Real-time Infrastructure | HOAN THANH |
| 3.4 | Service Interfaces (Architectural Fix) | HOAN THANH |
| 3.5 | API Enhancement - CreateRoom Config | HOAN THANH |
| 3.6 | Host Controls trong GameLobby | HOAN THANH |
| 3.7 | Docker Compose Setup | CHUA BAT DAU |

**Tien do**: 6/7 tasks da hoan thanh (85.7%)

---

## Chi tiet cac hang muc

### Phase 3.1: Fix contentJson Format Inconsistency

**Trang thai**: HOAN THANH

**Van de**: AI Service tra ve contentJson khong nhat quat:
- Speed Quiz: `[{"question":...}, ...]` (raw array)
- Matching Pair: `{"title":..., "pairs": [...]}` (object wrapper)

**Giai phap**: Wrap Speed Quiz trong object `{questions: [...]}`.

**Files da sua**:
- `edu_minigame_AI/app/services/ai_service.py` - wrap questions
- `edu_frontend/src/pages/dashboard/ArtifactEditorPage.tsx` - remove fallback
- `edu_frontend/src/components/editor/AiRegenerateButton.tsx` - remove fallback

---

### Phase 3.1.1: Bug Fix - AIMinigameResponse Pydantic Validation (CRITICAL)

**Ngay phat hien**: 2026-08-27
**Muc do**: CRITICAL
**Trang thai**: DA FIX

**Trieu chung**:
- Tao minigame moi -> Pydantic validation error
- Error: `Validation error: 1 validation error for AIMinigameResponse...`

**Van de goc (Root Cause)**:

Sau khi wrap Speed Quiz trong `{questions: [...]}`, `AIMinigameResponse.questions` property iterate trực tiếp qua `json.loads(contentJson)`:

```python
# ai_schemas.py line 55
@property
def questions(self) -> List[AIQuestion]:
    return [AIQuestion(**q) for q in json.loads(self.contentJson)]
#                          ^ iterate qua object dict, KHONG phai array!
```

**Giai phap**:

Sua property `questions` de parse dung cau truc `{questions: [...]}`:

```python
@property
def questions(self) -> List[AIQuestion]:
    parsed = json.loads(self.contentJson)
    if isinstance(parsed, list):
        return [AIQuestion(**q) for q in parsed]
    elif isinstance(parsed, dict) and "questions" in parsed:
        return [AIQuestion(**q) for q in parsed["questions"]]
    else:
        return []
```

**Files da sua**:
- `edu_minigame_AI/app/schemas/ai_schemas.py` - sua property questions

---

### Phase 3.1.2: Bug Fix - SpeedQuizGame Khong Hien Thi Cau Hoi

**Ngay phat hien**: 2026-08-27
**Muc do**: CRITICAL
**Trang thai**: DA FIX

**Trieu chung**:
- Tao minigame thanh cong, vao trang ArtifactEditorPage -> hien thi binh thuong
- Nhung khi vao choi game (GamePlayPage -> SpeedQuizGame) -> khong hien thi cau hoi

**Van de goc (Root Cause)**:

Trong `SpeedQuizGame.tsx`, `loadQuestions()` parse contentJson theo format `SpeedQuizGame` interface:

```typescript
// SpeedQuizGame interface:
interface SpeedQuizGame {
  title: string;
  timePerQuestion: number;
  questions: SpeedQuizQuestion[];
}

// loadQuestions():
const parsed: SpeedQuizGame = JSON.parse(data.contentJson);
setQuestions(parsed.questions);  // parsed.questions = undefined vi contentJson chi co {questions: [...]}
```

**Giai phap**:

Sua `loadQuestions()` de handle ca 2 format:

```typescript
const parsed = JSON.parse(data.contentJson);
const questions: SpeedQuizQuestion[] = Array.isArray(parsed)
  ? parsed  // Old format: raw array
  : (parsed.questions || []);  // New format: {questions: [...]}
setQuestions(questions);
```

**Files da sua**:
- `edu_frontend/src/components/game/SpeedQuizGame.tsx` - sua loadQuestions()

---

### Phase 3.2: Matching Game Frontend Components

**Trang thai**: HOAN THANH
**Ngay hoan thanh**: 2026-08-27

**Mo ta**: Tao component MatchingGame.tsx de hoc sinh co the choi tro choi ghep thuat ngu voi dinh nghia.

**Tinh nang**:
- Load pairs tu backend API
- Hien thi Terms va Definitions o 2 cot (shuffled)
- Click term -> click definition de ghep
- Dem nguoc thoi gian (countdown timer)
- Tinh diem: +10 cho moi cap dung
- Hien thi leaderboard khi ket thuc
- Progress bar cho phep da ghep

**Files tao moi**:
- `edu_frontend/src/components/game/MatchingGame.tsx` - Component chinh

**Files sua**:
- `edu_frontend/src/pages/game/GamePlayPage.tsx` - Import va render MatchingGame

**Luong nguoi dung**:

```
1. User vao GamePlayPage
2. Kiem tra artifactType = MATCHING_PAIR
3. Render MatchingGame component
4. Load pairs tu API /api/rooms/{code}/questions
5. Hien thi Terms | Definitions (shuffled)
6. User click term (highlight)
7. User click definition
8. Check match:
   - Dung: +10 diem, hien thi da ghep
   - Sai: highlight error, reset selection
9. Khi het gio hoac gap het -> hien thi leaderboard
```

---

### Phase 3.3: WebSocket Real-time Infrastructure

**Trang thai**: HOAN THANH
**Ngay hoan thanh**: 2026-08-27

**Mo ta**: Trien khai WebSocket infrastructure cho real-time game events.

**Tinh nang**:
- Spring WebSocket endpoint tai `/ws/game`
- Broadcast events theo room
- Real-time notifications cho join/start/end/score

**Files tao moi**:
- `edu_minigame/src/main/java/.../config/WebSocketConfig.java` - Configuration
- `edu_minigame/src/main/java/.../websocket/GameWebSocketHandler.java` - Handler xu ly messages
- `edu_minigame/src/main/java/.../websocket/WebSocketEvent.java` - Event DTO

**Files sua**:
- `edu_minigame/pom.xml` - Them spring-boot-starter-websocket
- `edu_minigame/src/main/java/.../service/GameRoomService.java` - Broadcast notifications

**WebSocket Events**:

| Event | Trigger | Data |
|-------|---------|------|
| `participant_joined` | Student join room | `{participantId, playerName, participantCount}` |
| `participant_left` | Student disconnect | `{sessionId}` |
| `game_started` | Teacher start game | `{roomCode, artifactTitle, artifactType}` |
| `game_ended` | Teacher end game | `{roomCode, leaderboard}` |
| `score_update` | Score change | `{participantId, playerName, score, streak}` |

**Client Message Format**:
```json
{
  "action": "subscribe|unsubscribe|broadcast",
  "roomCode": "ABC123",
  "event": { ... }
}
```

---

### Phase 3.4: Service Interfaces (Architectural Fix)

**Trang thai**: HOAN THANH
**Ngay hoan thanh**: 2026-08-27

**Mo ta**: Refactor Services theo Interface pattern - tuan thu SOLID principles.

**Files tao moi**:
- `edu_minigame/src/main/java/.../service/AuthService.java` - Interface
- `edu_minigame/src/main/java/.../service/GameArtifactService.java` - Interface
- `edu_minigame/src/main/java/.../service/GameRoomService.java` - Interface

**Files doi ten (implementation)**:
- `AuthService.java` -> `AuthServiceImpl.java`
- `GameArtifactService.java` -> `GameArtifactServiceImpl.java`
- `GameRoomService.java` -> `GameRoomServiceImpl.java`

**Cau truc moi**:
```
service/
├── AuthService.java           (interface)
├── AuthServiceImpl.java       (impl @Service)
├── GameArtifactService.java    (interface)
├── GameArtifactServiceImpl.java
├── GameRoomService.java       (interface)
└── GameRoomServiceImpl.java
```

**Loi ich**:
- Controller tiêm qua Interface (loose coupling)
- De test voi mock implementation
- Tuân thu nguyên tắc Dependency Inversion

---

### Phase 3.5: API Enhancement - CreateRoom Config

**Trang thai**: HOAN THANH
**Ngay hoan thanh**: 2026-08-27

**Mo ta**: Them optional config `maxPlayers` va `timeLimitSeconds` cho phong choi.

**Files sua**:
- `edu_minigame/src/main/java/.../dto/Request/CreateRoomRequest.java` - Them maxPlayers, timeLimitSeconds
- `edu_minigame/src/main/java/.../dto/Response/GameRoomResponse.java` - Them response fields
- `edu_minigame/src/main/java/.../entity/GameRoom.java` - Them columns max_players, time_limit_seconds
- `edu_minigame/src/main/java/.../service/GameRoomService.java` - Interface update
- `edu_minigame/src/main/java/.../service/GameRoomServiceImpl.java` - Use new fields
- `edu_minigame/src/main/java/.../controller/GameRoomController.java` - Update createRoom
- `edu_frontend/src/types/index.ts` - Update types
- `edu_frontend/src/services/api.ts` - Already supports new fields

**Database Migration**:
```sql
ALTER TABLE game_rooms ADD COLUMN max_players INT DEFAULT 30;
ALTER TABLE game_rooms ADD COLUMN time_limit_seconds INT DEFAULT 300;
```

**API Request**:
```json
{
  "artifactId": "uuid",
  "maxPlayers": 20,
  "timeLimitSeconds": 180
}
```

---

### Phase 3.6: Host Controls trong GameLobby

**Trang thai**: HOAN THANH
**Ngay hoan thanh**: 2026-08-30

**Mo ta**: Cho phep giao vien (host) dieu khien game room tu UI - Start/End game.

**Tinh nang**:
- Check isHost: So sanh `currentUser.userId` voi `room.hostUserId`
- Hien thi nut "Start Game" khi room status = WAITING
- Hien thi nut "End Game" khi room status = PLAYING
- Chi host moi thay duoc cac nut dieu khien
- Hoc sinh chi thay thong bao "Waiting for game to start..."

**Files da sua**:

| File | Thay doi |
|------|----------|
| `edu_minigame/.../dto/Response/AuthResponse.java` | Them `userId`, `email`, `username`, `role` |
| `edu_minigame/.../service/AuthServiceImpl.java` | Tra ve full user info trong JWT response |
| `edu_minigame/.../entity/GameRoom.java` | Them field `hostUser` (ManyToOne -> User) |
| `edu_minigame/.../dto/Response/GameRoomResponse.java` | Them field `hostUserId` |
| `edu_minigame/.../service/GameRoomServiceImpl.java` | Lay `currentUser` tu SecurityContext, gan vao `room.hostUser` |
| `edu_frontend/src/types/index.ts` | Update `AuthResponse` va `GameRoom` types |
| `edu_frontend/src/pages/game/GameLobbyPage.tsx` | Them logic `isHost`, conditional rendering buttons, handlers |

**Luong nguoi dung**:

```
1. Giao vien login -> Tao room -> Room URL chua hostUserId
2. Giao vien vao /game/{code} -> Frontend check isHost = true
3. Hien thi Host Controls panel voi nut "Start Game"
4. Giao vien click Start -> API POST /rooms/{code}/start
5. Backend broadcast WebSocket event "game_started"
6. Tat ca nguoi choi navigate sang GamePlayPage
7. Giao vien co the click "End Game" de ket thuc tro choi
```

**Database Migration can thuc hien**:

```sql
-- Them cot host_user_id vao bang game_rooms
ALTER TABLE game_rooms ADD COLUMN host_user_id UUID;
ALTER TABLE game_rooms ADD CONSTRAINT fk_game_rooms_host_user 
    FOREIGN KEY (host_user_id) REFERENCES users(id);
```

**Verification**:
- [x] Backend compile thanh cong (`mvn clean compile`)
- [x] Frontend build thanh cong (`npm run build`)
- [ ] Teacher login -> Create room -> See "Start Game" button (CAN TEST THU NGHIEM)
- [ ] Student join -> Khong thay nut Start/End (CAN TEST THU NGHIEM)
- [ ] Click Start -> WebSocket broadcast -> Players navigate (CAN TEST THU NGHIEM)

---

## Hien trang hien tai

### Java Backend (edu_minigame)
- Build: SUCCESS (`mvn compile`)

### Python AI (edu_minigame_AI)
- Build: SUCCESS

### Frontend (edu_frontend)
- Build: SUCCESS (`npm run build`)

---

## Lenh khoi dong nhanh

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
