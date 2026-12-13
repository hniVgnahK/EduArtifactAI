package com.fabulous.edu_minigame.service;

import com.fabulous.edu_minigame.entity.GameArtifact;
import com.fabulous.edu_minigame.entity.GameRoom;
import com.fabulous.edu_minigame.entity.User;

/** Resolves the authenticated account and enforces resource ownership. */
public interface AccessService {
    User currentUser();
    void requireArtifactOwner(GameArtifact artifact);
    void requireRoomHost(GameRoom room);
    void requireReportAccess(GameRoom room);
    boolean isAdmin();
}
