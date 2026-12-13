package com.fabulous.edu_minigame.config;

import com.fabulous.edu_minigame.service.GameRoomService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.*;

@Configuration
@org.springframework.boot.autoconfigure.condition.ConditionalOnProperty(name="app.scheduling.enabled",havingValue="true",matchIfMissing=true)
@EnableScheduling
@RequiredArgsConstructor
@Slf4j
public class GameExpiryScheduler {
    private final GameRoomService rooms;
    @Scheduled(fixedDelay=1000)
    public void expire() {
        try { rooms.expireRooms(); }
        catch(Exception ex) { log.error("Could not finalize expired rooms",ex); }
    }
}
