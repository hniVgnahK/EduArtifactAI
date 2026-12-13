package com.fabulous.edu_minigame.service.impl;

import com.fabulous.edu_minigame.dto.*;
import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.exception.ResourceNotFoundException;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.service.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

@Service @RequiredArgsConstructor @Slf4j @Transactional(readOnly=true)
public class ExportServiceImpl implements ExportService {
    private final GameRoomRepository rooms;
    private final GameArtifactRepository artifacts;
    private final ParticipantScoreRepository players;
    private final QuestionAnalysisService analysis;
    private final AccessService access;
    private final GameRoomService gameRooms;
    private GameRoom room(String code){GameRoom room=rooms.findByRoomCode(code.toUpperCase(Locale.ROOT)).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy phòng"));access.requireReportAccess(room);return room;}
    @Override public byte[] exportGameRoomResults(String code,UUID teacherId)throws IOException{GameRoom room=room(code);return workbook(room.getSnapshotTitle()!=null?room.getSnapshotTitle():room.getGameArtifact().getTitle(),List.of(room));}
    @Override public byte[] exportArtifactAnalysis(UUID id,UUID teacherId)throws IOException{GameArtifact artifact=artifacts.findById(id).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy trò chơi"));if(!access.isAdmin())access.requireArtifactOwner(artifact);return workbook(artifact.getTitle(),rooms.findByArtifactId(id));}
    private byte[] workbook(String title,List<GameRoom> sessions)throws IOException{
        log.info("Export workbook sessions={}",sessions.size());
        try(Workbook workbook=new XSSFWorkbook();ByteArrayOutputStream output=new ByteArrayOutputStream()){
            Sheet overview=workbook.createSheet("Sessions");row(overview,"Title","Room","Version","Status","Deadline","Legacy");
            Sheet leaderboard=workbook.createSheet("Players");row(leaderboard,"Room","Version","Rank","Player","Score","Time spent (s)","Submitted at","Server verified");
            for(GameRoom room:sessions){
                row(overview,title,room.getRoomCode(),room.getContentVersion(),room.getStatus().name(),room.getDeadline(),room.getSnapshotContent()==null);
                for(var player:gameRooms.getLeaderboard(room.getRoomCode()).getRankings())row(leaderboard,room.getRoomCode(),room.getContentVersion(),player.getRank(),player.getPlayerName(),player.getScore(),player.getTimeSpent(),player.getSubmissionTime(),player.isServerVerified());
            }
            Sheet questions=workbook.createSheet("Question Analysis");row(questions,"Version","Item","Question","Correct rate","Answers","Unanswered","Participants","Legacy","Incorrect rate");
            for(var item:analysis.analyze(sessions))row(questions,item.getContentVersion(),item.getQuestionIndex(),item.getQuestionText(),item.getCorrectRate(),item.getTotalAnswers(),item.getUnanswered(),item.getTotalParticipants(),item.isLegacy(),item.getIncorrectRate());
            for(Sheet sheet:workbook){sheet.createFreezePane(0,1);sheet.getRow(0).setHeightInPoints(22);for(int column=0;column<sheet.getRow(0).getLastCellNum();column++)sheet.setColumnWidth(column,column==2?10000:5500);}
            workbook.write(output);return output.toByteArray();
        }
    }
    private void row(Sheet sheet,Object...values){Row row=sheet.createRow(sheet.getPhysicalNumberOfRows());for(int i=0;i<values.length;i++){Cell cell=row.createCell(i);Object value=values[i];if(value instanceof Number number)cell.setCellValue(number.doubleValue());else if(value instanceof Boolean bool)cell.setCellValue(bool);else cell.setCellValue(value==null?"":value.toString());}}
    @Override public byte[] generateArtifactAnalysisExcel(GameArtifact artifact,List<GameSessionHistoryDTO> sessions,List<QuestionAnalysisDTO> questions){try{return exportArtifactAnalysis(artifact.getId(),access.currentUser().getId());}catch(IOException ex){throw new IllegalStateException(ex);}}
    @Override public byte[] exportSessionCsv(String code,String dataset){
        GameRoom room=room(code);StringBuilder csv=new StringBuilder("\uFEFF");
        if(dataset.equals("players")){
            csvRow(csv,"Room","Version","Rank","Player","Score","Time spent (s)","Server verified");
            for(var player:gameRooms.getLeaderboard(code).getRankings())csvRow(csv,room.getRoomCode(),room.getContentVersion(),player.getRank(),player.getPlayerName(),player.getScore(),player.getTimeSpent(),player.isServerVerified());
        }else if(dataset.equals("questions")){
            csvRow(csv,"Version","Item","Question","Correct rate","Answers","Unanswered","Participants","Legacy","Incorrect rate");
            for(var item:analysis.analyze(List.of(room)))csvRow(csv,item.getContentVersion(),item.getQuestionIndex(),item.getQuestionText(),item.getCorrectRate(),item.getTotalAnswers(),item.getUnanswered(),item.getTotalParticipants(),item.isLegacy(),item.getIncorrectRate());
        }else throw new IllegalArgumentException("dataset phải là players hoặc questions");
        log.info("Export CSV room={} dataset={}",code,dataset);return csv.toString().getBytes(StandardCharsets.UTF_8);
    }
    private void csvRow(StringBuilder output,Object...values){for(int i=0;i<values.length;i++){if(i>0)output.append(',');output.append(csvCell(values[i]));}output.append("\r\n");}
    public static String csvCell(Object value){String text=value==null?"":value.toString();String stripped=text.stripLeading();if(!stripped.isEmpty() && "=+-@".indexOf(stripped.charAt(0))>=0 || text.startsWith("\t") || text.startsWith("\r"))text="'"+text;return "\""+text.replace("\"","\"\"")+"\"";}
}
