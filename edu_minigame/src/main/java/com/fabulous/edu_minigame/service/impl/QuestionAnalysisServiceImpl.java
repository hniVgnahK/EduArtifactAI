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
                    int correct=(int)selected.stream().filter(a->Boolean.TRUE.equals(a.getIsCorrect())).count();
                    int incorrect=selected.size()-correct;
                    Map<String,Integer> distribution=new TreeMap<>();
                    if(type.equals("SPEED_QUIZ"))selected.stream().filter(a->a.getSelectedAnswer()!=null).forEach(a->distribution.merge(a.getSelectedAnswer().toString(),1,Integer::sum));
                    String text=item.path(type.equals("SPEED_QUIZ")?"question":type.equals("MATCHING_PAIR")?"term":"clue").asText();
                    result.add(QuestionAnalysisDTO.builder().questionIndex(itemIndex).questionText(text)
                            .contentVersion(version.getKey()).legacy(legacy).totalParticipants(players.size())
                            .unanswered(Math.max(0, players.size()-selected.size())).totalAnswers(selected.size())
                            .correctAnswers(correct).incorrectAnswers(incorrect)
                            .correctRate(selected.isEmpty() ? null : (double)correct/selected.size())
                            .incorrectRate(selected.isEmpty() ? null : (double)incorrect/selected.size())
                            .answerDistribution(distribution)
                            .answerBreakdown(legacy ? null : choices(type, items, index, selected)).build());
                }
            }catch(com.fasterxml.jackson.core.JsonProcessingException ex){throw new IllegalArgumentException("Dữ liệu lịch sử không đọc được",ex);}
        }
        return result;
    }

    private List<QuestionAnalysisDTO.AnswerChoice> choices(String type, JsonNode items, int index, List<QuestionAnswer> answers) {
        boolean quiz = type.equals("SPEED_QUIZ");
        if (!quiz && !type.equals("MATCHING_PAIR")) return null;
        JsonNode options = quiz ? items.get(index).path("options") : items;
        int correctIndex = quiz ? items.get(index).path("answer_index").asInt(-1) : index;
        Map<Integer, Integer> counts = new HashMap<>();
        for (int option = 0; option < options.size(); option++) {
            counts.put(quiz ? option : options.get(option).path("id").asInt(), 0);
        }
        for (QuestionAnswer answer : answers) {
            Integer choice = quiz ? answer.getSelectedAnswer() : matchingChoice(answer.getRawAnswer());
            if (choice == null || !counts.containsKey(choice)) return null;
            counts.merge(choice, 1, Integer::sum);
        }
        List<QuestionAnalysisDTO.AnswerChoice> result = new ArrayList<>();
        for (int option = 0; option < options.size(); option++) {
            JsonNode value = options.get(option);
            result.add(new QuestionAnalysisDTO.AnswerChoice(
                    quiz ? value.asText() : value.path("definition").asText(),
                    counts.get(quiz ? option : value.path("id").asInt()), option == correctIndex));
        }
        return result;
    }

    private Integer matchingChoice(String value) {
        try { return Integer.valueOf(value); }
        catch (NumberFormatException ignored) { return null; }
    }
}
