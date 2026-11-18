package com.fabulous.edu_minigame.service;
import java.util.UUID;
/** Authenticates WebSocket subscriptions without credentials in query strings. */
public interface SocketAccessService {
    record Identity(UUID userId,String email,UUID participantId,boolean host,long expiresAt,long sessionVersion) {
        public Identity(UUID userId,String email,UUID participantId,boolean host,long expiresAt) {
            this(userId,email,participantId,host,expiresAt,0);
        }
    }
    Identity authorize(String code,String participantToken,UUID participantId,String authToken);
    boolean stillAllowed(String code,Identity identity);
}
