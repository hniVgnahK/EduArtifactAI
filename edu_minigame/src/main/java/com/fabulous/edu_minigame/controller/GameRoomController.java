package com.fabulous.edu_minigame.controller;

import com.fabulous.edu_minigame.dto.Request.CreateRoomRequest;
import com.fabulous.edu_minigame.dto.Request.JoinRoomRequest;
import com.fabulous.edu_minigame.dto.Response.ApiResponse;
import com.fabulous.edu_minigame.dto.Response.GameRoomResponse;
import com.fabulous.edu_minigame.dto.Response.JoinRoomResponse;
import com.fabulous.edu_minigame.dto.Response.LeaderboardResponse;
import com.fabulous.edu_minigame.dto.Response.ParticipantScoreResponse;
import com.fabulous.edu_minigame.dto.Response.RoomQuestionsResponse;
import com.fabulous.edu_minigame.service.ExportService;
import com.fabulous.edu_minigame.service.GameRoomService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.UUID;

@RestController
@RequestMapping("/api/rooms")
@RequiredArgsConstructor
@Slf4j
public class GameRoomController {
    private final GameRoomService gameRoomService;
    private final ExportService exportService;

    /**
     * Tao phong choi moi. Chi giang vien (da dang nhap) moi co quyen tao.
     */
    @PostMapping
    public ResponseEntity<ApiResponse<GameRoomResponse>> createRoom(
            @Valid @RequestBody CreateRoomRequest request) {
        log.info("Yeu cau tao phong choi - artifactId={}, maxPlayers={}, timeLimit={}",
                request.getArtifactId(), request.getMaxPlayers(), request.getTimeLimitSeconds());
        GameRoomResponse response = gameRoomService.createRoom(request);
        return ResponseEntity.ok(ApiResponse.success("Tao phong choi thanh cong", response));
    }

    /**
     * Lay thong tin phong choi theo ma PIN.
     * Cho phep guest access de hoc sinh co the kiem tra phong truoc khi tham gia.
     */
    @GetMapping("/{code}")
    public ResponseEntity<ApiResponse<GameRoomResponse>> getRoom(@PathVariable String code) {
        log.info("Yeu cau lay thong tin phong - code={}", code);
        GameRoomResponse response = gameRoomService.getRoomByCode(code);
        return ResponseEntity.ok(ApiResponse.success("Lay thong tin phong thanh cong", response));
    }

    /**
     * Hoc sinh tham gia phong choi (khong can dang nhap - Guest Access).
     */
    @PostMapping("/{code}/join")
    public ResponseEntity<ApiResponse<JoinRoomResponse>> joinRoom(
            @PathVariable String code,
            @Valid @RequestBody JoinRoomRequest request) {
        log.info("Hoc sinh {} yeu cau tham gia phong {}", request.getPlayerName(), code);
        JoinRoomResponse response = gameRoomService.joinRoom(code, request);
        return ResponseEntity.ok(ApiResponse.success("Tham gia phong thanh cong", response));
    }

    /**
     * Bat dau tro choi. Chi giang vien moi co quyen.
     */
    @PostMapping("/{code}/start")
    public ResponseEntity<ApiResponse<GameRoomResponse>> startGame(@PathVariable String code) {
        log.info("Yeu cau bat dau tro choi - code={}", code);
        GameRoomResponse response = gameRoomService.startGame(code);
        return ResponseEntity.ok(ApiResponse.success("Bat dau tro choi thanh cong", response));
    }

    /**
     * Ket thuc tro choi. Chi giang vien moi co quyen.
     */
    @PostMapping("/{code}/end")
    public ResponseEntity<ApiResponse<GameRoomResponse>> endGame(@PathVariable String code) {
        log.info("Yeu cau ket thuc tro choi - code={}", code);
        GameRoomResponse response = gameRoomService.endGame(code);
        return ResponseEntity.ok(ApiResponse.success("Ket thuc tro choi thanh cong", response));
    }

    /**
     * Lay bang xep hang cua phong choi.
     * Cho phep guest access de hien thi leaderboard.
     */
    @GetMapping("/{code}/leaderboard")
    public ResponseEntity<ApiResponse<LeaderboardResponse>> getLeaderboard(@PathVariable String code) {
        log.info("Yeu cau lay bang xep hang - code={}", code);
        LeaderboardResponse response = gameRoomService.getLeaderboard(code);
        return ResponseEntity.ok(ApiResponse.success("Lay bang xep hang thanh cong", response));
    }

    /**
     * Cap nhat diem cho nguoi tham gia (internal API cho WebSocket).
     */
    @PostMapping("/participants/{participantId}/score")
    public ResponseEntity<ApiResponse<ParticipantScoreResponse>> updateScore(
            @PathVariable java.util.UUID participantId,
            @RequestBody com.fabulous.edu_minigame.dto.Request.ScoreUpdateRequest scoreUpdate) {
        int scoreIncrease = scoreUpdate.getScoreIncrease() != null ? scoreUpdate.getScoreIncrease() : 0;
        int newStreak = scoreUpdate.getNewStreak() != null ? scoreUpdate.getNewStreak() : 0;
        Integer timeSpent = scoreUpdate.getTimeSpent();
        java.util.List<com.fabulous.edu_minigame.dto.Request.AnswerDetail> answers = scoreUpdate.getAnswers();
        
        log.debug("Cap nhat diem participant {} - increase={}, streak={}, timeSpent={}, answersCount={}", 
                  participantId, scoreIncrease, newStreak, timeSpent, answers != null ? answers.size() : 0);
        
        ParticipantScoreResponse response = gameRoomService.updateScore(participantId, scoreIncrease, newStreak, timeSpent, answers);
        return ResponseEntity.ok(ApiResponse.success("Cap nhat diem thanh cong", response));
    }

    /**
     * Lay noi dung game (cau hoi + cau hinh) cho student dang choi.
     * Cho phep guest access - khong can dang nhap.
     */
    @GetMapping("/{code}/questions")
    public ResponseEntity<ApiResponse<RoomQuestionsResponse>> getRoomQuestions(@PathVariable String code) {
        log.info("Yeu cau lay noi dung game - code={}", code);
        RoomQuestionsResponse response = gameRoomService.getRoomQuestions(code);
        return ResponseEntity.ok(ApiResponse.success("Lay noi dung game thanh cong", response));
    }

    /**
     * Export game room results to Excel file.
     * Chi giang vien (owner) moi co quyen export.
     */
    @GetMapping("/{code}/export")
    public ResponseEntity<byte[]> exportRoomResults(@PathVariable String code) {
        log.info("Yeu cau export ket qua phong - code={}", code);
        
        // Get current teacher ID from SecurityContext
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UUID teacherId = UUID.fromString(authentication.getName());
        
        try {
            byte[] excelFile = exportService.exportGameRoomResults(code, teacherId);
            
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_OCTET_STREAM);
            headers.setContentDispositionFormData("attachment", "game_room_" + code + "_results.xlsx");
            headers.setContentLength(excelFile.length);
            
            log.info("Export thanh cong phong {} - file size: {} bytes", code, excelFile.length);
            return ResponseEntity.ok()
                    .headers(headers)
                    .body(excelFile);
                    
        } catch (IOException e) {
            log.error("Loi khi export phong {}", code, e);
            return ResponseEntity.internalServerError().build();
        }
    }
}
