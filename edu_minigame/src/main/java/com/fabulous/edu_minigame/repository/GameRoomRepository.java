package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.GameRoom;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface GameRoomRepository extends JpaRepository<GameRoom, UUID> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT r FROM GameRoom r WHERE r.roomCode = :code")
    Optional<GameRoom> lockByCode(@Param("code") String code);

    List<GameRoom> findByStatus(com.fabulous.edu_minigame.entity.Enum.RoomStatus status);
    @Query("SELECT r.roomCode FROM GameRoom r WHERE r.status = :status")
    List<String> findCodesByStatus(@Param("status") com.fabulous.edu_minigame.entity.Enum.RoomStatus status);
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

    /**
     * Lay danh sach phong game cua giao vien co phan trang, loc theo loai game va khoang thoi gian tao phong.
     * Cac tham so filter la optional (NULL nghia la khong loc theo dieu kien do).
     * Su dung COALESCE de tranh loi PostgreSQL "could not determine data type of parameter".
     */
    @Query("SELECT gr FROM GameRoom gr " +
           "JOIN gr.gameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId " +
           "AND ga.artifactType = COALESCE(:gameType, ga.artifactType) " +
           "AND gr.createdAt >= COALESCE(:fromDate, gr.createdAt) " +
           "AND gr.createdAt <= COALESCE(:toDate, gr.createdAt) " +
           "ORDER BY gr.createdAt DESC")
    Page<GameRoom> findAllRoomsByTeacherFiltered(
            @Param("teacherId") UUID teacherId,
            @Param("gameType") String gameType,
            @Param("fromDate") LocalDateTime fromDate,
            @Param("toDate") LocalDateTime toDate,
            Pageable pageable);
}
