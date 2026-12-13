package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    org.springframework.data.domain.Page<User> findByEmailContainingIgnoreCaseOrUsernameContainingIgnoreCase(String email,String username,org.springframework.data.domain.Pageable page);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT u FROM User u WHERE u.role = com.fabulous.edu_minigame.entity.Enum.Role.ADMIN ORDER BY u.id")
    java.util.List<User> lockAdmins();
    Optional<User> findByUsername(String username);
    // Tìm người dùng theo email (Dùng để đăng nhập)
    Optional<User> findByEmail(String email);
    Optional<User> findByEmailIgnoreCase(String email);
    Optional<User> findByGoogleSubject(String googleSubject);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT u FROM User u WHERE u.id = :userId")
    Optional<User> lockById(@org.springframework.data.repository.query.Param("userId") UUID userId);

    // Kiểm tra xem username hoặc email đã tồn tại chưa (Dùng cho đăng ký)
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);
    boolean existsByEmailIgnoreCase(String email);
}
