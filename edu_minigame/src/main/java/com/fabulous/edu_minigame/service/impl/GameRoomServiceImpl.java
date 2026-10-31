package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.Request.*;
import com.fabulous.edu_minigame.dto.Response.*;
import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.entity.Enum.RoomStatus;
import com.fabulous.edu_minigame.exception.*;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.security.ParticipantTokens;
import com.fabulous.edu_minigame.service.*;
import com.fabulous.edu_minigame.websocket.RoomEvents;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;

@Service
@RequiredArgsConstructor
@Slf4j
public class GameRoomServiceImpl implements GameRoomService {
    private final GameRoomRepository rooms;
    private final GameArtifactRepository artifacts;
    private final ParticipantScoreRepository participants;
    private final AccessService access;
    private final GameContentService contents;
    private final PlayerGameService players;
    private final TemplateService templates;
    private final RoomEvents events;
    private final Clock clock;

    @Override @Transactional
    public GameRoomResponse createRoom(CreateRoomRequest request) {
        GameArtifact artifact=artifacts.findById(request.getArtifactId()).filter(a->!a.isArchived()).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy trò chơi"));
        access.requireArtifactOwner(artifact);templates.requireEnabled(artifact.getArtifactType());
        GameRoom room=new GameRoom();room.setHostUser(access.currentUser());room.setGameArtifact(artifact);room.setStatus(RoomStatus.WAITING);
        room.setSnapshotTitle(artifact.getTitle());room.setSnapshotType(artifact.getArtifactType());
        room.setSnapshotContent(contents.normalize(artifact.getArtifactType(),artifact.getContentJson()).toString());room.setContentVersion(contents.version(room.getSnapshotContent()));
        if(request.getMaxPlayers()!=null)room.setMaxPlayers(request.getMaxPlayers());if(request.getTimeLimitSeconds()!=null)room.setTimeLimitSeconds(request.getTimeLimitSeconds());
        String code;
        do { code=UUID.randomUUID().toString().replace("-","").substring(0,6).toUpperCase(Locale.ROOT); } while(rooms.findByRoomCode(code).isPresent());
        room.setRoomCode(code);rooms.save(room);log.info("Room created code={}",code);return response(room);
    }

    private GameRoom room(String code,boolean lock) {
        return (lock?rooms.lockByCode(code.toUpperCase(Locale.ROOT)):rooms.findByRoomCode(code.toUpperCase(Locale.ROOT))).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy phòng"));
    }

    @Override @Transactional(readOnly=true)
    public GameRoomResponse getRoomByCode(String code) { return response(room(code,false)); }

    @Override @Transactional
    public JoinRoomResponse joinRoom(String code,JoinRoomRequest request) {
        GameRoom room=room(code,true);
        if(room.getStatus()!=RoomStatus.WAITING || room.getSnapshotContent()==null)throw new ConflictException("Phòng không còn nhận người chơi");
        if(participants.countByGameRoom(room)>=room.getMaxPlayers())throw new ConflictException("Phòng đã đủ người chơi");
        String token=ParticipantTokens.create();ParticipantScore player=new ParticipantScore();player.setGameRoom(room);player.setStudentName(request.getPlayerName().strip());player.setScore(0);player.setStreak(0);player.setTokenHash(ParticipantTokens.hash(token));player.setServerVerified(true);participants.save(player);
        events.publish(room.getRoomCode(),"participant_joined",Map.of("participantCount",participants.countByGameRoom(room),"participants",participantList(room)));
        log.info("Participant joined room={}",room.getRoomCode());
        return JoinRoomResponse.builder().participantId(player.getId()).participantToken(token).playerName(player.getStudentName()).roomCode(room.getRoomCode()).artifactTitle(room.getSnapshotTitle()).artifactType(room.getSnapshotType()).build();
    }

    @Override @Transactional
    public GameRoomResponse startGame(String code) {
        GameRoom room=room(code,true);access.requireRoomHost(room);
        if(room.getStatus()!=RoomStatus.WAITING || room.getSnapshotContent()==null)throw new ConflictException("Không thể bắt đầu phòng này");
        room.setStatus(RoomStatus.PLAYING);room.setStartedAt(clock.instant());room.setDeadline(clock.instant().plusSeconds(room.getTimeLimitSeconds()));rooms.save(room);
        events.publish(room.getRoomCode(),"game_started",Map.of("roomCode",room.getRoomCode()));log.info("Room started code={}",code);return response(room);
    }

    @Override @Transactional
    public GameRoomResponse endGame(String code) {
        GameRoom room=room(code,true);access.requireRoomHost(room);
        if(room.getStatus()!=RoomStatus.PLAYING)throw new ConflictException("Phòng chưa bắt đầu hoặc đã kết thúc");
        players.finishRoom(room,clock.instant());log.info("Room ended code={}",code);return response(room);
    }

    @Override @Transactional
    public void expireRooms() {
        for(String code:rooms.findCodesByStatus(RoomStatus.PLAYING)) {
            GameRoom room=room(code,true);
            if(room.getStatus()==RoomStatus.PLAYING && room.getDeadline()!=null && !clock.instant().isBefore(room.getDeadline())) players.finishRoom(room,room.getDeadline());
        }
    }

    @Override @Transactional(readOnly=true)
    public LeaderboardResponse getLeaderboard(String code) {
        GameRoom room=room(code,false);
        List<ParticipantScoreResponse> rankings=participants.findByGameRoom(room).stream().sorted(Comparator.comparingInt(ParticipantScore::getScore).reversed().thenComparing(ParticipantScore::getTimeSpent,Comparator.nullsLast(Comparator.naturalOrder())).thenComparing(ParticipantScore::getSubmissionTime,Comparator.nullsLast(Comparator.naturalOrder())).thenComparing(ParticipantScore::getId)).map(p->ParticipantScoreResponse.builder().id(p.getId()).playerName(p.getStudentName()).score(p.getScore()).streak(p.getStreak()).timeSpent(p.getTimeSpent()).submissionTime(p.getSubmissionTime()).serverVerified(p.isServerVerified()).build()).toList();
        for(int i=0;i<rankings.size();i++)rankings.get(i).setRank(i+1);
        return LeaderboardResponse.builder().roomCode(room.getRoomCode()).rankings(rankings).build();
    }

    @Override @Transactional(readOnly=true)
    public RoomQuestionsResponse getRoomQuestions(String code) {
        GameRoom room=room(code,false);access.requireRoomHost(room);
        return RoomQuestionsResponse.builder().roomCode(room.getRoomCode()).artifactTitle(room.getSnapshotTitle()).artifactType(room.getSnapshotType()).contentJson(room.getSnapshotContent()).build();
    }

    private List<ParticipantInfo> participantList(GameRoom room) {
        return participants.findByGameRoom(room).stream().map(p->ParticipantInfo.builder().id(p.getId()).playerName(p.getStudentName()).joinedAt(p.getCreatedAt()).build()).toList();
    }
    private GameRoomResponse response(GameRoom room) {
        List<ParticipantInfo> list=participantList(room);
        return GameRoomResponse.builder().id(room.getId()).roomCode(room.getRoomCode()).status(room.getStatus().name()).artifactTitle(room.getSnapshotTitle()!=null?room.getSnapshotTitle():room.getGameArtifact().getTitle()).artifactType(room.getSnapshotType()!=null?room.getSnapshotType():room.getGameArtifact().getArtifactType()).participantCount(list.size()).maxPlayers(room.getMaxPlayers()).timeLimitSeconds(room.getTimeLimitSeconds()).hostUserId(room.getHostUser().getId().toString()).participants(list).deadline(room.getDeadline()).contentVersion(room.getContentVersion()).legacy(room.getSnapshotContent()==null).build();
    }
}
