package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.dto.GameSessionHistoryDTO;
import com.fabulous.edu_minigame.dto.QuestionAnalysisDTO;
import com.fabulous.edu_minigame.entity.GameArtifact;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

/**
 * Service interface for exporting game session data to Excel files.
 * 
 * @author EduArtifact AI Team
 */
public interface ExportService {
    /** Export escaped CSV with UTF-8 BOM. */
    byte[] exportSessionCsv(String roomCode,String dataset);
    
    /**
     * Export game room results to Excel file.
     * 
     * @param roomCode Room code to export
     * @param teacherId Teacher ID for authorization check
     * @return Excel file as byte array
     * @throws IOException if file generation fails
     */
    byte[] exportGameRoomResults(String roomCode, UUID teacherId) throws IOException;
    
    /**
     * Export artifact analysis to Excel file (question statistics).
     * 
     * @param artifactId Artifact ID to analyze
     * @param teacherId Teacher ID for authorization check
     * @return Excel file as byte array
     * @throws IOException if file generation fails
     */
    byte[] exportArtifactAnalysis(UUID artifactId, UUID teacherId) throws IOException;
    
    /**
     * Generate artifact analysis Excel with full statistics
     * 
     * @param artifact The game artifact
     * @param sessions List of game sessions
     * @param questionAnalysis Question-level analysis
     * @return Excel file as byte array
     */
    byte[] generateArtifactAnalysisExcel(
            GameArtifact artifact, 
            List<GameSessionHistoryDTO> sessions, 
            List<QuestionAnalysisDTO> questionAnalysis);
}

