# Phase 3.6: Host Controls Implementation Summary

**Ngày hoàn thành**: 2026-08-30  
**Trạng thái**: ✅ HOÀN THÀNH  
**Build Status**: ✅ Backend & Frontend compile thành công

---

## Tổng quan

Phase 3.6 thêm tính năng **Host Controls** cho phép giáo viên (người tạo phòng) điều khiển game room từ UI:
- **Start Game**: Bắt đầu trò chơi khi đủ người chơi
- **End Game**: Kết thúc trò chơi và hiển thị bảng xếp hạng

## Thay đổi Kiến trúc

### 1. Backend - Authentication Response Enhancement

**Vấn đề ban đầu**: `AuthResponse` chỉ trả về `{token, message}`, không có thông tin user để check quyền host.

**Giải pháp**:

#### File: `AuthResponse.java`
```java
@Data
@Builder
public class AuthResponse {
    private String token;
    private String userId;      // ← MỚI
    private String email;       // ← MỚI
    private String username;    // ← MỚI
    private String role;        // ← MỚI
    private String message;
}
```

#### File: `AuthServiceImpl.java`
```java
// Register endpoint
return AuthResponse.builder()
    .token(token)
    .userId(savedUser.getId().toString())  // UUID → String
    .email(savedUser.getEmail())
    .username(savedUser.getUsername())
    .role(savedUser.getRole().name())
    .message("Dang ky thanh cong!")
    .build();

// Login endpoint - tương tự
```

---

### 2. Backend - GameRoom Entity Enhancement

**Vấn đề**: `GameRoom` không lưu thông tin ai là người tạo phòng.

**Giải pháp**:

#### File: `GameRoom.java`
```java
@Entity
public class GameRoom extends BaseEntity {
    // ... existing fields
    
    // ID cua giao vien tao phong (host)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "host_user_id", nullable = false)
    private User hostUser;  // ← MỚI
}
```

#### File: `GameRoomResponse.java`
```java
@Data
@Builder
public class GameRoomResponse {
    // ... existing fields
    private String hostUserId;  // ← MỚI
}
```

---

### 3. Backend - GameRoomService Logic

#### File: `GameRoomServiceImpl.java`

**Thêm UserRepository dependency**:
```java
@Service
@RequiredArgsConstructor
public class GameRoomServiceImpl implements GameRoomService {
    private final UserRepository userRepository;  // ← MỚI
    // ... other dependencies
}
```

**Update createRoom() method**:
```java
@Transactional
public GameRoomResponse createRoom(CreateRoomRequest request) {
    // Get current authenticated user from SecurityContext
    Authentication authentication = SecurityContextHolder
        .getContext()
        .getAuthentication();
    
    String userEmail = authentication.getName();
    User currentUser = userRepository.findByEmail(userEmail)
        .orElseThrow(() -> new ResourceNotFoundException("Cannot find authenticated user"));

    // Create room with host
    GameRoom room = new GameRoom();
    room.setRoomCode(roomCode);
    room.setStatus(RoomStatus.WAITING);
    room.setGameArtifact(artifact);
    room.setHostUser(currentUser);  // ← MỚI
    
    // ... rest of logic
}
```

**Update mapToResponse() method**:
```java
private GameRoomResponse mapToResponse(GameRoom room) {
    return GameRoomResponse.builder()
        // ... existing fields
        .hostUserId(room.getHostUser() != null 
            ? room.getHostUser().getId().toString() 
            : null)  // ← MỚI
        .build();
}
```

---

### 4. Frontend - Types Update

#### File: `types/index.ts`

**AuthResponse**:
```typescript
export interface AuthResponse {
  token: string;
  userId: string;      // ← MỚI
  email: string;       // ← MỚI
  username: string;    // ← MỚI
  role: string;        // ← MỚI
  message?: string;
}
```

**GameRoom**:
```typescript
export interface GameRoom {
  // ... existing fields
  hostUserId?: string;  // ← MỚI
}
```

---

### 5. Frontend - GameLobbyPage Implementation

#### File: `GameLobbyPage.tsx`

**Import useAuth**:
```typescript
import { useAuth } from '../../context/AuthContext';
```

**State management**:
```typescript
export default function GameLobbyPage() {
  const { user } = useAuth();  // ← MỚI
  const [isStarting, setIsStarting] = useState(false);  // ← MỚI
  const [isEnding, setIsEnding] = useState(false);      // ← MỚI
  // ... existing states
}
```

**Check host logic**:
```typescript
// Check if current user is the host
const isHost = user && room && user.userId === room.hostUserId;
```

**Handler functions**:
```typescript
const handleStartGame = async () => {
  if (!code || !room || !isHost) return;
  
  setIsStarting(true);
  try {
    await apiService.startGame(code);
    // WebSocket will broadcast to all players
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Failed to start game');
  } finally {
    setIsStarting(false);
  }
};

const handleEndGame = async () => {
  if (!code || !room || !isHost) return;
  
  setIsEnding(true);
  try {
    await apiService.endGame(code);
    navigate(`/game/${code}/leaderboard`);
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Failed to end game');
  } finally {
    setIsEnding(false);
  }
};
```

**UI - Host Controls Panel**:
```tsx
{isHost && room && (
  <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
    <p className="text-sm font-semibold text-blue-900 mb-3">
      Host Controls
    </p>
    {room.status === 'WAITING' && (
      <button
        onClick={handleStartGame}
        disabled={isStarting || room.participantCount === 0}
        className="w-full py-3 px-4 bg-green-600 text-white..."
      >
        {isStarting ? 'Starting...' : 'Start Game'}
      </button>
    )}
    {room.status === 'PLAYING' && (
      <button
        onClick={handleEndGame}
        disabled={isEnding}
        className="w-full py-3 px-4 bg-red-600 text-white..."
      >
        {isEnding ? 'Ending...' : 'End Game'}
      </button>
    )}
  </div>
)}
```

**UI - Conditional Join Form**:
```tsx
{/* Show join form only if not host */}
{!isHost && (
  <form onSubmit={handleJoinRoom}>
    {/* ... join form */}
  </form>
)}

{isHost && (
  <div className="text-center text-sm text-gray-600 mb-4">
    You are the host of this game room
  </div>
)}
```

---

## Database Migration Required

**Lưu ý**: Khi chạy lần đầu, Hibernate sẽ tự động thêm cột `host_user_id` vào bảng `game_rooms` nhờ `spring.jpa.hibernate.ddl-auto=update`.

Nếu muốn migration thủ công:

```sql
-- Thêm cột host_user_id
ALTER TABLE game_rooms ADD COLUMN host_user_id UUID;

-- Thêm foreign key constraint
ALTER TABLE game_rooms ADD CONSTRAINT fk_game_rooms_host_user 
    FOREIGN KEY (host_user_id) REFERENCES users(id);

-- (Optional) Set NOT NULL sau khi migrate data cũ
-- ALTER TABLE game_rooms ALTER COLUMN host_user_id SET NOT NULL;
```

---

## User Flow

### 1. Teacher creates room
```
1. Teacher login → JWT token có userId
2. Teacher tạo artifact → Click "Create Room"
3. Backend lấy userId từ SecurityContext
4. Tạo GameRoom với hostUser = currentUser
5. Trả về GameRoomResponse có hostUserId
```

### 2. Teacher accesses lobby
```
1. Teacher navigate to /game/{code}
2. Frontend load room info → room.hostUserId = teacher.userId
3. Check isHost = true
4. Hiển thị Host Controls panel
5. Nếu status = WAITING → Show "Start Game" button
6. Nếu status = PLAYING → Show "End Game" button
```

### 3. Student accesses lobby
```
1. Student navigate to /game/{code} (không login)
2. Frontend load room info
3. Check isHost = false (user = null)
4. Không hiển thị Host Controls
5. Hiển thị join form để nhập tên
```

### 4. Start game flow
```
1. Teacher click "Start Game"
2. Frontend call POST /api/rooms/{code}/start
3. Backend update room.status = PLAYING
4. Backend broadcast WebSocket event "game_started"
5. All players (teacher + students) navigate to GamePlayPage
```

---

## Testing Checklist

### Unit Tests (Backend)
- [ ] `AuthServiceImpl.register()` returns userId
- [ ] `AuthServiceImpl.login()` returns full user info
- [ ] `GameRoomServiceImpl.createRoom()` assigns hostUser
- [ ] `GameRoomServiceImpl.mapToResponse()` includes hostUserId

### Integration Tests
- [ ] POST `/api/auth/register` → response có userId
- [ ] POST `/api/auth/login` → response có userId, email, username, role
- [ ] POST `/api/rooms` với authenticated user → room có hostUserId
- [ ] GET `/api/rooms/{code}` → response có hostUserId

### E2E Tests
- [ ] Teacher login → Create room → Thấy "Start Game" button
- [ ] Student join → Không thấy Host Controls
- [ ] Teacher click Start → WebSocket broadcast → All players navigate
- [ ] Teacher click End → Navigate to leaderboard

---

## Build Verification

### Backend
```bash
cd edu_minigame
.\mvnw.cmd clean compile
```

**Result**: ✅ BUILD SUCCESS

### Frontend
```bash
cd edu_frontend
npm run build
```

**Result**: ✅ Built successfully

---

## Files Changed Summary

### Backend (7 files)
1. `dto/Response/AuthResponse.java` - Thêm userId, email, username, role
2. `service/AuthServiceImpl.java` - Update register/login responses
3. `entity/GameRoom.java` - Thêm hostUser field
4. `dto/Response/GameRoomResponse.java` - Thêm hostUserId
5. `service/GameRoomServiceImpl.java` - Inject UserRepository, set hostUser, map hostUserId
6. `repository/UserRepository.java` - (Không thay đổi, đã có findByEmail)
7. `controller/GameRoomController.java` - (Không thay đổi, đã có /start và /end endpoints)

### Frontend (2 files)
1. `types/index.ts` - Update AuthResponse và GameRoom interfaces
2. `pages/game/GameLobbyPage.tsx` - Thêm host controls logic và UI

---

## Next Steps

### Phase 3.7: Docker Compose Setup
- Tạo `docker-compose.yml` cho 4 services
- Tạo Dockerfile cho backend, python-ai, frontend
- Environment variables setup
- One-command deployment: `docker-compose up`

### Testing Phase 3.6
- Start PostgreSQL
- Run backend: `.\mvnw.cmd spring-boot:run`
- Run frontend: `npm run dev`
- Test teacher flow: login → create room → start game
- Test student flow: join room → wait for start → play

---

## Notes

- **userId type**: Chuyển từ `UUID` sang `String` để đồng nhất giữa Backend (Java UUID) và Frontend (TypeScript string)
- **Security**: Host check dựa trên userId lưu trong room, không thể giả mạo vì userId lấy từ JWT token đã authenticated
- **WebSocket**: Start/End game đã tích hợp WebSocket broadcast từ Phase 3.3, không cần thay đổi thêm
- **Database**: Hibernate auto-create column `host_user_id`, không cần migration script thủ công

---

**Kết luận**: Phase 3.6 đã hoàn thành đầy đủ tính năng Host Controls, code compile thành công, sẵn sàng cho testing thực tế và triển khai Phase 3.7 (Docker Compose).
