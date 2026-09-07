package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.GameRoom;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GameRoomRepository extends JpaRepository<GameRoom, UUID> {
    // Hàm tìm phòng chơi bằng mã PIN (roomCode)
    Optional<GameRoom> findByRoomCode(String roomCode);
    
    /**
     * Dem tong so phong game da tao boi giao vien.
     */
    @Query("SELECT COUNT(gr) FROM GameRoom gr " +
           "JOIN gr.gameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId")
    long countTotalRoomsByTeacher(@Param("teacherId") UUID teacherId);
    
    /**
     * Lay danh sach phong game cua giao vien, sap xep theo thoi gian tao moi nhat.
     */
    @Query("SELECT gr FROM GameRoom gr " +
           "JOIN gr.gameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId " +
           "ORDER BY gr.createdAt DESC")
    List<GameRoom> findAllRoomsByTeacher(@Param("teacherId") UUID teacherId);
    
    /**
     * Dem tong so session da choi (co it nhat 1 participant).
     */
    @Query("SELECT COUNT(DISTINCT gr) FROM GameRoom gr " +
           "JOIN gr.participantScores ps " +
           "JOIN gr.gameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId")
    long countPlayedSessionsByTeacher(@Param("teacherId") UUID teacherId);
    
    /**
     * Lay danh sach phong game theo artifact ID.
     */
    @Query("SELECT gr FROM GameRoom gr WHERE gr.gameArtifact.id = :artifactId ORDER BY gr.createdAt DESC")
    List<GameRoom> findByArtifactId(@Param("artifactId") UUID artifactId);
}
