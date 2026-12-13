package com.fabulous.edu_minigame.controller;
import com.fabulous.edu_minigame.dto.TemplateSettingDTO;
import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.service.TemplateService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController @RequestMapping("/api/templates") @RequiredArgsConstructor
public class TemplateController {
    private final TemplateService templates;
    /** Educators use current defaults when creating new artifacts. */
    @GetMapping public ApiResponse<List<TemplateSettingDTO>> list(){
        return ApiResponse.success("Template",templates.list());
    }
}
