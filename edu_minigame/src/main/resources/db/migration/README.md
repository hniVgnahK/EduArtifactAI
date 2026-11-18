# Database Migration Guide

## Tổng quan
Thư mục này chứa các SQL migration scripts để quản lý thay đổi schema database một cách có kiểm soát.

## Cấu trúc Migration Files

### Forward Migrations
- **V1__add_submission_time_to_participant_scores.sql**: Thêm cột `submission_time` và index

### Rollback Scripts
- **rollback_V1.sql**: Hoàn tác migration V1

## Cách thực thi Migration

### V5 — Google và khôi phục mật khẩu

Sao lưu PostgreSQL, kiểm tra các nhóm email trùng khi bỏ qua chữ hoa/thường rồi chạy `V5__account_recovery_and_google.sql` trước khi cập nhật backend. Script dừng nếu phát hiện trùng. Giữ nguyên ID và vai trò khi xử lý các nhóm này.

```sql
SELECT lower(email) AS normalized_email, count(*)
FROM users
GROUP BY lower(email)
HAVING count(*) > 1;
```

Migration chỉ bổ sung cột, bảng và chỉ mục. Khi quay lại bản backend trước đó, giữ các cột và bảng mới để bảo toàn liên kết và dữ liệu tài khoản.

### Option 1: Tự động (JPA Hibernate DDL)
Spring Boot JPA sẽ tự động tạo cột `submission_time` khi ứng dụng khởi động nếu `spring.jpa.hibernate.ddl-auto=update`.

**Ưu điểm**: Không cần thao tác thủ công
**Nhược điểm**: Không có kiểm soát version, không có rollback

### Option 2: Thủ công (Production Recommended)
Chạy SQL script trực tiếp trên database:

```bash
# PostgreSQL
psql -U username -d database_name -f V1__add_submission_time_to_participant_scores.sql

# MySQL
mysql -u username -p database_name < V1__add_submission_time_to_participant_scores.sql
```

**Ưu điểm**: Kiểm soát đầy đủ, có rollback script
**Nhược điểm**: Cần thao tác thủ công

### Option 3: Flyway/Liquibase (Future Enhancement)
Nếu muốn migration tool chuyên nghiệp, có thể tích hợp Flyway:

1. Thêm dependency vào `pom.xml`:
```xml
<dependency>
    <groupId>org.flywaydb</groupId>
    <artifactId>flyway-core</artifactId>
</dependency>
```

2. Đổi tên file migration theo format Flyway: `V1__add_submission_time_to_participant_scores.sql` (đã đúng format)

3. Flyway sẽ tự động chạy migration khi ứng dụng khởi động

## Rollback Instructions

Nếu cần hoàn tác migration:

```bash
# PostgreSQL
psql -U username -d database_name -f rollback_V1.sql

# MySQL
mysql -u username -p database_name < rollback_V1.sql
```

## Notes

- Các bản ghi cũ sẽ có `submission_time = NULL`
- Chỉ các lần nộp bài mới (sau migration) mới có timestamp
- Index `idx_participant_scores_submission_time` được tạo để tối ưu performance khi sort
