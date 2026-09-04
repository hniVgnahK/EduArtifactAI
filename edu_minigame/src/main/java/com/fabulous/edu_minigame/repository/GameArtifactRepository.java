package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface GameArtifactRepository extends JpaRepository<GameArtifact, UUID> {
    List<GameArtifact> findByLectureUserOrderByCreatedAtDesc(User user);
    
    /**
     * Dem tong so artifact theo tung loai game cua giao vien.
     * Return: List<Object[]> voi [artifactType: String, count: Long]
     */
    @Query("SELECT ga.artifactType, COUNT(ga) FROM GameArtifact ga " +
           "WHERE ga.lecture.user.id = :teacherId " +
           "GROUP BY ga.artifactType")
    List<Object[]> countArtifactsByTypeForTeacher(@Param("teacherId") UUID teacherId);
}
