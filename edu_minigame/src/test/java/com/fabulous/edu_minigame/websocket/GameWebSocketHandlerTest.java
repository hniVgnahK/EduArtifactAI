package com.fabulous.edu_minigame.websocket;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fabulous.edu_minigame.service.SocketAccessService;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.socket.*;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class GameWebSocketHandlerTest {
    private WebSocketSession session(String id){WebSocketSession session=mock(WebSocketSession.class);when(session.getId()).thenReturn(id);when(session.getAttributes()).thenReturn(new ConcurrentHashMap<>());when(session.isOpen()).thenReturn(true);return session;}
    @Test void clientsCannotBroadcastGameEvents()throws Exception{
        SocketAccessService access=mock(SocketAccessService.class);ObjectMapper mapper=new ObjectMapper().findAndRegisterModules();GameWebSocketHandler handler=new GameWebSocketHandler(mapper,access);
        WebSocketSession session=session("client");var identity=new SocketAccessService.Identity(null,null,UUID.randomUUID(),false,Long.MAX_VALUE);
        when(access.authorize(eq("ROOM"),any(),any(),any())).thenReturn(identity);when(access.stillAllowed("ROOM",identity)).thenReturn(true);
        handler.afterConnectionEstablished(session);handler.handleTextMessage(session,new TextMessage("{\"action\":\"subscribe\",\"roomCode\":\"ROOM\",\"participantId\":\""+identity.participantId()+"\",\"participantToken\":\"test-only\"}"));
        clearInvocations(session);
        handler.handleTextMessage(session,new TextMessage("{\"action\":\"broadcast\",\"roomCode\":\"ROOM\",\"event\":{\"eventType\":\"game_ended\"}}"));
        ArgumentCaptor<WebSocketMessage<?>> message=ArgumentCaptor.forClass(WebSocketMessage.class);verify(session).sendMessage(message.capture());assertEquals("error",mapper.readTree(message.getValue().getPayload().toString()).path("eventType").asText());
    }
}
