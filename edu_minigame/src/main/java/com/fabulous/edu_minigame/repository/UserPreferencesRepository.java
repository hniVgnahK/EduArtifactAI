package com.fabulous.edu_minigame.repository;

import com.fabulous.edu_minigame.entity.User;
import com.fabulous.edu_minigame.entity.UserPreferences;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserPreferencesRepository extends JpaRepository<UserPreferences, UUID> {
    Optional<UserPreferences> findByUser(User user);
    Optional<UserPreferences> findByUserId(UUID userId);
}
