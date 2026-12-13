package com.fabulous.edu_minigame.repository;
import com.fabulous.edu_minigame.entity.TemplateSetting;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.*;
public interface TemplateSettingRepository extends JpaRepository<TemplateSetting,UUID> {
    Optional<TemplateSetting> findByArtifactType(String artifactType);
}
