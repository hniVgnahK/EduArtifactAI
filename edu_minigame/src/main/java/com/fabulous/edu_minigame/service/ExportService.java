package com.fabulous.edu_minigame.service;

import java.io.IOException;
import java.util.UUID;

/**
 * Service interface for exporting game session data to Excel files.
 * 
 * @author EduArtifact AI Team
 */
public interface ExportService {
    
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
}
