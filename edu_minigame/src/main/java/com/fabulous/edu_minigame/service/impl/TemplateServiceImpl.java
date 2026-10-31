package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.TemplateSettingDTO;
import com.fabulous.edu_minigame.entity.TemplateSetting;
import com.fabulous.edu_minigame.exception.*;
import com.fabulous.edu_minigame.repository.TemplateSettingRepository;
import com.fabulous.edu_minigame.service.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

@Service @RequiredArgsConstructor @Slf4j
public class TemplateServiceImpl implements TemplateService {
    private final TemplateSettingRepository settings;
    private final AccessService access;
    private static final List<String> TYPES=List.of("SPEED_QUIZ","MATCHING_PAIR","CROSSWORD");
    private TemplateSetting setting(String type) {
        if(!TYPES.contains(type))throw new IllegalArgumentException("Loại game không hợp lệ");
        return settings.findByArtifactType(type).orElseGet(()->{TemplateSetting value=new TemplateSetting();value.setArtifactType(type);value.setDefaultSeconds(type.equals("SPEED_QUIZ")?15:type.equals("MATCHING_PAIR")?60:300);return value;});
    }
    private TemplateSettingDTO dto(TemplateSetting value){return new TemplateSettingDTO(value.getArtifactType(),value.isEnabled(),value.getDefaultCount(),value.getDefaultSeconds());}
    @Override @Transactional(readOnly=true) public List<TemplateSettingDTO> list(){return TYPES.stream().map(t->dto(setting(t))).toList();}
    @Override @Transactional public TemplateSettingDTO update(TemplateSettingDTO request){
        if(!access.isAdmin())throw new ForbiddenException("Chỉ Admin được cấu hình template");
        if(request.artifactType().equals("SPEED_QUIZ") && request.defaultSeconds()>120 || !request.artifactType().equals("SPEED_QUIZ") && (request.defaultSeconds()<30 || request.defaultCount()<2))throw new IllegalArgumentException("Cấu hình template không hợp lệ");
        TemplateSetting value=setting(request.artifactType());value.setEnabled(request.enabled());value.setDefaultCount(request.defaultCount());value.setDefaultSeconds(request.defaultSeconds());settings.save(value);log.info("Template changed type={}",value.getArtifactType());return dto(value);
    }
    @Override public void requireEnabled(String type){if(!setting(type).isEnabled())throw new ConflictException("Template này đang tạm ngừng tạo mới");}
}
