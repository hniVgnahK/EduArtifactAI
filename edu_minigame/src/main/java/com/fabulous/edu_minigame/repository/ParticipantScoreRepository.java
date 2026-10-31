package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.GameRoom;
import com.fabulous.edu_minigame.entity.ParticipantScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ParticipantScoreRepository extends JpaRepository<ParticipantScore, UUID> {
    @Query("SELECT p.gameRoom.roomCode FROM ParticipantScore p WHERE p.id = :id")
    java.util.Optional<String> findRoomCodeByParticipantId(@Param("id") UUID id);
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM ParticipantScore p WHERE p.id = :id")
    java.util.Optional<ParticipantScore> lockById(@Param("id") UUID id);
    long countByGameRoom(GameRoom room);
    List<ParticipantScore> findByGameRoom(GameRoom gameRoom);
    
    /**
     * Dem tong so hoc sinh da tham gia cac game cua giao vien.
     * Su dung DISTINCT de tranh dem trung nguoi choi tham gia nhieu lan.
     */
    @Query("SELECT COUNT(DISTINCT ps.studentName) FROM ParticipantScore ps " +
           "JOIN ps.gameRoom gr " +
           "JOIN gr.gameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId")
    long countTotalParticipantsByTeacher(@Param("teacherId") UUID teacherId);
    
    /**
     * Tinh diem trung binh cua tat ca hoc sinh trong cac game cua giao vien.
     */
    @Query("SELECT COALESCE(AVG(ps.score), 0.0) FROM ParticipantScore ps " +
           "JOIN ps.gameRoom gr " +
           "JOIN gr.gameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId")
    Double getAverageScoreByTeacher(@Param("teacherId") UUID teacherId);
    
    /**
     * Tim top 10 hoc sinh co diem cao nhat cua giao vien.
     */
    @Query("SELECT ps FROM ParticipantScore ps " +
           "JOIN ps.gameRoom gr " +
           "JOIN gr.gameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId " +
           "ORDER BY ps.score DESC")
    List<ParticipantScore> findTopParticipantsByTeacher(@Param("teacherId") UUID teacherId);
    
    /**
     * Lay danh sach participants theo room IDs
     */
    @Query("SELECT ps FROM ParticipantScore ps WHERE ps.gameRoom.id IN :roomIds")
    List<ParticipantScore> findByRoomIdIn(@Param("roomIds") List<UUID> roomIds);
    
    /**
     * Lay danh sach participants theo room ID, sap xep theo diem giam dan
     */
    @Query("SELECT ps FROM ParticipantScore ps WHERE ps.gameRoom.id = :roomId ORDER BY ps.score DESC")
    List<ParticipantScore> findByRoomIdOrderByScoreDesc(@Param("roomId") UUID roomId);
}
