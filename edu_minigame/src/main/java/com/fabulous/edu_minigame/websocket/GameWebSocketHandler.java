package com.fabulous.edu_minigame.websocket;

import com.fasterxml.jackson.databind.*;
import com.fabulous.edu_minigame.service.SocketAccessService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import java.util.*;
import java.util.concurrent.*;

@Component @RequiredArgsConstructor @Slf4j
public class GameWebSocketHandler extends TextWebSocketHandler {
    private final ObjectMapper mapper;
    private final SocketAccessService access;
    private final Map<String,CopyOnWriteArrayList<WebSocketSession>> rooms=new ConcurrentHashMap<>();
    private final Map<String,WebSocketSession> connections=new ConcurrentHashMap<>();
    private final Map<String,Long> analyticsSentAt=new ConcurrentHashMap<>();
    private final Set<String> pendingAnalytics=ConcurrentHashMap.newKeySet();
    @Override public void afterConnectionEstablished(WebSocketSession session){
        connections.put(session.getId(),session);session.getAttributes().put("connectedAt",System.currentTimeMillis());
        send(session,WebSocketEvent.builder().eventType("connected").data(Map.of()).build());
    }
    @Override protected void handleTextMessage(WebSocketSession session,TextMessage message){
        try{
            JsonNode data=mapper.readTree(message.getPayload());String action=data.path("action").asText();
            if(action.equals("unsubscribe")){remove(session);return;}
            if(!action.equals("subscribe"))throw new IllegalArgumentException("Client chỉ được subscribe hoặc unsubscribe");
            String code=data.path("roomCode").asText().toUpperCase(Locale.ROOT);
            UUID id=data.hasNonNull("participantId")?UUID.fromString(data.get("participantId").asText()):null;
            var identity=access.authorize(code,data.path("participantToken").asText(null),id,data.path("authToken").asText(null));
            if(!access.stillAllowed(code,identity))throw new IllegalArgumentException("Phiên kết nối hết hạn");
            remove(session);session.getAttributes().put("code",code);session.getAttributes().put("identity",identity);
            rooms.computeIfAbsent(code,k->new CopyOnWriteArrayList<>()).add(session);
            send(session,WebSocketEvent.builder().eventType("subscribed").roomCode(code).data(Map.of()).build());
        }catch(Exception ex){log.warn("WebSocket subscription rejected type={}",ex.getClass().getSimpleName());send(session,WebSocketEvent.builder().eventType("error").data(Map.of("message","Không thể thực hiện yêu cầu WebSocket")).build());}
    }
    @Override public void afterConnectionClosed(WebSocketSession session,CloseStatus status){remove(session);connections.remove(session.getId());}
    @Override public void handleTransportError(WebSocketSession session,Throwable error){close(session);}
    private void remove(WebSocketSession session){Object code=session.getAttributes().remove("code");session.getAttributes().remove("identity");if(code!=null){var list=rooms.get(code.toString());if(list!=null){list.remove(session);if(list.isEmpty())rooms.remove(code.toString(),list);}}}
    public void broadcastToRoom(String code,WebSocketEvent event){
        var list=rooms.get(code);if(list==null)return;
        if(event.getEventType().equals("analytics_updated")){
            long now=System.currentTimeMillis();Long last=analyticsSentAt.putIfAbsent(code,now);
            if(last!=null && now-last<1000){pendingAnalytics.add(code);return;}analyticsSentAt.put(code,now);
        }
        for(WebSocketSession session:list){
            var identity=(SocketAccessService.Identity)session.getAttributes().get("identity");
            if(identity==null || !access.stillAllowed(code,identity)){close(session);continue;}
            if(event.getEventType().equals("analytics_updated") && !identity.host())continue;
            send(session,event);
        }
    }
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay=1000)
    public void flushAnalytics(){for(String code:List.copyOf(pendingAnalytics)){if(pendingAnalytics.remove(code)){analyticsSentAt.remove(code);broadcastToRoom(code,WebSocketEvent.builder().eventType("analytics_updated").roomCode(code).data(Map.of()).build());}}}
    private void send(WebSocketSession session,WebSocketEvent event){
        try{synchronized(session){if(session.isOpen())session.sendMessage(new TextMessage(mapper.writeValueAsString(event)));}}
        catch(Exception ex){log.debug("WebSocket send failed session={}",session.getId());close(session);}
    }
    private void close(WebSocketSession session){try{session.close(CloseStatus.POLICY_VIOLATION);}catch(Exception ignored){ }remove(session);connections.remove(session.getId());}
    public void disconnectUser(UUID id){for(WebSocketSession session:connections.values()){var identity=(SocketAccessService.Identity)session.getAttributes().get("identity");if(identity!=null && id.equals(identity.userId()))close(session);}}
    @org.springframework.scheduling.annotation.Scheduled(fixedDelay=5000)
    public void expireConnections(){for(WebSocketSession session:connections.values()){var identity=(SocketAccessService.Identity)session.getAttributes().get("identity");String code=(String)session.getAttributes().get("code");if(identity==null){if(System.currentTimeMillis()-(long)session.getAttributes().get("connectedAt")>10000)close(session);}else if(!access.stillAllowed(code,identity))close(session);}}
    public int getParticipantCount(String code){var list=rooms.get(code);return list==null?0:list.size();}
}
