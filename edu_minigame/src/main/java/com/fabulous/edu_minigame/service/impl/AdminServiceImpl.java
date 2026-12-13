package com.fabulous.edu_minigame.service.impl;

import com.fasterxml.jackson.databind.*;
import com.fabulous.edu_minigame.dto.Request.AdminUserRequest;
import com.fabulous.edu_minigame.dto.Response.*;
import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.entity.Enum.*;
import com.fabulous.edu_minigame.exception.*;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.service.*;
import com.fabulous.edu_minigame.websocket.GameWebSocketHandler;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;
import java.time.Duration;
import java.util.*;

@Service @RequiredArgsConstructor @Slf4j
public class AdminServiceImpl implements AdminService {
    private final UserRepository users;
    private final GameArtifactRepository artifacts;
    private final GameRoomRepository rooms;
    private final AccessService access;
    private final WebClient webClient;
    private final ObjectMapper mapper;
    private final GameWebSocketHandler sockets;
    @Value("${python.api.base-url}") private String pythonBaseUrl;
    private void requireAdmin(){if(!access.isAdmin())throw new ForbiddenException("Chỉ Admin được truy cập");}
    private AdminUserResponse dto(User u){return new AdminUserResponse(u.getId(),u.getUsername(),u.getEmail(),u.getRole().name(),u.isEnabled());}
    @Override @Transactional(readOnly=true) public Page<AdminUserResponse> users(String search,int page,int size){requireAdmin();return users.findByEmailContainingIgnoreCaseOrUsernameContainingIgnoreCase(search,search,PageRequest.of(Math.max(0,page),Math.max(1,Math.min(size,100)),Sort.by("createdAt").descending())).map(this::dto);}
    @Override @Transactional public AdminUserResponse updateUser(UUID id,AdminUserRequest request){
        List<User> admins=users.lockAdmins();requireAdmin();User user=users.findById(id).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy tài khoản"));
        if(user.getRole()==Role.ADMIN && user.isEnabled() && (!request.enabled() || request.role()!=Role.ADMIN) && admins.stream().filter(User::isEnabled).count()<=1)throw new ConflictException("Không thể khóa hoặc hạ quyền Admin cuối cùng");
        user.setEnabled(request.enabled());user.setRole(request.role());users.save(user);
        org.springframework.transaction.support.TransactionSynchronizationManager.registerSynchronization(new org.springframework.transaction.support.TransactionSynchronization(){@Override public void afterCommit(){sockets.disconnectUser(id);}});
        log.info("Admin changed account id={} enabled={} role={}",id,request.enabled(),request.role());return dto(user);
    }
    @Override @Transactional(readOnly=true) public AdminStatusResponse status(){
        requireAdmin();JsonNode ai=mapper.createObjectNode();boolean connected=false;
        try{String response=webClient.get().uri(pythonBaseUrl+"/").retrieve().bodyToMono(String.class).block(Duration.ofSeconds(3));JsonNode envelope=mapper.readTree(response);connected=envelope.path("success").asBoolean();ai=envelope.path("data");}catch(Exception ex){log.warn("AI health unavailable type={}",ex.getClass().getSimpleName());}
        return new AdminStatusResponse(users.count(),artifacts.count(),rooms.count(),rooms.findByStatus(RoomStatus.PLAYING).size(),true,connected,ai);
    }
}
