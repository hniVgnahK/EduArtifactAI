package com.fabulous.edu_minigame.service;
import com.fabulous.edu_minigame.dto.TemplateSettingDTO;
import java.util.List;
/** Controls availability and defaults for new artifacts and rooms. */
public interface TemplateService {
    List<TemplateSettingDTO> list();
    TemplateSettingDTO update(TemplateSettingDTO request);
    void requireEnabled(String artifactType);
}
