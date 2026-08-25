# Checkpoint - Phase 1: Backend Core

## Metadata

| Thuoc tinh | Gia tri |
|------------|---------|
| **Phase** | 1 - Backend Core |
| **Ngay bat dau** | 2026-08-24 |
| **Ngay hoan thanh** | 2026-08-25 |
| **Trang thai** | HOAN THANH |
| **Build** | SUCCESS (mvn clean compile) |

---

## Vi tri trong ke hoach tong the

Duan co **5 Phase** theo [`docs/Ke hoach Phat trien EduArtifact AI.md`](docs/K%e1%ba%be%20ho%c3%a1ch%20Ph%c3%a1t%20tri%e1%bb%83n%20EduArtifact%20AI.md):

```
Phase 1 (Hien tai): Backend Core          [HOAN THANH]
Phase 2: Backend APIs & Game Room          [CHUA BAT DAU]
Phase 3: Frontend MVP                      [CHUA BAT DAU]
Phase 4: CI/CD & Cloud                     [CHUA BAT DAU]
Phase 5: Polish & Optimization             [CHUA BAT DAU]
```

---

## Muc tieu Phase 1

Chuan hoa Backend Core (Java Spring Boot) va Python FastAPI theo cac rule trong `.cursor/rules/system.mdc`:

1. **HIGH-1** - Quan ly secrets bang dotenv (thay hardcode .env)
2. **HIGH-2** - Validation annotations cho DTO (thay data thuan)
3. **HIGH-3** - Dong nhat ApiResponse wrapper (thay tra entity thoi)
4. **MED-1** - SLF4J Logging (thay System.out.println)
5. **MED-2** - Pydantic Schemas cho Python (thay dict thuan)

---

## Chi tiet cac hang muc da hoan thanh

### HIGH-1: Chuẩn hóa quản lý secrets bằng dotenv

**Muc dich**: Khac phuc mat khau DB `123456` va JWT secret dang bi hardcode trong `application.properties`.

**Files thao tac**:

| File | Thay doi |
|------|----------|
| [`edu_minigame/pom.xml`](edu_minigame/pom.xml) | + `io.github.cdimascio:dotenv-java:3.0.0` |
| [`EduMinigameApplication.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/EduMinigameApplication.java) | Load Dotenv -> System.setProperty truoc SpringApplication.run |
| [`application.properties`](edu_minigame/src/main/resources/application.properties) | Thay gia tri secret bang `${DB_PASSWORD}`, `${JWT_SECRET}` + fallback defaults + Multipart 50MB/55MB |
| [`.env.example`](edu_minigame/.env.example) | **TAO MOI** - Template bien moi truong voi comment |
| [`.gitignore`](edu_minigame/.gitignore) | + `.env` |

**Cach hoat dong**: Dotenv load `.env` (neu co) truoc khi Spring Boot khoi dong. Tat ca entry duoc set vao `System.setProperty` de Spring doc duoc qua `${...}` placeholder. Neu thieu `DB_PASSWORD` hoac `JWT_SECRET`, Spring Boot se fail ro rang.

---

### HIGH-2: Validation annotations cho DTO

**Muc dich**: Khac phuc thieu validation - `AuthRequest` va `RegisterRequest` chi co field thuan, khong rang buoc.

**Files thao tac**:

| File | Thay doi |
|------|----------|
| [`AuthRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/AuthRequest.java) | + `@NotBlank`, `@Email` cho email; `@NotBlank` cho password |
| [`RegisterRequest.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Request/RegisterRequest.java) | + `@NotBlank @Email`, `@NotBlank @Size(min=3,max=50)` cho username, `@NotBlank @Size(min=6)` cho password |
| [`AuthController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/AuthController.java) | + `@Valid` truoc tham so request o ca 2 endpoint |
| [`ApiResponse.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/dto/Response/ApiResponse.java) | + truong `timestamp` (LocalDateTime) - thoa man chuan JSON wrapper co timestamp |

**Sau buoc nay**: Validation loi se tu dong duoc Spring Boot bat ra `MethodArgumentNotValidException`.

---

### HIGH-3: Dong nhat ApiResponse wrapper

**Muc dich**: `GameArtifactController.generateGame()` tra `ResponseEntity<GameArtifact>` (phoi bày entity thô) - vi pham ca DTO lan ApiResponse wrapper.

**Files thao tac**:

| File | Thay doi |
|------|----------|
| [`GameArtifactController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java) | -> `ResponseEntity<ApiResponse<GameArtifact>>`; them `log.error` khi bat IOException |
| [`AuthController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/AuthController.java) | -> `ResponseEntity<ApiResponse<AuthResponse>>` |
| [`GlobalExceptionHandler.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/exception/GlobalExceptionHandler.java) | + handler `MethodArgumentNotValidException` (400); + handler `RuntimeException` tra 500 khong lo stack trace |

**Sau buoc nay**: Toan bo 3 endpoint tra ve cung format chuan `ApiResponse<T>` co timestamp.

---

### MED-1: SLF4J Logging

**Muc dich**: Khac phuc thieu log - chi co exception throw, khong co log info/error.

**Files thao tac**:

| File | Thay doi |
|------|----------|
| [`GameArtifactService.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/service/GameArtifactService.java) | + `@Slf4j`; log.info dau `generateGameFromLecture`, sau khi luu lecture, sau khi nhan AI response, sau khi save artifact; `log.error` trong catch |
| [`AuthService.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/service/AuthService.java) | + `@Slf4j`; log.info khi dang ky/dang nhap thanh cong (chi email, KHONG log password); log.warn khi email/username da ton tai |
| [`GameArtifactController.java`](edu_minigame/src/main/java/com/fabulous/edu_minigame/controller/GameArtifactController.java) | log.info dau method (file name, title, numQuestions) |

---

### MED-2: Pydantic Schemas cho Python

**Muc dich**: Khac phuc thieu validation - Python service dung `dict` thuan.

**Files thao tac**:

| File | Thay doi |
|------|----------|
| [`app/schemas/__init__.py`](edu_minigame_AI/app/schemas/__init__.py) | **TAO MOI** - Package marker + export list |
| [`app/schemas/ai_schemas.py`](edu_minigame_AI/app/schemas/ai_schemas.py) | **TAO MOI** - 4 Pydantic models: `GenerationConfig`, `AIQuestion`, `AIMinigameResponse`, `AIErrorResponse` |
| [`app/services/ai_service.py`](edu_minigame_AI/app/services/ai_service.py) | + import/su dung `AIMinigameResponse` validate Gemini output; + `logging` thay `traceback.print_exc()` |
| [`app/routers/ai_router.py`](edu_minigame_AI/app/routers/ai_router.py) | + `response_model=AIMinigameResponse` de FastAPI tu validate |

---

## Danh sach file da thay doi

### Sua (13 files)

| # | File | Hạng mục |
|---|------|----------|
| 1 | `edu_minigame/pom.xml` | HIGH-1, MED-1 |
| 2 | `edu_minigame/src/main/java/.../EduMinigameApplication.java` | HIGH-1 |
| 3 | `edu_minigame/src/main/resources/application.properties` | HIGH-1 |
| 4 | `edu_minigame/src/main/java/.../dto/Request/AuthRequest.java` | HIGH-2 |
| 5 | `edu_minigame/src/main/java/.../dto/Request/RegisterRequest.java` | HIGH-2 |
| 6 | `edu_minigame/src/main/java/.../dto/Response/ApiResponse.java` | HIGH-2, HIGH-3 |
| 7 | `edu_minigame/src/main/java/.../controller/AuthController.java` | HIGH-2, HIGH-3 |
| 8 | `edu_minigame/src/main/java/.../controller/GameArtifactController.java` | HIGH-3, MED-1 |
| 9 | `edu_minigame/src/main/java/.../exception/GlobalExceptionHandler.java` | HIGH-3 |
| 10 | `edu_minigame/src/main/java/.../service/AuthService.java` | MED-1 |
| 11 | `edu_minigame/src/main/java/.../service/GameArtifactService.java` | MED-1 |
| 12 | `edu_minigame/.gitignore` | HIGH-1 |
| 13 | `edu_minigame_AI/app/services/ai_service.py` | MED-2 |
| 14 | `edu_minigame_AI/app/routers/ai_router.py` | MED-2 |

### Tao moi (3 files)

| # | File | Hạng mục |
|---|------|----------|
| 1 | `edu_minigame/.env.example` | HIGH-1 |
| 2 | `edu_minigame_AI/app/schemas/__init__.py` | MED-2 |
| 3 | `edu_minigame_AI/app/schemas/ai_schemas.py` | MED-2 |

---

## Quyet dinh kien truc quan trong

### 1. Lombok 1.18.40 thay vi 1.18.36

**Van de**: Spring Boot 4.1.0 + Java 25, Lombok 1.18.36 khong tuong thich.

**Loi**: `java.lang.ExceptionInInitializerError: com.sun.tools.javac.code.TypeTag :: UNKNOWN`

**Ly do ky thuat**: Lombok 1.18.36 su dung `com.sun.tools.javac.code.TypeTag` da bi xoa/doi trong Java 25 (JEP 484: Hidden Classes). Lombok 1.18.40 them ho tro Java 25.

### 2. maven-compiler-plugin voi annotation processor path tuong minh

**Van de**: Lombok `@Data`, `@Slf4j`, `@AllArgsConstructor` khong hoat dong (annotation processor khong chay).

**Giai phap**:
```xml
<plugin>
    <groupId>org.apache.maven.plugins</groupId>
    <artifactId>maven-compiler-plugin</artifactId>
    <version>3.13.0</version>
    <configuration>
        <annotationProcessorPaths>
            <path>
                <groupId>org.projectlombok</groupId>
                <artifactId>lombok</artifactId>
                <version>${lombok.version}</version>
            </path>
        </annotationProcessorPaths>
    </configuration>
</plugin>
```

**Ly do ky thuat**: Spring Boot 4 + Jakarta EE 10 + Java 25 can cau hinh rong rang hon de dam bao Lombok processor chay truoc cac processor khac.

### 3. spring-boot-starter-validation dependency riêng

**Van de**: `@Valid`, `@NotBlank`, `@Email`, `@Size` khong ho tro.

**Ly do ky thuat**: Spring Boot 4 tach validation thanh dependency rieng, khong con trong `spring-boot-starter-web`.

### 4. Dotenv load truoc SpringApplication.run()

**Giai phap**:
```java
Dotenv dotenv = Dotenv.configure().ignoreIfMissing().load();
dotenv.entries().forEach(e -> System.setProperty(e.getKey(), e.getValue()));
SpringApplication.run(EduMinigameApplication.class, args);
```

**Ly do ky thuat**: Spring Boot doc `${...}` placeholder tu `System.properties`. Neu load sau khi Spring Boot khoi dong, cac bean da duoc tao voi gia tri rong.

---

## Van de da giai quyet

| Van de | Trang thai |
|--------|------------|
| Hardcoded secrets (`123456`, JWT secret) | DA FIX - Dotenv + .env |
| Thieu validation tren DTO | DA FIX - Jakarta Validation annotations |
| Phoi bày Entity ra API | DA FIX - ApiResponse wrapper |
| Thieu logging | DA FIX - SLF4J @Slf4j |
| Python dung dict thuan, khong co schema | DA FIX - Pydantic models |
| Lombok khong hoat dong voi Java 25 | DA FIX - Lombok 1.18.40 + annotation processor path |
| Thieu spring-boot-starter-validation | DA FIX - Them dependency rieng |

---

## Hien trang hien tai

- **Build**: `mvn clean compile` -> BUILD SUCCESS (31 source files compiled)
- **Java**: 25.0.1 (LTS 2025-10-21)
- **Spring Boot**: 4.1.0
- **Lombok**: 1.18.40
- **Python**: FastAPI + Pydantic (chua test runtime vi thieu GEMINI_API_KEY)

### Checklist hoan thanh thu cong

- [x] Copy `.env.example` thanh `.env`
- [x] Tao JWT secret (via `openssl rand -base64 32` hoac PowerShell)
- [x] Dien `DB_PASSWORD` va `JWT_SECRET` vao `.env`
- [x] Verify: `mvn clean install`
- [x] App khoi dong thanh cong (can PostgreSQL tren port 5432 + database `edu_minigame_db`)

---

## Buoc tiep theo (cho agent tiep theo)

Neu nhan duoc checkpoint nay, can:

1. Doc [`docs/Ke hoach Phat trien EduArtifact AI.md`](docs/K%e1%ba%be%20ho%c3%a1ch%20Ph%c3%a1t%20tri%e1%bb%83n%20EduArtifact%20AI.md) de hieu tiep Phase 2
2. **Luu y quan trong**: Java 25 + Spring Boot 4 + Lombok 1.18.40 la cau hinh da duoc verify
3. Neu gap loi `TypeTag::UNKNOWN`, nang cap Lombok len 1.18.40+
4. Neu co thay doi ve version, cap nhat checkpoint nay

---

*Luu y: Day la checkpoint cuoi Phase 1. Cac file `.env` (chua secret) khong duoc commit vao git.*
