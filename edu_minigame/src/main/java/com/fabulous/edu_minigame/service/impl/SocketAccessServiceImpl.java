package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.entity.Enum.Role;
import com.fabulous.edu_minigame.exception.ForbiddenException;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.security.*;
import com.fabulous.edu_minigame.service.SocketAccessService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;

@Service @RequiredArgsConstructor
public class SocketAccessServiceImpl implements SocketAccessService {
    private final GameRoomRepository rooms;
    private final ParticipantScoreRepository players;
    private final UserRepository users;
    private final JwtUtil jwt;
    private final Clock clock;
    @Override @Transactional(readOnly=true) public Identity authorize(String code,String participantToken,UUID participantId,String authToken){
        GameRoom room=rooms.findByRoomCode(code).orElseThrow(()->new ForbiddenException("Phòng không hợp lệ"));
        if(participantId!=null && participantToken!=null){
            ParticipantScore player=players.findById(participantId).orElseThrow(()->new ForbiddenException("Người chơi không hợp lệ"));
            if(!player.getGameRoom().getId().equals(room.getId()) || !ParticipantTokens.matches(participantToken,player.getTokenHash()))throw new ForbiddenException("Token không hợp lệ");
            long expiry=room.getEndedAt()==null?clock.instant().plus(Duration.ofDays(1)).toEpochMilli():room.getEndedAt().plus(Duration.ofHours(24)).toEpochMilli();
            return new Identity(null,null,participantId,false,expiry);
        }
        try{
            String email=jwt.extractUsername(authToken);User user=users.findByEmail(email).orElseThrow();CustomUserDetails details=new CustomUserDetails(user);
            if(!user.isEnabled() || !jwt.isTokenValid(authToken,details) || !(room.getHostUser().getId().equals(user.getId()) || user.getRole()==Role.ADMIN))throw new ForbiddenException("Không có quyền vào phòng");
            return new Identity(user.getId(),email,null,true,jwt.extractExpiration(authToken).getTime(),user.getSessionVersion());
        }catch(Exception ex){throw new ForbiddenException("Không có quyền kết nối WebSocket");}
    }
    @Override public boolean stillAllowed(String code,Identity identity){
        if(clock.instant().toEpochMilli()>=identity.expiresAt())return false;
        if(identity.userId()==null)return true;
        return users.findById(identity.userId()).filter(User::isEnabled)
                .filter(u->u.getSessionVersion()==identity.sessionVersion() && u.getEmail().equals(identity.email()))
                .filter(u->u.getRole()==Role.ADMIN || rooms.findByRoomCode(code).map(r->r.getHostUser().getId().equals(u.getId())).orElse(false)).isPresent();
    }
}
