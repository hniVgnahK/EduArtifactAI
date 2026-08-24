package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {
    Optional<User> findByUsername(String username);
    // Tìm người dùng theo email (Dùng để đăng nhập)
    Optional<User> findByEmail(String email);

    // Kiểm tra xem username hoặc email đã tồn tại chưa (Dùng cho đăng ký)
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);
}
