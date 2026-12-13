package com.fabulous.edu_minigame.service;

import com.fasterxml.jackson.databind.node.ObjectNode;

/** Validates teacher content and supplies explicit defaults for legacy artifacts. */
public interface GameContentService {
    ObjectNode normalize(String type, String json);
    String version(String json);
}
