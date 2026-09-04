package com.fabulous.edu_minigame.dto.Response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * DTO tra ve thong tin lich su mot game session.
 * Dung cho bang lich su trong Analytics Dashboard.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GameSessionHistoryResponse {
    
    /**
     * Ma phong game
     */
    private String roomCode;
    
    /**
     * Tieu de artifact
     */
    private String artifactTitle;
    
    /**
     * Loai game (SPEED_QUIZ, MATCHING_PAIR, CROSSWORD)
     */
    private String gameType;
    
    /**
     * Thoi gian tao phong
     */
    private LocalDateTime createdAt;
    
    /**
     * Thoi gian bat dau game
     */
    private LocalDateTime startedAt;
    
    /**
     * Thoi gian ket thuc game
     */
    private LocalDateTime endedAt;
    
    /**
     * So luong nguoi tham gia
     */
    private Integer participantCount;
    
    /**
     * Diem trung binh
     */
    private Double averageScore;
    
    /**
     * Diem cao nhat
     */
    private Integer highestScore;
    
    /**
     * Ten nguoi dat diem cao nhat
     */
    private String topPlayerName;
    
    /**
     * Trang thai phong (WAITING, ACTIVE, ENDED)
     */
    private String status;
}
