package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.GameRoom;
import com.fabulous.edu_minigame.entity.ParticipantScore;
import com.fabulous.edu_minigame.exception.ResourceNotFoundException;
import com.fabulous.edu_minigame.repository.GameArtifactRepository;
import com.fabulous.edu_minigame.repository.GameRoomRepository;
import com.fabulous.edu_minigame.repository.ParticipantScoreRepository;
import com.fabulous.edu_minigame.service.ExportService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Implementation of ExportService for generating Excel reports.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ExportServiceImpl implements ExportService {

    private final GameRoomRepository gameRoomRepository;
    private final ParticipantScoreRepository participantScoreRepository;
    private final GameArtifactRepository gameArtifactRepository;
    private final ObjectMapper objectMapper;

    private static final DateTimeFormatter DATE_FORMATTER = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    @Override
    public byte[] exportGameRoomResults(String roomCode, UUID teacherId) throws IOException {
        log.info("Exporting results for room: {}", roomCode);

        // Fetch room and verify ownership
        GameRoom room = gameRoomRepository.findByRoomCode(roomCode)
                .orElseThrow(() -> new ResourceNotFoundException("Room not found: " + roomCode));

        if (!room.getGameArtifact().getLecture().getUser().getId().equals(teacherId)) {
            throw new AccessDeniedException("You don't have permission to export this room");
        }

        // Fetch all participants
        List<ParticipantScore> scores = participantScoreRepository.findByGameRoom(room);
        
        // Sort by score descending
        scores.sort((a, b) -> Integer.compare(b.getScore(), a.getScore()));

        // Create workbook
        Workbook workbook = new XSSFWorkbook();

        // Create styles
        CellStyle headerStyle = createHeaderStyle(workbook);
        CellStyle dataStyle = createDataStyle(workbook);
        CellStyle titleStyle = createTitleStyle(workbook);

        // Sheet 1: Summary
        createSummarySheet(workbook, room, scores, headerStyle, dataStyle, titleStyle);

        // Sheet 2: Leaderboard
        createLeaderboardSheet(workbook, scores, headerStyle, dataStyle);

        // Sheet 3: Question Analysis (if available)
        if (room.getGameArtifact().getContentJson() != null) {
            createQuestionAnalysisSheet(workbook, room, scores, headerStyle, dataStyle);
        }

        // Write to byte array
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        workbook.write(out);
        workbook.close();

        log.info("Export completed for room: {}, file size: {} bytes", roomCode, out.size());
        return out.toByteArray();
    }

    @Override
    public byte[] exportArtifactAnalysis(UUID artifactId, UUID teacherId) throws IOException {
        log.info("Exporting artifact analysis for: {}", artifactId);

        // Fetch artifact and verify ownership
        GameArtifact artifact = gameArtifactRepository.findById(artifactId)
                .orElseThrow(() -> new ResourceNotFoundException("Artifact not found: " + artifactId));

        if (!artifact.getLecture().getUser().getId().equals(teacherId)) {
            throw new AccessDeniedException("You don't have permission to export this artifact");
        }

        // Fetch all rooms using this artifact
        List<GameRoom> rooms = gameRoomRepository.findAllRoomsByTeacher(teacherId).stream()
                .filter(room -> room.getGameArtifact().getId().equals(artifactId))
                .collect(Collectors.toList());

        Workbook workbook = new XSSFWorkbook();
        CellStyle headerStyle = createHeaderStyle(workbook);
        CellStyle dataStyle = createDataStyle(workbook);
        CellStyle titleStyle = createTitleStyle(workbook);

        // Sheet 1: Artifact Overview
        createArtifactOverviewSheet(workbook, artifact, rooms, headerStyle, dataStyle, titleStyle);

        // Sheet 2: All Sessions Summary
        createAllSessionsSheet(workbook, rooms, headerStyle, dataStyle);

        // Write to byte array
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        workbook.write(out);
        workbook.close();

        log.info("Artifact analysis export completed, file size: {} bytes", out.size());
        return out.toByteArray();
    }

    // ==================== Helper Methods ====================

    private void createSummarySheet(Workbook workbook, GameRoom room, List<ParticipantScore> scores,
                                     CellStyle headerStyle, CellStyle dataStyle, CellStyle titleStyle) {
        Sheet sheet = workbook.createSheet("Summary");

        int rowNum = 0;

        // Title
        Row titleRow = sheet.createRow(rowNum++);
        Cell titleCell = titleRow.createCell(0);
        titleCell.setCellValue("GAME SESSION SUMMARY REPORT");
        titleCell.setCellStyle(titleStyle);
        rowNum++; // Empty row

        // Room Information
        createDataRow(sheet, rowNum++, "Room Code:", room.getRoomCode(), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Artifact Title:", room.getGameArtifact().getTitle(), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Game Type:", room.getGameArtifact().getArtifactType(), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Created At:", room.getCreatedAt().format(DATE_FORMATTER), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Status:", room.getStatus().name(), headerStyle, dataStyle);
        rowNum++; // Empty row

        // Statistics
        OptionalDouble avgScore = scores.stream().mapToDouble(ParticipantScore::getScore).average();
        OptionalInt maxScore = scores.stream().mapToInt(ParticipantScore::getScore).max();
        OptionalInt minScore = scores.stream().mapToInt(ParticipantScore::getScore).min();

        createDataRow(sheet, rowNum++, "Total Participants:", String.valueOf(scores.size()), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Average Score:", String.format("%.2f", avgScore.orElse(0)), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Highest Score:", String.valueOf(maxScore.orElse(0)), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Lowest Score:", String.valueOf(minScore.orElse(0)), headerStyle, dataStyle);

        // Auto-size columns
        sheet.autoSizeColumn(0);
        sheet.autoSizeColumn(1);
    }

    private void createLeaderboardSheet(Workbook workbook, List<ParticipantScore> scores,
                                         CellStyle headerStyle, CellStyle dataStyle) {
        Sheet sheet = workbook.createSheet("Leaderboard");

        // Header row
        Row headerRow = sheet.createRow(0);
        String[] headers = {"Rank", "Player Name", "Score", "Completed At"};
        for (int i = 0; i < headers.length; i++) {
            Cell cell = headerRow.createCell(i);
            cell.setCellValue(headers[i]);
            cell.setCellStyle(headerStyle);
        }

        // Data rows
        int rowNum = 1;
        int rank = 1;
        for (ParticipantScore score : scores) {
            Row row = sheet.createRow(rowNum++);
            row.createCell(0).setCellValue(rank++);
            row.createCell(1).setCellValue(score.getStudentName());
            row.createCell(2).setCellValue(score.getScore());
            row.createCell(3).setCellValue(score.getCreatedAt().format(DATE_FORMATTER));

            // Apply data style
            for (int i = 0; i < 4; i++) {
                row.getCell(i).setCellStyle(dataStyle);
            }
        }

        // Auto-size columns
        for (int i = 0; i < headers.length; i++) {
            sheet.autoSizeColumn(i);
        }
    }

    private void createQuestionAnalysisSheet(Workbook workbook, GameRoom room, List<ParticipantScore> scores,
                                              CellStyle headerStyle, CellStyle dataStyle) {
        Sheet sheet = workbook.createSheet("Question Analysis");

        try {
            JsonNode contentJson = objectMapper.readTree(room.getGameArtifact().getContentJson());
            
            // Check artifact type
            String artifactType = room.getGameArtifact().getArtifactType();
            
            if ("SPEED_QUIZ".equals(artifactType)) {
                createSpeedQuizAnalysis(sheet, contentJson, headerStyle, dataStyle);
            } else if ("MATCHING_PAIR".equals(artifactType)) {
                createMatchingPairAnalysis(sheet, contentJson, headerStyle, dataStyle);
            } else if ("CROSSWORD".equals(artifactType)) {
                createCrosswordAnalysis(sheet, contentJson, headerStyle, dataStyle);
            }

        } catch (Exception e) {
            log.error("Error parsing contentJson for question analysis", e);
            Row errorRow = sheet.createRow(0);
            errorRow.createCell(0).setCellValue("Unable to parse question data");
        }
    }

    private void createSpeedQuizAnalysis(Sheet sheet, JsonNode contentJson, 
                                          CellStyle headerStyle, CellStyle dataStyle) {
        // Header row
        Row headerRow = sheet.createRow(0);
        String[] headers = {"Question #", "Question Text", "Correct Answer", "Option A", "Option B", "Option C", "Option D"};
        for (int i = 0; i < headers.length; i++) {
            Cell cell = headerRow.createCell(i);
            cell.setCellValue(headers[i]);
            cell.setCellStyle(headerStyle);
        }

        // Data rows
        JsonNode questions = contentJson.get("questions");
        if (questions != null && questions.isArray()) {
            int rowNum = 1;
            int qNum = 1;
            for (JsonNode question : questions) {
                Row row = sheet.createRow(rowNum++);
                row.createCell(0).setCellValue(qNum++);
                row.createCell(1).setCellValue(question.get("questionText").asText());
                row.createCell(2).setCellValue(question.get("correctAnswer").asText());
                
                JsonNode options = question.get("options");
                if (options != null && options.isArray()) {
                    for (int i = 0; i < Math.min(4, options.size()); i++) {
                        row.createCell(3 + i).setCellValue(options.get(i).asText());
                    }
                }

                // Apply data style
                for (int i = 0; i < 7; i++) {
                    if (row.getCell(i) != null) {
                        row.getCell(i).setCellStyle(dataStyle);
                    }
                }
            }
        }

        // Auto-size columns
        for (int i = 0; i < headers.length; i++) {
            sheet.autoSizeColumn(i);
        }
    }

    private void createMatchingPairAnalysis(Sheet sheet, JsonNode contentJson,
                                             CellStyle headerStyle, CellStyle dataStyle) {
        // Header row
        Row headerRow = sheet.createRow(0);
        String[] headers = {"Pair #", "Left Item", "Right Item"};
        for (int i = 0; i < headers.length; i++) {
            Cell cell = headerRow.createCell(i);
            cell.setCellValue(headers[i]);
            cell.setCellStyle(headerStyle);
        }

        // Data rows
        JsonNode pairs = contentJson.get("pairs");
        if (pairs != null && pairs.isArray()) {
            int rowNum = 1;
            int pairNum = 1;
            for (JsonNode pair : pairs) {
                Row row = sheet.createRow(rowNum++);
                row.createCell(0).setCellValue(pairNum++);
                row.createCell(1).setCellValue(pair.get("left").asText());
                row.createCell(2).setCellValue(pair.get("right").asText());

                // Apply data style
                for (int i = 0; i < 3; i++) {
                    row.getCell(i).setCellStyle(dataStyle);
                }
            }
        }

        // Auto-size columns
        for (int i = 0; i < headers.length; i++) {
            sheet.autoSizeColumn(i);
        }
    }

    private void createCrosswordAnalysis(Sheet sheet, JsonNode contentJson,
                                          CellStyle headerStyle, CellStyle dataStyle) {
        // Header row
        Row headerRow = sheet.createRow(0);
        String[] headers = {"Clue #", "Direction", "Position", "Answer", "Hint"};
        for (int i = 0; i < headers.length; i++) {
            Cell cell = headerRow.createCell(i);
            cell.setCellValue(headers[i]);
            cell.setCellStyle(headerStyle);
        }

        // Data rows
        JsonNode clues = contentJson.get("clues");
        if (clues != null && clues.isArray()) {
            int rowNum = 1;
            for (JsonNode clue : clues) {
                Row row = sheet.createRow(rowNum++);
                row.createCell(0).setCellValue(clue.get("id").asInt());
                row.createCell(1).setCellValue(clue.get("direction").asText());
                row.createCell(2).setCellValue("Row " + clue.get("row").asInt() + ", Col " + clue.get("col").asInt());
                row.createCell(3).setCellValue(clue.get("answer").asText());
                row.createCell(4).setCellValue(clue.get("hint").asText());

                // Apply data style
                for (int i = 0; i < 5; i++) {
                    row.getCell(i).setCellStyle(dataStyle);
                }
            }
        }

        // Auto-size columns
        for (int i = 0; i < headers.length; i++) {
            sheet.autoSizeColumn(i);
        }
    }

    private void createArtifactOverviewSheet(Workbook workbook, GameArtifact artifact, List<GameRoom> rooms,
                                              CellStyle headerStyle, CellStyle dataStyle, CellStyle titleStyle) {
        Sheet sheet = workbook.createSheet("Artifact Overview");

        int rowNum = 0;

        // Title
        Row titleRow = sheet.createRow(rowNum++);
        Cell titleCell = titleRow.createCell(0);
        titleCell.setCellValue("ARTIFACT ANALYSIS REPORT");
        titleCell.setCellStyle(titleStyle);
        rowNum++;

        // Artifact info
        createDataRow(sheet, rowNum++, "Artifact Title:", artifact.getTitle(), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Game Type:", artifact.getArtifactType(), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Created At:", artifact.getCreatedAt().format(DATE_FORMATTER), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Total Sessions:", String.valueOf(rooms.size()), headerStyle, dataStyle);
        rowNum++;

        // Statistics across all sessions
        List<ParticipantScore> allScores = rooms.stream()
                .flatMap(room -> participantScoreRepository.findByGameRoom(room).stream())
                .collect(Collectors.toList());

        OptionalDouble avgScore = allScores.stream().mapToDouble(ParticipantScore::getScore).average();
        int totalParticipants = allScores.size();

        createDataRow(sheet, rowNum++, "Total Participants:", String.valueOf(totalParticipants), headerStyle, dataStyle);
        createDataRow(sheet, rowNum++, "Average Score:", String.format("%.2f", avgScore.orElse(0)), headerStyle, dataStyle);

        sheet.autoSizeColumn(0);
        sheet.autoSizeColumn(1);
    }

    private void createAllSessionsSheet(Workbook workbook, List<GameRoom> rooms,
                                         CellStyle headerStyle, CellStyle dataStyle) {
        Sheet sheet = workbook.createSheet("All Sessions");

        // Header row
        Row headerRow = sheet.createRow(0);
        String[] headers = {"Room Code", "Created At", "Status", "Participants", "Avg Score"};
        for (int i = 0; i < headers.length; i++) {
            Cell cell = headerRow.createCell(i);
            cell.setCellValue(headers[i]);
            cell.setCellStyle(headerStyle);
        }

        // Data rows
        int rowNum = 1;
        for (GameRoom room : rooms) {
            List<ParticipantScore> scores = participantScoreRepository.findByGameRoom(room);
            OptionalDouble avgScore = scores.stream().mapToDouble(ParticipantScore::getScore).average();

            Row row = sheet.createRow(rowNum++);
            row.createCell(0).setCellValue(room.getRoomCode());
            row.createCell(1).setCellValue(room.getCreatedAt().format(DATE_FORMATTER));
            row.createCell(2).setCellValue(room.getStatus().name());
            row.createCell(3).setCellValue(scores.size());
            row.createCell(4).setCellValue(String.format("%.2f", avgScore.orElse(0)));

            for (int i = 0; i < 5; i++) {
                row.getCell(i).setCellStyle(dataStyle);
            }
        }

        // Auto-size columns
        for (int i = 0; i < headers.length; i++) {
            sheet.autoSizeColumn(i);
        }
    }

    private void createDataRow(Sheet sheet, int rowNum, String label, String value,
                                CellStyle headerStyle, CellStyle dataStyle) {
        Row row = sheet.createRow(rowNum);
        Cell labelCell = row.createCell(0);
        labelCell.setCellValue(label);
        labelCell.setCellStyle(headerStyle);

        Cell valueCell = row.createCell(1);
        valueCell.setCellValue(value);
        valueCell.setCellStyle(dataStyle);
    }

    // ==================== Style Creation ====================

    private CellStyle createHeaderStyle(Workbook workbook) {
        CellStyle style = workbook.createCellStyle();
        Font font = workbook.createFont();
        font.setBold(true);
        font.setFontHeightInPoints((short) 12);
        style.setFont(font);
        style.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        style.setBorderBottom(BorderStyle.THIN);
        style.setBorderTop(BorderStyle.THIN);
        style.setBorderLeft(BorderStyle.THIN);
        style.setBorderRight(BorderStyle.THIN);
        style.setAlignment(HorizontalAlignment.LEFT);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        return style;
    }

    private CellStyle createDataStyle(Workbook workbook) {
        CellStyle style = workbook.createCellStyle();
        style.setBorderBottom(BorderStyle.THIN);
        style.setBorderTop(BorderStyle.THIN);
        style.setBorderLeft(BorderStyle.THIN);
        style.setBorderRight(BorderStyle.THIN);
        style.setAlignment(HorizontalAlignment.LEFT);
        style.setVerticalAlignment(VerticalAlignment.CENTER);
        style.setWrapText(true);
        return style;
    }

    private CellStyle createTitleStyle(Workbook workbook) {
        CellStyle style = workbook.createCellStyle();
        Font font = workbook.createFont();
        font.setBold(true);
        font.setFontHeightInPoints((short) 16);
        font.setColor(IndexedColors.DARK_BLUE.getIndex());
        style.setFont(font);
        style.setAlignment(HorizontalAlignment.CENTER);
        return style;
    }

    @Override
    public byte[] generateArtifactAnalysisExcel(
            com.fabulous.edu_minigame.entity.GameArtifact artifact,
            List<com.fabulous.edu_minigame.dto.GameSessionHistoryDTO> sessions,
            List<com.fabulous.edu_minigame.dto.QuestionAnalysisDTO> questionAnalysis) {
        
        log.info("Generating artifact analysis Excel for: {}", artifact.getTitle());

        try {
            Workbook workbook = new XSSFWorkbook();
            CellStyle headerStyle = createHeaderStyle(workbook);
            CellStyle dataStyle = createDataStyle(workbook);
            CellStyle titleStyle = createTitleStyle(workbook);

            // Sheet 1: Overview
            Sheet overviewSheet = workbook.createSheet("Overview");
            int rowNum = 0;
            
            Row titleRow = overviewSheet.createRow(rowNum++);
            Cell titleCell = titleRow.createCell(0);
            titleCell.setCellValue("ARTIFACT ANALYSIS REPORT");
            titleCell.setCellStyle(titleStyle);
            rowNum++;

            createDataRow(overviewSheet, rowNum++, "Artifact Title:", artifact.getTitle(), headerStyle, dataStyle);
            createDataRow(overviewSheet, rowNum++, "Game Type:", artifact.getArtifactType(), headerStyle, dataStyle);
            createDataRow(overviewSheet, rowNum++, "Total Sessions:", String.valueOf(sessions.size()), headerStyle, dataStyle);
            
            double avgScore = sessions.stream()
                    .filter(s -> s.getAverageScore() != null)
                    .mapToDouble(com.fabulous.edu_minigame.dto.GameSessionHistoryDTO::getAverageScore)
                    .average()
                    .orElse(0.0);
            createDataRow(overviewSheet, rowNum++, "Overall Avg Score:", String.format("%.2f", avgScore), headerStyle, dataStyle);

            overviewSheet.autoSizeColumn(0);
            overviewSheet.autoSizeColumn(1);

            // Sheet 2: Sessions
            Sheet sessionsSheet = workbook.createSheet("Sessions");
            Row sessionsHeaderRow = sessionsSheet.createRow(0);
            String[] sessionsHeaders = {"Room Code", "Created At", "Participants", "Avg Score", "Status"};
            for (int i = 0; i < sessionsHeaders.length; i++) {
                Cell cell = sessionsHeaderRow.createCell(i);
                cell.setCellValue(sessionsHeaders[i]);
                cell.setCellStyle(headerStyle);
            }

            int sessionsRowNum = 1;
            for (com.fabulous.edu_minigame.dto.GameSessionHistoryDTO session : sessions) {
                Row row = sessionsSheet.createRow(sessionsRowNum++);
                row.createCell(0).setCellValue(session.getRoomCode());
                row.createCell(1).setCellValue(session.getCreatedAt().format(DATE_FORMATTER));
                row.createCell(2).setCellValue(session.getParticipantCount());
                row.createCell(3).setCellValue(session.getAverageScore() != null ? session.getAverageScore() : 0.0);
                row.createCell(4).setCellValue(session.getHasEnded() ? "Ended" : (session.getHasStarted() ? "Started" : "Waiting"));

                for (int i = 0; i < 5; i++) {
                    row.getCell(i).setCellStyle(dataStyle);
                }
            }

            for (int i = 0; i < sessionsHeaders.length; i++) {
                sessionsSheet.autoSizeColumn(i);
            }

            // Sheet 3: Question Analysis
            if (!questionAnalysis.isEmpty()) {
                Sheet qaSheet = workbook.createSheet("Question Analysis");
                Row qaHeaderRow = qaSheet.createRow(0);
                String[] qaHeaders = {"Q#", "Question Text", "Correct Rate", "Total Answers"};
                for (int i = 0; i < qaHeaders.length; i++) {
                    Cell cell = qaHeaderRow.createCell(i);
                    cell.setCellValue(qaHeaders[i]);
                    cell.setCellStyle(headerStyle);
                }

                int qaRowNum = 1;
                for (com.fabulous.edu_minigame.dto.QuestionAnalysisDTO qa : questionAnalysis) {
                    Row row = qaSheet.createRow(qaRowNum++);
                    row.createCell(0).setCellValue(qa.getQuestionIndex() + 1);
                    row.createCell(1).setCellValue(qa.getQuestionText());
                    row.createCell(2).setCellValue(String.format("%.1f%%", qa.getCorrectRate() * 100));
                    row.createCell(3).setCellValue(qa.getTotalAnswers());

                    for (int i = 0; i < 4; i++) {
                        row.getCell(i).setCellStyle(dataStyle);
                    }
                }

                for (int i = 0; i < qaHeaders.length; i++) {
                    qaSheet.autoSizeColumn(i);
                }
            }

            // Write to byte array
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            workbook.write(out);
            workbook.close();

            return out.toByteArray();
        } catch (Exception e) {
            log.error("Error generating artifact analysis Excel", e);
            throw new RuntimeException("Failed to generate Excel report", e);
        }
    }
}
