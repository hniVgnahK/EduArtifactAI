package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.ParticipantScore;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.UUID;

@Repository
public interface ParticipantScoreRepository extends JpaRepository<ParticipantScore, UUID> {

}
