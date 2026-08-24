package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.GameRoom;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface GameRoomRepository extends JpaRepository<GameRoom, UUID> {
    // Hàm tìm phòng chơi bằng mã PIN (roomCode)
    Optional<GameRoom> findByRoomCode(String roomCode);
}
