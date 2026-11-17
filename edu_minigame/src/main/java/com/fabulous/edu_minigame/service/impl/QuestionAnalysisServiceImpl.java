package com.fabulous.edu_minigame.service.impl;

import com.fasterxml.jackson.databind.*;
import com.fabulous.edu_minigame.dto.QuestionAnalysisDTO;
import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.service.QuestionAnalysisService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;
import java.util.stream.Collectors;

@Service @RequiredArgsConstructor
public class QuestionAnalysisServiceImpl implements QuestionAnalysisService {
    private final QuestionAnswerRepository answers;
    private final ParticipantScoreRepository participants;
    private final ObjectMapper mapper;
    @Override @Transactional(readOnly=true) public List<QuestionAnalysisDTO> analyze(List<GameRoom> rooms){
        List<QuestionAnalysisDTO> result=new ArrayList<>();
        Map<String,List<GameRoom>> versions=rooms.stream().collect(Collectors.groupingBy(r->r.getContentVersion()!=null?r.getContentVersion():"legacy-"+r.getId(),LinkedHashMap::new,Collectors.toList()));
        for(var version:versions.entrySet()){
            GameRoom first=version.getValue().get(0);boolean legacy=first.getSnapshotContent()==null;
            List<ParticipantScore> players=version.getValue().stream().flatMap(r->participants.findByGameRoom(r).stream()).toList();
            Map<String,QuestionAnswer> firstAnswers=new LinkedHashMap<>();
            version.getValue().stream().flatMap(r->answers.findByRoomCode(r.getRoomCode()).stream()).filter(a->legacy || a.getParticipantScore().isServerVerified()).sorted(Comparator.comparing(QuestionAnswer::getAnsweredAt)).forEach(a->firstAnswers.putIfAbsent(a.getParticipantScore().getId()+":"+a.getQuestionIndex(),a));
            try{
                JsonNode content=mapper.readTree(legacy?first.getGameArtifact().getContentJson():first.getSnapshotContent());
                String type=legacy?first.getGameArtifact().getArtifactType():first.getSnapshotType();
                JsonNode items=content.isArray()?content:content.path(type.equals("SPEED_QUIZ")?"questions":type.equals("MATCHING_PAIR")?"pairs":"clues");
                for(int index=0;index<items.size();index++){
                    JsonNode item=items.get(index);int itemIndex=type.equals("SPEED_QUIZ")?index:item.path("id").asInt();
                    List<QuestionAnswer> selected=firstAnswers.values().stream().filter(a->a.getQuestionIndex()==itemIndex).filter(a->legacy || (type.equals("SPEED_QUIZ") ? a.getSelectedAnswer()!=null && a.getSelectedAnswer()>=0 : type.equals("CROSSWORD") ? a.getRawAnswer()!=null && !a.getRawAnswer().isBlank() : true)).toList();
                    long correct=selected.stream().filter(a->Boolean.TRUE.equals(a.getIsCorrect())).count();
                    Map<String,Integer> distribution=new TreeMap<>();
                    if(type.equals("SPEED_QUIZ"))selected.stream().filter(a->a.getSelectedAnswer()!=null).forEach(a->distribution.merge(a.getSelectedAnswer().toString(),1,Integer::sum));
                    String text=item.path(type.equals("SPEED_QUIZ")?"question":type.equals("MATCHING_PAIR")?"term":"clue").asText();
                    result.add(QuestionAnalysisDTO.builder().questionIndex(itemIndex).questionText(text).contentVersion(version.getKey()).legacy(legacy).totalParticipants(players.size()).unanswered(Math.max(0,players.size()-selected.size())).totalAnswers(selected.size()).correctRate(selected.isEmpty()?null:(double)correct/selected.size()).answerDistribution(distribution).build());
                }
            }catch(com.fasterxml.jackson.core.JsonProcessingException ex){throw new IllegalArgumentException("Dữ liệu lịch sử không đọc được",ex);}
        }
        return result;
    }
}
