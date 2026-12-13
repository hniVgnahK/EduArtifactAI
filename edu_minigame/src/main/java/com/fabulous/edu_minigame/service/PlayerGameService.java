package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.Request.SubmitAnswerRequest;
import com.fabulous.edu_minigame.dto.Response.PlayerStateResponse;
import com.fabulous.edu_minigame.entity.GameRoom;
import java.time.Instant;
import java.util.UUID;

/** Authoritative game state, scoring and idempotent answer submission. */
public interface PlayerGameService {
    PlayerStateResponse state(UUID participantId,String token);
    PlayerStateResponse submit(UUID participantId,String token,SubmitAnswerRequest request);
    PlayerStateResponse saveDraft(UUID participantId,String token,SubmitAnswerRequest request);
    void finishRoom(GameRoom room,Instant now);
}
