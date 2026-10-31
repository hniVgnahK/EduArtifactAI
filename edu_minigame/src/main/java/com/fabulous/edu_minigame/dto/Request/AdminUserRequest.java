package com.fabulous.edu_minigame.dto.Request;
import com.fabulous.edu_minigame.entity.Enum.Role;
import jakarta.validation.constraints.NotNull;
public record AdminUserRequest(@NotNull Boolean enabled,@NotNull Role role) {}
