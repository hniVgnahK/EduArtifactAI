package com.fabulous.edu_minigame.service;
import com.fabulous.edu_minigame.dto.Request.AdminUserRequest;
import com.fabulous.edu_minigame.dto.Response.*;
import org.springframework.data.domain.Page;
import java.util.UUID;
/** Administration never exposes passwords, API keys or raw entities. */
public interface AdminService {
    Page<AdminUserResponse> users(String search,int page,int size);
    AdminUserResponse updateUser(UUID id,AdminUserRequest request);
    AdminStatusResponse status();
}
