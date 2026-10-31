package com.fabulous.edu_minigame.websocket;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.*;
import java.util.Map;

/** Clients only observe state that has already committed to the database. */
@Component
@RequiredArgsConstructor
public class RoomEvents {
    private final GameWebSocketHandler handler;
    public void publish(String code,String type,Map<String,Object> data) {
        Runnable send=()->handler.broadcastToRoom(code,WebSocketEvent.builder().eventType(type).roomCode(code).data(data).build());
        if(TransactionSynchronizationManager.isSynchronizationActive()) TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization(){@Override public void afterCommit(){send.run();}});
        else send.run();
    }
}
