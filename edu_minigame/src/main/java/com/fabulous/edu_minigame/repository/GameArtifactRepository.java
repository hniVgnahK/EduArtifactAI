package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface GameArtifactRepository extends JpaRepository<GameArtifact, UUID> {
    List<GameArtifact> findByLectureUserOrderByCreatedAtDesc(User user);
}
