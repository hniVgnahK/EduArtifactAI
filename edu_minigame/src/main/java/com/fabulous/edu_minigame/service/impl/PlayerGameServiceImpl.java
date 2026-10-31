package com.fabulous.edu_minigame.service.impl;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.*;
import com.fabulous.edu_minigame.dto.Request.SubmitAnswerRequest;
import com.fabulous.edu_minigame.dto.Response.PlayerStateResponse;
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

@Service
@RequiredArgsConstructor
@Slf4j
public class PlayerGameServiceImpl implements PlayerGameService {
    private final ParticipantScoreRepository participants;
    private final GameRoomRepository rooms;
    private final QuestionAnswerRepository answers;
    private final AnswerSubmissionRepository submissions;
    private final ObjectMapper mapper;
    private final Clock clock;
    private final GameContentService contents;
    private final RoomEvents events;

    private ParticipantScore lock(UUID id,String token) {
        String code=participants.findRoomCodeByParticipantId(id).orElseThrow(()->new ResourceNotFoundException("Không tìm thấy người chơi"));
        // Every mutating flow takes the room lock before participant locks to avoid lock inversion.
        GameRoom room=rooms.lockByCode(code).orElseThrow();
        ParticipantScore player=participants.lockById(id).orElseThrow();
        if(!ParticipantTokens.matches(token,player.getTokenHash())) throw new ForbiddenException("Token người chơi không hợp lệ");
        if(room.getEndedAt()!=null && clock.instant().isAfter(room.getEndedAt().plus(Duration.ofHours(24)))) throw new ForbiddenException("Phiên người chơi đã hết hạn");
        if(room.getSnapshotContent()==null || !player.isServerVerified()) throw new ConflictException("Phòng cũ chỉ hỗ trợ xem lịch sử. Hãy tạo phòng mới.");
        if(room.getStatus()==RoomStatus.PLAYING && !clock.instant().isBefore(room.getDeadline())) finishRoom(room,room.getDeadline());
        return player;
    }

    private ObjectNode content(GameRoom room) { return object(room.getSnapshotContent()); }
    private ObjectNode object(String json) {
        try { return (ObjectNode)mapper.readTree(json==null?"{}":json); }
        catch(Exception ex) { throw new ConflictException("Nội dung phòng không hợp lệ"); }
    }
    private String type(ParticipantScore player) { return player.getGameRoom().getSnapshotType(); }
    private int count(ParticipantScore player) { return content(player.getGameRoom()).path(switch(type(player)){case "SPEED_QUIZ"->"questions";case "MATCHING_PAIR"->"pairs";default->"clues";}).size(); }
    private Instant min(Instant a,Instant b) { return a.isBefore(b)?a:b; }

    private void initialize(ParticipantScore player,Instant now) {
        if(player.getQuestionStartedAt()!=null || player.getGameRoom().getStatus()!=RoomStatus.PLAYING) return;
        ObjectNode source=content(player.getGameRoom());
        player.setQuestionStartedAt(now); player.setAvailableAt(now);
        int seconds=source.path(type(player).equals("SPEED_QUIZ")?"timePerQuestion":"time_limit_seconds").asInt(type(player).equals("SPEED_QUIZ")?15:300);
        player.setDeadline(min(now.plusSeconds(seconds),player.getGameRoom().getDeadline()));
        ObjectNode progress=object(player.getProgressJson());
        if(type(player).equals("MATCHING_PAIR")) {
            ObjectNode definitions=mapper.createObjectNode(),terms=mapper.createObjectNode();
            for(JsonNode pair:source.path("pairs")) { terms.put(UUID.randomUUID().toString(),pair.path("id").asInt());definitions.put(UUID.randomUUID().toString(),pair.path("id").asInt()); }
            progress.set("termMap",terms);progress.set("definitionMap",definitions);progress.set("matched",mapper.createArrayNode());
        }
        progress.set("cells",mapper.createObjectNode()); player.setProgressJson(progress.toString());
    }

    @Override @Transactional
    public PlayerStateResponse state(UUID id,String token) {
        ParticipantScore player=lock(id,token);
        initialize(player,clock.instant());
        expirePlayer(player,clock.instant());
        participants.save(player);
        return view(player,null);
    }

    @Override @Transactional
    public PlayerStateResponse submit(UUID id,String token,SubmitAnswerRequest request) {
        ParticipantScore player=lock(id,token);
        String hash=contents.version(write(request));
        var prior=submissions.findByParticipantIdAndSubmissionId(id,request.getSubmissionId());
        if(prior.isPresent()) {
            if(!hash.equals(prior.get().getRequestHash())) throw new ConflictException("submissionId đã được dùng cho nội dung khác");
            try { return mapper.readValue(prior.get().getResponseJson(),PlayerStateResponse.class); }
            catch(Exception ex){throw new IllegalStateException(ex);}
        }
        if(player.getGameRoom().getStatus()!=RoomStatus.PLAYING || player.isCompleted()) throw new ConflictException("Lượt chơi đã kết thúc");
        Instant now=clock.instant(); initialize(player,now);
        if(!now.isBefore(player.getDeadline())) {
            expirePlayer(player,now); participants.save(player);
            return saveSubmission(player,request,hash,view(player,false));
        }
        Boolean correct;
        if(type(player).equals("SPEED_QUIZ")) correct=quiz(player,request,now);
        else if(type(player).equals("MATCHING_PAIR")) correct=matching(player,request,now);
        else { if(request.getCells()!=null) saveCells(player,request.getCells()); finishCrossword(player,now); correct=null; }
        participants.save(player);
        changed(player);
        log.debug("Answer stored participant={} type={}",id,type(player));
        return saveSubmission(player,request,hash,view(player,correct));
    }

    private PlayerStateResponse saveSubmission(ParticipantScore player,SubmitAnswerRequest request,String hash,PlayerStateResponse result) {
        AnswerSubmission submission=new AnswerSubmission();submission.setParticipant(player);submission.setSubmissionId(request.getSubmissionId());submission.setRequestHash(hash);submission.setResponseJson(write(result));submissions.save(submission);return result;
    }

    private String write(Object value) {
        try {return mapper.writeValueAsString(value);}catch(Exception ex){throw new IllegalArgumentException("Dữ liệu không hợp lệ",ex);}
    }

    @Override @Transactional
    public PlayerStateResponse saveDraft(UUID id,String token,SubmitAnswerRequest request) {
        ParticipantScore player=lock(id,token); initialize(player,clock.instant());
        expirePlayer(player,clock.instant());
        if(!type(player).equals("CROSSWORD")) throw new IllegalArgumentException("Chỉ Crossword hỗ trợ bản nháp");
        if(player.isCompleted() || player.getGameRoom().getStatus()!=RoomStatus.PLAYING) throw new ConflictException("Lượt chơi đã kết thúc");
        saveCells(player,Objects.requireNonNullElse(request.getCells(),Map.of()));participants.save(player);
        return view(player,null);
    }

    private void saveCells(ParticipantScore player,Map<String,String> cells) {
        Set<String> positions=new HashSet<>();
        for(JsonNode cell:content(player.getGameRoom()).path("grid")) positions.add(cell.path("row").asInt()+":"+cell.path("col").asInt());
        ObjectNode saved=mapper.createObjectNode();
        cells.forEach((key,value)->{if(!positions.contains(key) || value==null || value.codePointCount(0,value.length())>1 || (!value.isBlank() && !Character.isLetter(value.codePointAt(0))))throw new IllegalArgumentException("Ô chữ không hợp lệ"); saved.put(key,value.toUpperCase(Locale.ROOT));});
        ObjectNode progress=object(player.getProgressJson());progress.set("cells",saved);player.setProgressJson(progress.toString());
    }

    private boolean quiz(ParticipantScore player,SubmitAnswerRequest request,Instant now) {
        if(request.getQuestionIndex()==null || request.getQuestionIndex()!=player.getCurrentIndex()) throw new ConflictException("Câu hỏi không còn hiệu lực");
        if(now.isBefore(player.getAvailableAt())) throw new ConflictException("Đang chuyển câu");
        JsonNode question=content(player.getGameRoom()).path("questions").get(player.getCurrentIndex());
        int selected=Objects.requireNonNullElse(request.getSelectedAnswer(),-1);
        boolean correct=selected==question.path("answer_index").asInt();
        int seconds=content(player.getGameRoom()).path("timePerQuestion").asInt(15);
        long elapsed=Duration.between(player.getQuestionStartedAt(),now).toMillis();
        int streak=correct?player.getStreak()+1:0;
        int points=correct?quizPoints(seconds,elapsed,streak):0;
        player.setScore(player.getScore()+points);player.setStreak(streak);
        record(player,player.getCurrentIndex(),selected,correct,String.valueOf(selected));
        advanceQuiz(player,now);return correct;
    }

    public static int quizPoints(int seconds,long elapsedMillis,int streak) {
        double remaining=Math.max(0,Math.min(1,1-(double)elapsedMillis/(seconds*1000L)));
        return 10+(int)Math.floor(5*remaining)+2*Math.min(Math.max(0,streak-1),5);
    }

    private void advanceQuiz(ParticipantScore player,Instant now) {
        player.setCurrentIndex(player.getCurrentIndex()+1);
        if(player.getCurrentIndex()>=count(player)){complete(player,now);return;}
        Instant next=now.plusMillis(1500);player.setAvailableAt(next);player.setQuestionStartedAt(next);
        player.setDeadline(min(next.plusSeconds(content(player.getGameRoom()).path("timePerQuestion").asInt(15)),player.getGameRoom().getDeadline()));
    }

    private boolean matching(ParticipantScore player,SubmitAnswerRequest request,Instant now) {
        ObjectNode progress=object(player.getProgressJson());
        JsonNode term=progress.path("termMap").get(Objects.requireNonNullElse(request.getTermId(),""));
        JsonNode definition=progress.path("definitionMap").get(Objects.requireNonNullElse(request.getDefinitionId(),""));
        if(term==null || definition==null) throw new IllegalArgumentException("Thẻ ghép không hợp lệ");
        ArrayNode matched=(ArrayNode)progress.get("matched");
        Set<Integer> matchedIds=new HashSet<>();matched.forEach(item->matchedIds.add(item.asInt()));
        if(matchedIds.contains(term.asInt()) || matchedIds.contains(definition.asInt())) throw new ConflictException("Thẻ đã được ghép");
        boolean correct=term.asInt()==definition.asInt();
        // The first attempt measures understanding; later attempts only affect completion.
        if(answers.findByParticipantScoreIdAndQuestionIndex(player.getId(),term.asInt()).isEmpty()) record(player,term.asInt(),null,correct,definition.asText());
        if(correct){matched.add(term.asInt());player.setScore(player.getScore()+10);player.setStreak(matched.size());}
        player.setProgressJson(progress.toString());
        if(matched.size()==count(player)) {
            long total=Math.max(1,Duration.between(player.getQuestionStartedAt(),player.getDeadline()).toMillis());
            long remaining=Math.max(0,Duration.between(now,player.getDeadline()).toMillis());
            player.setScore(player.getScore()+(int)Math.floor(5.0*remaining/total));complete(player,now);
        }
        return correct;
    }

    private void record(ParticipantScore player,int index,Integer selected,boolean correct,String raw) {
        QuestionAnswer answer=new QuestionAnswer();answer.setParticipantScore(player);answer.setGameArtifact(player.getGameRoom().getGameArtifact());answer.setQuestionIndex(index);answer.setSelectedAnswer(selected);answer.setIsCorrect(correct);answer.setRawAnswer(raw);answer.setAnsweredAt(LocalDateTime.ofInstant(clock.instant(),ZoneOffset.UTC));answers.save(answer);
    }

    private void complete(ParticipantScore player,Instant now) {
        player.setCompleted(true);player.setSubmissionTime(LocalDateTime.ofInstant(now,ZoneOffset.UTC));
        player.setTimeSpent((int)Math.max(0,Duration.between(player.getGameRoom().getStartedAt(),now).toSeconds()));
    }

    private void finishCrossword(ParticipantScore player,Instant now) {
        JsonNode cells=object(player.getProgressJson()).path("cells");
        int points=0;
        for(JsonNode clue:content(player.getGameRoom()).path("clues")) {
            String expected=clue.path("answer").asText();StringBuilder actual=new StringBuilder();
            for(int i=0;i<expected.length();i++){
                int row=clue.path("start_row").asInt()+(clue.path("direction").asText().equals("DOWN")?i:0);
                int col=clue.path("start_col").asInt()+(clue.path("direction").asText().equals("ACROSS")?i:0);
                actual.append(cells.path(row+":"+col).asText(" "));
            }
            boolean correct=expected.equalsIgnoreCase(actual.toString());if(correct)points+=10;
            record(player,clue.path("id").asInt(),null,correct,actual.toString());
        }
        player.setScore(points);complete(player,now);
    }

    private void expirePlayer(ParticipantScore player,Instant now) {
        if(player.isCompleted() || player.getDeadline()==null) return;
        boolean changed=false;
        if(type(player).equals("SPEED_QUIZ")) {
            while(!player.isCompleted() && !now.isBefore(player.getDeadline())) {
                Instant timedOut=player.getDeadline();
                record(player,player.getCurrentIndex(),-1,false,"timeout");player.setStreak(0);
                advanceQuiz(player,timedOut);changed=true;
                if(!timedOut.isBefore(player.getGameRoom().getDeadline())){complete(player,timedOut);break;}
            }
        } else if(!now.isBefore(player.getDeadline())) {
            if(type(player).equals("CROSSWORD")) finishCrossword(player,player.getDeadline());else complete(player,player.getDeadline());changed=true;
        }
        if(changed)changed(player);
    }

    @Override
    public void finishRoom(GameRoom room,Instant now) {
        if(room.getStatus()==RoomStatus.FINISHED)return;
        for(ParticipantScore item:participants.findByGameRoom(room)) {
            ParticipantScore player=participants.lockById(item.getId()).orElseThrow();
            if(!player.isCompleted() && player.isServerVerified()) {
                initialize(player,room.getStartedAt()==null?now:room.getStartedAt());
                if(type(player).equals("CROSSWORD"))finishCrossword(player,now);
                else {expirePlayer(player,now);if(!player.isCompleted())complete(player,now);}
                participants.save(player);
            }
        }
        room.setStatus(RoomStatus.FINISHED);room.setEndedAt(now);rooms.save(room);
        events.publish(room.getRoomCode(),"game_ended",Map.of("roomCode",room.getRoomCode()));
        events.publish(room.getRoomCode(),"analytics_updated",Map.of());
    }

    private void changed(ParticipantScore player) {
        events.publish(player.getGameRoom().getRoomCode(),"score_update",Map.of("participantId",player.getId().toString(),"score",player.getScore()));
        events.publish(player.getGameRoom().getRoomCode(),"analytics_updated",Map.of());
    }

    private PlayerStateResponse view(ParticipantScore player,Boolean lastCorrect) {
        GameRoom room=player.getGameRoom();ObjectNode source=content(room);ObjectNode visible=mapper.createObjectNode();ObjectNode progress=object(player.getProgressJson());ObjectNode publicProgress=mapper.createObjectNode();
        if(room.getStatus()==RoomStatus.PLAYING && !player.isCompleted() && player.getQuestionStartedAt()!=null) {
            if(type(player).equals("SPEED_QUIZ")) {
                if(!clock.instant().isBefore(player.getAvailableAt())) { ObjectNode q=((ObjectNode)source.path("questions").get(player.getCurrentIndex())).deepCopy();q.remove(List.of("answer_index","source_refs"));visible.set("question",q); }
                visible.put("timePerQuestion",source.path("timePerQuestion").asInt(15));
            } else if(type(player).equals("MATCHING_PAIR")) {
                ArrayNode terms=mapper.createArrayNode(),definitions=mapper.createArrayNode();Set<Integer> matched=new HashSet<>();progress.path("matched").forEach(n->matched.add(n.asInt()));
                Map<Integer,JsonNode> pairs=new HashMap<>();source.path("pairs").forEach(pair->pairs.put(pair.path("id").asInt(),pair));
                progress.path("termMap").fields().forEachRemaining(e->{if(!matched.contains(e.getValue().asInt())){ObjectNode node=mapper.createObjectNode();node.put("id",e.getKey());node.put("text",pairs.get(e.getValue().asInt()).path("term").asText());terms.add(node);}});
                List<ObjectNode> shuffled=new ArrayList<>();
                progress.path("definitionMap").fields().forEachRemaining(e->{if(!matched.contains(e.getValue().asInt())){ObjectNode node=mapper.createObjectNode();node.put("id",e.getKey());node.put("text",pairs.get(e.getValue().asInt()).path("definition").asText());shuffled.add(node);}});
                shuffled.sort(Comparator.comparing(n->n.path("id").asText()));shuffled.forEach(definitions::add);
                visible.set("terms",terms);visible.set("definitions",definitions);publicProgress.put("matchedCount",matched.size());
            } else {
                visible.put("size",source.path("size").asInt());ArrayNode grid=mapper.createArrayNode(),clues=mapper.createArrayNode();
                source.path("grid").forEach(cell->{ObjectNode blank=((ObjectNode)cell).deepCopy();blank.remove("letter");grid.add(blank);});
                source.path("clues").forEach(clue->{ObjectNode blank=((ObjectNode)clue).deepCopy();blank.put("length",blank.path("answer").asText().length());blank.remove(List.of("answer","source_refs"));clues.add(blank);});
                visible.set("grid",grid);visible.set("clues",clues);publicProgress.set("cells",progress.path("cells"));
            }
        }
        visible.put("durationSeconds",source.path(type(player).equals("SPEED_QUIZ")?"timePerQuestion":"time_limit_seconds").asInt(300));
        return new PlayerStateResponse(player.getId(),room.getSnapshotTitle(),type(player),room.getRoomCode(),room.getStatus().name(),player.isCompleted(),player.getScore(),player.getStreak(),player.getCurrentIndex(),count(player),clock.instant(),player.getDeadline(),player.getAvailableAt(),visible,publicProgress,lastCorrect);
    }
}
