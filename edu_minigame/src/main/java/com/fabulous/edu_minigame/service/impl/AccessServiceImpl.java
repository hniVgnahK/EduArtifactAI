package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.entity.Enum.Role;
import com.fabulous.edu_minigame.exception.ForbiddenException;
import com.fabulous.edu_minigame.repository.UserRepository;
import com.fabulous.edu_minigame.service.AccessService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AccessServiceImpl implements AccessService {
    private final UserRepository users;

    @Override
    public User currentUser() {
        var authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !authentication.isAuthenticated()) throw new ForbiddenException("Vui lòng đăng nhập");
        User user = users.findByEmail(authentication.getName()).orElseThrow(() -> new ForbiddenException("Tài khoản không hợp lệ"));
        if (!user.isEnabled()) throw new ForbiddenException("Tài khoản đã bị khóa");
        return user;
    }

    @Override
    public void requireArtifactOwner(GameArtifact artifact) {
        if (!artifact.getLecture().getUser().getId().equals(currentUser().getId())) throw new ForbiddenException("Bạn không sở hữu trò chơi này");
    }

    @Override
    public void requireRoomHost(GameRoom room) {
        if (!room.getHostUser().getId().equals(currentUser().getId())) throw new ForbiddenException("Chỉ chủ phòng được thực hiện thao tác này");
    }

    @Override
    public void requireReportAccess(GameRoom room) {
        if (!isAdmin()) requireRoomHost(room);
    }

    @Override
    public boolean isAdmin() { return currentUser().getRole() == Role.ADMIN; }
}
