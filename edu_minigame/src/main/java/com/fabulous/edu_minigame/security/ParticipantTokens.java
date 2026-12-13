package com.fabulous.edu_minigame.security;

import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.*;

/** Opaque guest credentials cannot be used as educator credentials. */
public final class ParticipantTokens {
    private ParticipantTokens() {}
    public static String create() { byte[] bytes=new byte[32];new SecureRandom().nextBytes(bytes);return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes); }
    public static String hash(String token) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8))); }
        catch(NoSuchAlgorithmException ex) { throw new IllegalStateException(ex); }
    }
    public static boolean matches(String token,String hash) {
        return token!=null && hash!=null && MessageDigest.isEqual(hash(token).getBytes(StandardCharsets.US_ASCII),hash.getBytes(StandardCharsets.US_ASCII));
    }
}
