package com.fabulous.edu_minigame.service.impl;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fabulous.edu_minigame.service.GameContentService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;

@Service
@RequiredArgsConstructor
public class GameContentServiceImpl implements GameContentService {
    private final ObjectMapper mapper;

    @Override
    public ObjectNode normalize(String type, String json) {
        try {
            JsonNode parsed = mapper.readTree(json);
            ObjectNode content;
            if (parsed.isArray() && "SPEED_QUIZ".equals(type)) {
                content = mapper.createObjectNode(); content.set("questions", parsed);
            } else if (parsed.isObject()) content = (ObjectNode) parsed;
            else throw new IllegalArgumentException("Nội dung trò chơi không hợp lệ");
            String key = switch (type) { case "SPEED_QUIZ" -> "questions"; case "MATCHING_PAIR" -> "pairs"; case "CROSSWORD" -> "clues"; default -> throw new IllegalArgumentException("Loại game không hợp lệ"); };
            JsonNode items = content.path(key);
            if (!items.isArray() || items.isEmpty() || items.size() > 50 || (!"SPEED_QUIZ".equals(type) && items.size() < 2)) throw new IllegalArgumentException("Số phần tử không hợp lệ");
            Set<Integer> ids = new HashSet<>(); Set<String> terms = new HashSet<>(); Set<String> definitions = new HashSet<>();
            for (JsonNode item : items) {
                if ("SPEED_QUIZ".equals(type)) {
                    requireText(item, "question");
                    JsonNode options = item.path("options");
                    if (!options.isArray() || options.size() != 4 || item.path("answer_index").asInt(-1) < 0 || item.path("answer_index").asInt() > 3) throw new IllegalArgumentException("Câu hỏi phải có 4 đáp án và một đáp án đúng");
                    Set<String> unique = new HashSet<>();
                    for (JsonNode option : options) if (!option.isTextual() || option.asText().isBlank() || !unique.add(option.asText().strip().toLowerCase(Locale.ROOT))) throw new IllegalArgumentException("Các lựa chọn không được rỗng hoặc trùng nhau");
                } else {
                    if (item.path("id").asInt(0) < 1 || !ids.add(item.path("id").asInt())) throw new IllegalArgumentException("ID phần tử không hợp lệ hoặc trùng nhau");
                    if ("MATCHING_PAIR".equals(type)) {
                        requireText(item, "term"); requireText(item, "definition");
                        if (!terms.add(item.path("term").asText().strip().toLowerCase(Locale.ROOT)) || !definitions.add(item.path("definition").asText().strip().toLowerCase(Locale.ROOT))) throw new IllegalArgumentException("Thuật ngữ hoặc định nghĩa trùng nhau");
                    } else {
                        requireText(item, "answer"); requireText(item, "clue");
                        if (!terms.add(item.path("answer").asText().toUpperCase(Locale.ROOT))) throw new IllegalArgumentException("Đáp án ô chữ bị trùng");
                    }
                }
            }
            String timeKey = "SPEED_QUIZ".equals(type) ? "timePerQuestion" : "time_limit_seconds";
            int seconds = content.path(timeKey).asInt("SPEED_QUIZ".equals(type) ? 15 : "MATCHING_PAIR".equals(type) ? 60 : 300);
            if (seconds < ("SPEED_QUIZ".equals(type) ? 5 : 30) || seconds > ("SPEED_QUIZ".equals(type) ? 120 : 600)) throw new IllegalArgumentException("Thời gian không hợp lệ");
            content.put(timeKey, seconds);
            if ("CROSSWORD".equals(type)) validateCrossword(content);
            return content;
        } catch (com.fasterxml.jackson.core.JsonProcessingException ex) { throw new IllegalArgumentException("JSON trò chơi không hợp lệ", ex); }
    }

    private void requireText(JsonNode node, String field) {
        if (!node.path(field).isTextual() || node.path(field).asText().isBlank()) throw new IllegalArgumentException("Thiếu nội dung: " + field);
    }

    private void validateCrossword(ObjectNode content) {
        int size = content.path("size").asInt();
        if (!Set.of(10,12,15).contains(size) || !content.path("grid").isArray()) throw new IllegalArgumentException("Lưới ô chữ không hợp lệ");
        Map<String,String> cells = new HashMap<>();
        for (JsonNode cell : content.path("grid")) {
            int row=cell.path("row").asInt(-1), col=cell.path("col").asInt(-1);
            String letter=cell.path("letter").asText();
            if (row<0 || col<0 || row>=size || col>=size || letter.codePointCount(0, letter.length())!=1 || cells.put(row+":"+col,letter)!=null) throw new IllegalArgumentException("Ô chữ sai tọa độ hoặc trùng");
        }
        for (JsonNode clue:content.path("clues")) {
            String answer=clue.path("answer").asText(); String direction=clue.path("direction").asText();
            if (!Set.of("ACROSS","DOWN").contains(direction)) throw new IllegalArgumentException("Hướng ô chữ không hợp lệ");
            for(int i=0;i<answer.length();i++) {
                int row=clue.path("start_row").asInt(-1)+(direction.equals("DOWN")?i:0), col=clue.path("start_col").asInt(-1)+(direction.equals("ACROSS")?i:0);
                if (!String.valueOf(answer.charAt(i)).equalsIgnoreCase(cells.get(row+":"+col))) throw new IllegalArgumentException("Đáp án không khớp lưới ô chữ");
            }
        }
    }

    @Override
    public String version(String json) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(json.getBytes(StandardCharsets.UTF_8))); }
        catch (java.security.NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }
}
