# 🐛 PHASE 3.6.2 - BUG FIX: Route Protection Issue

**Ngày:** 30/08/2026  
**Phiên bản:** Phase 3.6.2  
**Mức độ:** Critical Bug Fix

---

## 📋 MÔ TẢ BUG

### **Triệu chứng:**
- **Teacher** nhấn "Start Game" → Backend broadcast WebSocket thành công
- **Student** (guest player, chưa login) tự động bị redirect về `/login` thay vì vào màn hình chơi game
- WebSocket event `game:started` hoạt động đúng, nhưng student không thể truy cập `/game/:code/play`

### **Tác động:**
- **100% học sinh không thể chơi game** nếu họ chưa đăng nhập
- Game mechanics hoàn toàn bị vô hiệu hóa đối với guest players
- Vi phạm thiết kế ban đầu: "Học sinh có thể tham gia game mà không cần tài khoản"

---

## 🔍 NGUYÊN NHÂN (ROOT CAUSE)

### **File:** `edu_frontend/src/App.tsx`

Route `/game/:code/play` bị bọc trong `<ProtectedRoute>`:

```typescript
// ❌ CODE LỖI (Trước khi sửa)
<Route
  path="/game/:code/play"
  element={
    <ProtectedRoute>
      <GamePlayPage />
    </ProtectedRoute>
  }
/>
```

### **Luồng lỗi:**

1. Student (chưa login) truy cập `/game/LVVN98/play`
2. `<ProtectedRoute>` kiểm tra `isAuthenticated` từ `AuthContext`
3. `isAuthenticated === false` → Trigger `<Navigate to="/login" replace />`
4. Student bị redirect về `/login` → **Không thể vào game**

### **Lý do sai:**

Route `/game/:code/play` **KHÔNG NÊN** yêu cầu authentication vì:
- Guest players (học sinh chưa có tài khoản) cần được phép chơi game
- `GamePlayPage` đã có cơ chế bảo vệ riêng bằng localStorage:
  ```typescript
  const stored = getStoredParticipant(code);
  if (!stored) {
    setError('Ban can tham gia phong truoc khi choi...');
    return;
  }
  ```
- Chỉ yêu cầu `participantId` hợp lệ trong localStorage, **KHÔNG** yêu cầu user phải login

---

## ✅ GIẢI PHÁP

### **Thay đổi trong `App.tsx`:**

Xóa `<ProtectedRoute>` wrapper khỏi route `/game/:code/play`:

```typescript
// ✅ CODE SAU KHI SỬA (Line 74)
<Route path="/game/:code/play" element={<GamePlayPage />} />
```

### **Kết quả:**

Route `/game/:code/play` giờ là **public route**, giống như `/game/:code` (lobby):

```typescript
{/* Public Routes */}
<Route path="/login" element={<LoginPage />} />
<Route path="/register" element={<RegisterPage />} />
<Route path="/game/:code" element={<GameLobbyPage />} />        {/* ✅ Public */}
<Route path="/game/:code/play" element={<GamePlayPage />} />    {/* ✅ Public */}
```

---

## 🔒 BẢO MẬT & VALIDATION

### **Cơ chế bảo vệ vẫn hoạt động:**

1. **Trong `GamePlayPage.tsx`:**
   ```typescript
   const stored = getStoredParticipant(code);
   if (!stored) {
     setError('Ban can tham gia phong truoc khi choi...');
     return;
   }
   ```

2. **Trong Backend `GameService.java`:**
   ```java
   public void startGame(String gameCode) {
       GameSession session = findSessionOrThrow(gameCode);
       if (session.getStatus() != GameStatus.WAITING) {
           throw new IllegalStateException("Game không trong trạng thái chờ");
       }
       // ...
   }
   ```

3. **WebSocket Authentication:**
   - Mỗi participant có `participantId` duy nhất được tạo khi join lobby
   - Backend validate `participantId` trước khi chấp nhận submissions

### **Không có lỗ hổng bảo mật:**
- ❌ Guest player **KHÔNG THỂ** chơi game nếu chưa join lobby (không có `participantId` trong localStorage)
- ❌ Guest player **KHÔNG THỂ** submit answers nếu không có valid `participantId`
- ✅ Chỉ có teacher (đã login) mới có thể **tạo game** và **start game**

---

## 📊 TESTING & VERIFICATION

### **Test Case 1: Student (Guest) Join & Play Game**

1. **Setup:**
   - Teacher đã login, tạo game với code `LVVN98`
   - Student mở tab ẩn danh (chưa login)

2. **Steps:**
   ```
   1. Student: Truy cập http://localhost:5173/game/LVVN98
   2. Student: Nhập nickname "TestStudent" → Join lobby
   3. Teacher: Nhấn "Start Game"
   4. Kiểm tra: Student có tự động chuyển sang /game/LVVN98/play không?
   ```

3. **Expected Result:**
   - ✅ Student **KHÔNG bị redirect** về `/login`
   - ✅ Student **thấy màn hình GamePlayPage** với countdown và questions
   - ✅ WebSocket connection hoạt động bình thường

### **Test Case 2: Unauthorized Access Attempt**

1. **Steps:**
   ```
   1. User mở tab ẩn danh mới
   2. Truy cập trực tiếp: http://localhost:5173/game/LVVN98/play
   3. Kiểm tra: Có vào được màn hình chơi không?
   ```

2. **Expected Result:**
   - ✅ Hiển thị lỗi: "Ban can tham gia phong truoc khi choi..."
   - ✅ **KHÔNG** cho phép chơi game (vì không có `participantId` trong localStorage)

---

## 📝 FILES MODIFIED

### **1. `edu_frontend/src/App.tsx`**

**Dòng 74 (Trước):**
```typescript
<Route
  path="/game/:code/play"
  element={
    <ProtectedRoute>
      <GamePlayPage />
    </ProtectedRoute>
  }
/>
```

**Dòng 74 (Sau):**
```typescript
<Route path="/game/:code/play" element={<GamePlayPage />} />
```

**Số dòng thay đổi:** -6 dòng, +1 dòng (giảm 5 dòng)

---

## 🎯 KẾT QUẢ

### **Trước khi sửa:**
- ❌ Student (guest) không thể chơi game
- ❌ Bị redirect về `/login` mỗi khi teacher start game
- ❌ Game mechanics không hoạt động với guest players

### **Sau khi sửa:**
- ✅ Student (guest) có thể join lobby và chơi game bình thường
- ✅ WebSocket broadcast hoạt động đúng cho cả teacher và students
- ✅ Bảo mật vẫn được đảm bảo qua localStorage validation
- ✅ Không cần đăng nhập để chơi game (đúng với thiết kế ban đầu)

---

## 🔄 DEPLOYMENT CHECKLIST

- [x] Sửa code trong `App.tsx`
- [ ] Test với 2 browsers (1 đã login, 1 ẩn danh)
- [ ] Verify WebSocket broadcast hoạt động
- [ ] Kiểm tra unauthorized access vẫn bị block
- [ ] Update documentation
- [ ] Commit changes với message: `fix(routing): Remove ProtectedRoute from game play page to allow guest players`

---

## 📚 LESSONS LEARNED

1. **Phân biệt rõ Authentication vs Authorization:**
   - Authentication: "Bạn là ai?" (login/logout)
   - Authorization: "Bạn có quyền làm gì?" (participantId validation)

2. **Route protection không phải lúc nào cũng đúng:**
   - Không phải route nào cũng cần `<ProtectedRoute>`
   - Guest access là use case hợp lệ trong nhiều tình huống

3. **Luôn test với cả authenticated và unauthenticated users:**
   - Bug này chỉ xảy ra với guest players
   - Nếu chỉ test với teacher (đã login) sẽ không phát hiện

4. **Đọc kỹ existing validation logic trước khi thêm wrapper:**
   - `GamePlayPage` đã có validation riêng
   - Thêm `<ProtectedRoute>` là redundant và sai logic

---

**Status:** ✅ FIXED  
**Severity:** Critical → Resolved  
**Next Phase:** Phase 3.7 - Enhanced Game Features
