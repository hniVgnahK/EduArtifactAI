package com.fabulous.edu_minigame.dto.Response;
import com.fasterxml.jackson.databind.JsonNode;
public record AdminStatusResponse(long users,long artifacts,long rooms,long activeRooms,boolean databaseAvailable,boolean aiAvailable,JsonNode ai) {}
