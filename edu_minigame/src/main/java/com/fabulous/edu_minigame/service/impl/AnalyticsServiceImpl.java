package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.*;
import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.entity.Enum.RoomStatus;
import com.fabulous.edu_minigame.exception.*;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.service.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.*;
import java.util.*;
import java.util.stream.Collectors;

@Service @RequiredArgsConstructor @Slf4j @Transactional(readOnly=true)
public class AnalyticsServiceImpl implements AnalyticsService {
    private final GameArtifactRepository artifacts;
    private final GameRoomRepository rooms;
    private final ParticipantScoreRepository players;
    private final AccessService access;
    private final QuestionAnalysisService analysis;
    private final ExportService exports;
    private final GameRoomService gameRooms;
    private List<GameRoom> visibleRooms(){return access.isAdmin()?rooms.findAll(Sort.by("createdAt").descending()):rooms.findAllRoomsByTeacher(access.currentUser().getId());}
    private GameArtifact artifact(String id){GameArtifact value=artifacts.findById(UUID.fromString(id)).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy trò chơi"));if(!access.isAdmin())access.requireArtifactOwner(value);return value;}
    private GameRoom room(String code){GameRoom value=rooms.findByRoomCode(code.toUpperCase(Locale.ROOT)).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy phòng"));access.requireReportAccess(value);return value;}
    @Override public DashboardStatsDTO getDashboardStatsByUsername(String username){
        List<GameArtifact> games=access.isAdmin()?artifacts.findAll():artifacts.findByLectureUserOrderByCreatedAtDesc(access.currentUser());
        List<GameRoom> sessions=visibleRooms();List<ParticipantScore> participants=sessions.isEmpty()?List.of():players.findByRoomIdIn(sessions.stream().map(GameRoom::getId).toList());
        return DashboardStatsDTO.builder().totalGamesCreated(games.size()).totalSessionsPlayed(sessions.size()).totalStudentsParticipated(participants.size()).averageScore(participants.stream().mapToInt(ParticipantScore::getScore).average().orElse(0)).gameTypeDistribution(games.stream().collect(Collectors.groupingBy(GameArtifact::getArtifactType,Collectors.collectingAndThen(Collectors.counting(),Long::intValue)))).averageScoreByGameType(participants.stream().collect(Collectors.groupingBy(p->p.getGameRoom().getSnapshotType()!=null?p.getGameRoom().getSnapshotType():p.getGameRoom().getGameArtifact().getArtifactType(),Collectors.averagingInt(ParticipantScore::getScore)))).build();
    }
    @Override public Page<GameSessionHistoryDTO> getSessionHistoryByUsername(String username,String type,LocalDateTime from,LocalDateTime to,Pageable page){
        List<GameRoom> filtered=visibleRooms().stream().filter(r->type==null || type.equals(r.getGameArtifact().getArtifactType())).filter(r->from==null || !r.getCreatedAt().isBefore(from)).filter(r->to==null || !r.getCreatedAt().isAfter(to)).toList();
        int start=(int)Math.min(page.getOffset(),filtered.size()),end=Math.min(start+page.getPageSize(),filtered.size());return new PageImpl<>(filtered.subList(start,end).stream().map(this::session).toList(),page,filtered.size());
    }
    private GameSessionHistoryDTO session(GameRoom room){List<ParticipantScore> participants=players.findByGameRoom(room);return GameSessionHistoryDTO.builder().roomCode(room.getRoomCode()).artifactId(room.getGameArtifact().getId().toString()).artifactTitle(room.getSnapshotTitle()!=null?room.getSnapshotTitle():room.getGameArtifact().getTitle()).gameType(room.getSnapshotType()!=null?room.getSnapshotType():room.getGameArtifact().getArtifactType()).createdAt(room.getCreatedAt()).participantCount(participants.size()).averageScore(participants.stream().mapToInt(ParticipantScore::getScore).average().orElse(0)).hasStarted(room.getStatus()!=RoomStatus.WAITING).hasEnded(room.getStatus()==RoomStatus.FINISHED).contentVersion(room.getContentVersion()).legacy(room.getSnapshotContent()==null).build();}
    @Override public List<GameSessionHistoryDTO> getSessionTrendByUsername(String username){return visibleRooms().stream().limit(100).map(this::session).toList();}
    @Override public List<QuestionAnalysisDTO> getQuestionAnalysisByUsername(String id,String username){return analysis.analyze(rooms.findByArtifactId(artifact(id).getId()));}
    @Override public List<QuestionAnalysisDTO> getQuestionAnalysisByRoomCode(String code,String username){return analysis.analyze(List.of(room(code)));}
    @Override public byte[] exportArtifactAnalysisExcelByUsername(String id,String username){try{return exports.exportArtifactAnalysis(artifact(id).getId(),access.currentUser().getId());}catch(java.io.IOException ex){throw new IllegalStateException(ex);}}
    @Override public byte[] exportSessionAnalysisExcel(String code,String username){try{return exports.exportGameRoomResults(room(code).getRoomCode(),access.currentUser().getId());}catch(java.io.IOException ex){throw new IllegalStateException(ex);}}
    @Override public byte[] exportSessionCsv(String code,String dataset){return exports.exportSessionCsv(room(code).getRoomCode(),dataset);}
    @Override public List<Map<String,Object>> getLeaderboardHistory(String code){room(code);return gameRooms.getLeaderboard(code).getRankings().stream().map(p->{Map<String,Object> row=new LinkedHashMap<>();row.put("rank",p.getRank());row.put("playerName",p.getPlayerName());row.put("score",p.getScore());return row;}).toList();}
}
