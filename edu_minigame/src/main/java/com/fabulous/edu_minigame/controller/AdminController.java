package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.*;
import com.fabulous.edu_minigame.dto.Request.AdminUserRequest;
import com.fabulous.edu_minigame.dto.Response.*;
import com.fabulous.edu_minigame.service.*;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.web.bind.annotation.*;
import java.util.*;

@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
@Slf4j
public class AdminController {
    private final AdminService admin;
    private final TemplateService templates;
    /** Find accounts without exposing passwords. */
    @GetMapping("/users")
    public ApiResponse<Page<AdminUserResponse>> users(
            @RequestParam(defaultValue="")String search,
            @RequestParam(defaultValue="0")int page,
            @RequestParam(defaultValue="20")int size){
        log.info("Admin list users page={}",page);
        return ApiResponse.success("Tài khoản",admin.users(search,page,size));
    }
    /** Lock/unlock accounts and change roles, preserving the last active Admin. */
    @PutMapping("/users/{id}") public ApiResponse<AdminUserResponse> update(
            @PathVariable UUID id,
            @Valid @RequestBody AdminUserRequest request){
        log.info("Admin update user={}",id);
        return ApiResponse.success("Đã cập nhật",admin.updateUser(id,request));
    }
    /** Read aggregate system status without exposing API credentials. */
    @GetMapping("/status") public ApiResponse<AdminStatusResponse> status(){
        log.debug("Admin health");
        return ApiResponse.success("Trạng thái hệ thống",admin.status());
    }
    /** Read availability and defaults for the three supported templates. */
    @GetMapping("/templates") public ApiResponse<List<TemplateSettingDTO>> templates(){
        return ApiResponse.success("Template",templates.list());
    }
    /** Apply settings only to subsequently created games. */
    @PutMapping("/templates") public ApiResponse<TemplateSettingDTO> updateTemplate(@Valid @RequestBody TemplateSettingDTO request){
        log.info("Admin update template={}",request.artifactType());
        return ApiResponse.success("Đã cập nhật",templates.update(request));
    }
}
