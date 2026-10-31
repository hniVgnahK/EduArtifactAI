package com.fabulous.edu_minigame.dto.Response;
import java.util.UUID;
public record AdminUserResponse(UUID id,String username,String email,String role,boolean enabled) {}
