package com.fabulous.edu_minigame;

import com.fasterxml.jackson.databind.*;
import com.fabulous.edu_minigame.entity.*;
import com.fabulous.edu_minigame.entity.Enum.*;
import com.fabulous.edu_minigame.repository.*;
import com.fabulous.edu_minigame.security.*;
import com.fabulous.edu_minigame.service.PasswordResetMailer;
import com.fabulous.edu_minigame.service.SocketAccessService;
import com.fabulous.edu_minigame.service.GameRoomService;
import io.github.cdimascio.dotenv.Dotenv;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.*;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.mockito.ArgumentCaptor;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

/** Integration tests use an isolated, disposable PostgreSQL schema. */
@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
@TestInstance(TestInstance.Lifecycle.PER_CLASS)
class EduMinigameApplicationTests {
    private static final Dotenv ENV=Dotenv.configure().ignoreIfMissing().load();
    private static final String SCHEMA="edu_test_"+UUID.randomUUID().toString().replace("-","");
    private static final String TEST_JWT_KEY=Base64.getEncoder().encodeToString(new java.security.SecureRandom().generateSeed(32));
    private static final String URL="jdbc:postgresql://"+value("DB_HOST","localhost")+":"+value("DB_PORT","5432")+"/"+value("TEST_DB_NAME","postgres");
    private static String value(String key,String fallback){String value=System.getenv(key);if(value==null)value=ENV.get(key);return value==null?fallback:value;}
    private static Connection connection()throws SQLException{return DriverManager.getConnection(URL,value("DB_USERNAME","postgres"),value("DB_PASSWORD",null));}
    @DynamicPropertySource static void properties(DynamicPropertyRegistry properties)throws SQLException{
        try(Connection connection=connection();Statement sql=connection.createStatement()){sql.execute("CREATE SCHEMA "+SCHEMA);}
        properties.add("spring.datasource.url",()->URL+"?currentSchema="+SCHEMA);
        properties.add("spring.datasource.username",()->value("DB_USERNAME","postgres"));
        properties.add("spring.datasource.password",()->value("DB_PASSWORD",null));
        properties.add("spring.jpa.hibernate.ddl-auto",()->"create-drop");
        properties.add("spring.jpa.properties.hibernate.default_schema",()->SCHEMA);
        properties.add("jwt.secret",()->TEST_JWT_KEY);
        properties.add("app.scheduling.enabled",()->"false");
        properties.add("file.upload-dir",()->"target/test-uploads");
        properties.add("python.api.base-url",()->"http://localhost:1");
        properties.add("SIGNUP_INVITE_REQUIRED",()->"false");
    }
    @Autowired UserRepository users;
    @Autowired LectureRepository lectures;
    @Autowired GameArtifactRepository artifacts;
    @Autowired ParticipantScoreRepository participants;
    @Autowired GameRoomRepository rooms;
    @Autowired ObjectMapper mapper;
    @Autowired JwtUtil jwt;
    @Autowired PasswordEncoder encoder;
    @Autowired AccountTokenStore accountTokens;
    @Autowired SocketAccessService socketAccess;
    @Autowired GameRoomService gameRooms;
    @MockitoBean GoogleIdentityVerifier google;
    @MockitoBean PasswordResetMailer mailer;
    @Value("${local.server.port}") int port;
    private User teacher,other,admin;
    private String teacherToken,otherToken,adminToken;
    private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private static final String QUIZ="{\"timePerQuestion\":30,\"questions\":[{\"question\":\"What is TCP?\",\"options\":[\"Reliable\",\"Unreliable\",\"Wireless\",\"Hardware\"],\"answer_index\":0},{\"question\":\"What is UDP?\",\"options\":[\"Disk\",\"Datagram\",\"CPU\",\"GPU\"],\"answer_index\":1}]}";
    @BeforeAll void seed() throws Exception {
        try (Connection connection = connection(); Statement sql = connection.createStatement()) {
            sql.execute("SET search_path TO " + SCHEMA);
            sql.execute(Files.readString(Path.of("src/main/resources/db/migration/V5__account_recovery_and_google.sql")));
        }
        teacher=user(Role.EDUCATOR);other=user(Role.EDUCATOR);admin=user(Role.ADMIN);teacherToken=token(teacher);otherToken=token(other);adminToken=token(admin);
    }
    private User user(Role role){User user=new User();String id=UUID.randomUUID().toString();user.setUsername("teacher_"+id);user.setEmail(id+"@test.local");user.setPassword(encoder.encode("Test-password-123"));user.setRole(role);return users.save(user);}
    private String token(User user){return jwt.generateToken(new CustomUserDetails(user));}
    private GameArtifact artifact(String type,String json){Lecture lecture=new Lecture();lecture.setTitle("Test lecture");lecture.setFilePath("unused.pdf");lecture.setUser(teacher);lecture=lectures.save(lecture);GameArtifact game=new GameArtifact();game.setTitle("Test game");game.setArtifactType(type);game.setContentJson(json);game.setLecture(lecture);return artifacts.save(game);}
    private record Result(int status,JsonNode body){JsonNode data(){return body.path("data");}}
    private Result call(String method,String path,Object body,String auth,String participant)throws Exception{
        HttpRequest.Builder request=HttpRequest.newBuilder(URI.create("http://localhost:"+port+"/api"+path)).timeout(Duration.ofSeconds(15)).header("Content-Type","application/json").header("Origin","http://localhost:5173");
        if(auth!=null)request.header("Authorization","Bearer "+auth);if(participant!=null)request.header("X-Participant-Token",participant);
        request.method(method,body==null?HttpRequest.BodyPublishers.noBody():HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)));
        HttpResponse<String> response=http.send(request.build(),HttpResponse.BodyHandlers.ofString());JsonNode envelope=mapper.readTree(response.body());
        assertTrue(envelope.has("success"),"Missing envelope for "+path+": "+response.body());assertTrue(envelope.has("timestamp"));return new Result(response.statusCode(),envelope);
    }
    private String create(GameArtifact game,int max)throws Exception{Result result=call("POST","/rooms",Map.of("artifactId",game.getId(),"maxPlayers",max,"timeLimitSeconds",120),teacherToken,null);assertEquals(200,result.status,result.body.toString());return result.data().path("roomCode").asText();}
    private JsonNode join(String code)throws Exception{Result result=call("POST","/rooms/"+code+"/join",Map.of("playerName","Student"),null,null);assertEquals(200,result.status,result.body.toString());return result.data();}
    private Result state(JsonNode player)throws Exception{Result result=call("GET","/rooms/participants/"+player.path("participantId").asText()+"/state",null,null,player.path("participantToken").asText());assertEquals(200,result.status,result.body.toString());return result;}
    private Result submit(JsonNode player,Map<String,Object> answer)throws Exception{return call("POST","/rooms/participants/"+player.path("participantId").asText()+"/answers",answer,null,player.path("participantToken").asText());}

    @Test void contextLoads(){assertNotNull(rooms);}

    @Test void googleCannotTakeOverEmailAccountsAndConsumesEachChallenge() throws Exception {
        when(google.clientId()).thenReturn("test-google-client");
        User local = user(Role.EDUCATOR);
        String nonce = call("POST","/auth/google/challenge",null,null,null).data().path("nonce").asText();
        when(google.verify("collision")).thenReturn(new GoogleIdentityVerifier.Identity("local-sub", local.getEmail(), "Test", nonce));
        assertEquals(403,call("POST","/auth/google",Map.of("credential","collision"),null,null).status);
        assertEquals(400,call("POST","/auth/google",Map.of("credential","collision"),null,null).status);

        String linkNonce = call("POST","/users/google/challenge",null,token(local),null).data().path("nonce").asText();
        when(google.verify("link")).thenReturn(new GoogleIdentityVerifier.Identity("local-sub", local.getEmail(), "Test", linkNonce));
        assertEquals(200,call("POST","/users/google/link",Map.of("credential","link", "password","Test-password-123"),token(local),null).status);
        assertEquals("local-sub",users.findById(local.getId()).orElseThrow().getGoogleSubject());

        String signInNonce = call("POST","/auth/google/challenge",null,null,null).data().path("nonce").asText();
        when(google.verify("return")).thenReturn(new GoogleIdentityVerifier.Identity("local-sub", "changed@example.net", "Test", signInNonce));
        var signIn = call("POST","/auth/google",Map.of("credential","return"),null,null);
        assertEquals(200,signIn.status);
        assertEquals(local.getId().toString(),signIn.data().path("userId").asText());

        String newNonce = call("POST","/auth/google/challenge",null,null,null).data().path("nonce").asText();
        when(google.verify("new")).thenReturn(new GoogleIdentityVerifier.Identity("new-sub", "new-"+UUID.randomUUID()+"@example.net", "New", newNonce));
        var created = call("POST","/auth/google",Map.of("credential","new"),null,null);
        assertEquals(200,created.status);
        assertEquals("EDUCATOR",created.data().path("role").asText());
        assertFalse(users.findByGoogleSubject("new-sub").orElseThrow().isHasLocalPassword());
    }

    @Test void resetResponseIsGenericAndOneUseResetInvalidatesHttpAndSocketSessions() throws Exception {
        when(mailer.isConfigured()).thenReturn(true);
        User local = user(Role.EDUCATOR);
        String oldSession = token(local);
        String code = create(artifact("SPEED_QUIZ", QUIZ), 10);
        var ownedRoom = rooms.findByRoomCode(code).orElseThrow();
        ownedRoom.setHostUser(local);
        rooms.save(ownedRoom);
        var socket = socketAccess.authorize(code,null,null,oldSession);
        assertTrue(socketAccess.stillAllowed(code,socket));
        String path = "/auth/password-reset/request";
        var missing = call("POST",path,Map.of("email","unknown-"+UUID.randomUUID()+"@example.net"),null,null);
        var known = call("POST",path,Map.of("email",local.getEmail()),null,null);
        assertEquals(202,missing.status);
        assertEquals(202,known.status);
        assertEquals(missing.body.path("message"),known.body.path("message"));
        ArgumentCaptor<String> resetToken = ArgumentCaptor.forClass(String.class);
        verify(mailer,timeout(4000)).send(eq(local.getEmail()),resetToken.capture());
        String expired = accountTokens.issue("password_reset",local.getId(),local.getEmail(),Duration.ZERO);
        String secondary = accountTokens.issue("password_reset",local.getId(),local.getEmail(),Duration.ofMinutes(30));
        assertEquals(400,call("POST","/auth/password-reset/confirm",Map.of("token",expired,"password","Replacement-123"),null,null).status);
        var payload = Map.of("token",resetToken.getValue(),"password","Replacement-123");
        assertEquals(200,call("POST","/auth/password-reset/confirm",payload,null,null).status);
        assertEquals(400,call("POST","/auth/password-reset/confirm",payload,null,null).status);
        assertEquals(400,call("POST","/auth/password-reset/confirm",Map.of("token",secondary,"password","Replacement-123"),null,null).status);
        assertEquals(401,call("GET","/users/profile",null,oldSession,null).status);
        assertFalse(socketAccess.stillAllowed(code,socket));
        var oldLogin = call("POST","/auth/login",Map.of("email",local.getEmail(),"password","Test-password-123"),null,null);
        assertEquals(401,oldLogin.status);
        assertEquals("Email hoặc mật khẩu không chính xác",oldLogin.body.path("message").asText());
        var newLogin = call("POST","/auth/login",Map.of("email",local.getEmail().toUpperCase(Locale.ROOT),"password","Replacement-123"),null,null);
        assertEquals(200,newLogin.status);
        assertEquals(200,call("GET","/users/profile",null,newLogin.data().path("token").asText(),null).status);
    }

    @Test void openSignupCreatesAnEducatorWithoutAnInvite() throws Exception {
        Result policy=call("GET","/auth/signup-policy",null,null,null);
        assertEquals(200,policy.status);
        assertTrue(policy.data().has("inviteRequired"));
        assertFalse(policy.data().path("inviteRequired").asBoolean());

        String suffix=UUID.randomUUID().toString();
        Result signup=call("POST","/auth/register",Map.of(
                "username","Creator "+suffix,"email",suffix+"@test.local","password","Creator-password-123"),null,null);
        assertEquals(200,signup.status,signup.body.toString());
        assertEquals("EDUCATOR",signup.data().path("role").asText());
        assertFalse(signup.data().path("token").asText().isBlank());
    }

    @Test void quizSnapshotAuthorizationReplayAndExport()throws Exception{
        GameArtifact game=artifact("SPEED_QUIZ",QUIZ);String code=create(game,100);JsonNode player=join(code);
        assertEquals(403,call("PUT","/artifacts/"+game.getId(),Map.of("title","Stolen","contentJson",QUIZ),otherToken,null).status);
        assertEquals(403,call("POST","/rooms/"+code+"/start",null,otherToken,null).status);
        assertEquals(403,call("GET","/rooms/"+code+"/questions",null,null,null).status);
        String edited=QUIZ.replace("What is TCP?","Edited after room creation");
        assertEquals(200,call("PUT","/artifacts/"+game.getId(),Map.of("title","Edited","contentJson",edited),teacherToken,null).status);
        assertEquals(200,call("POST","/rooms/"+code+"/start",null,teacherToken,null).status);
        Result state=state(player);assertEquals("What is TCP?",state.data().path("content").path("question").path("question").asText());assertFalse(state.data().path("content").path("question").has("answer_index"));
        Map<String,Object> answer=Map.of("submissionId",UUID.randomUUID(),"questionIndex",0,"selectedAnswer",0);
        Result first=submit(player,answer),second=submit(player,answer);assertEquals(200,first.status,first.body.toString());assertTrue(first.data().path("score").asInt()>=10);assertEquals(first.data(),second.data());
        Map<String,Object> changed=new HashMap<>(answer);changed.put("selectedAnswer",1);assertEquals(409,submit(player,changed).status);
        assertEquals(403,call("POST","/rooms/participants/"+player.path("participantId").asText()+"/answers",answer,null,"wrong-token").status);
        assertNotEquals(200,call("POST","/rooms/participants/"+player.path("participantId").asText()+"/score",Map.of("scoreIncrease",99999),null,null).status);
        assertEquals(200,call("POST","/rooms/"+code+"/end",null,teacherToken,null).status);
        assertEquals(409,submit(player,Map.of("submissionId",UUID.randomUUID(),"questionIndex",1,"selectedAnswer",1)).status);
        Result excel=call("GET","/analytics/sessions/"+code+"/export/excel",null,teacherToken,null);assertEquals(200,excel.status,excel.body.toString());byte[] bytes=Base64.getDecoder().decode(excel.data().path("contentBase64").asText());assertEquals('P',bytes[0]);assertEquals('K',bytes[1]);
        Result lobbyExcel=call("GET","/rooms/"+code+"/export",null,teacherToken,null);
        assertEquals(200,lobbyExcel.status,lobbyExcel.body.toString());
        byte[] lobbyBytes=Base64.getDecoder().decode(lobbyExcel.data().path("contentBase64").asText());
        try (var workbook=new org.apache.poi.xssf.usermodel.XSSFWorkbook(new java.io.ByteArrayInputStream(lobbyBytes))) {
            assertNotNull(workbook.getSheet("Players"));
            assertEquals("Incorrect rate",workbook.getSheet("Question Analysis").getRow(0).getCell(8).getStringCellValue());
        }
        Result csv=call("GET","/analytics/sessions/"+code+"/export/csv?dataset=players",null,teacherToken,null);assertEquals(200,csv.status);byte[] csvBytes=Base64.getDecoder().decode(csv.data().path("contentBase64").asText());assertEquals((byte)0xEF,csvBytes[0]);
        assertEquals(403,call("GET","/analytics/sessions/"+code+"/questions",null,otherToken,null).status);
        var quizStats=call("GET","/analytics/sessions/"+code+"/questions",null,adminToken,null);
        assertEquals(200,quizStats.status);
        JsonNode choice=quizStats.data().get(0).path("answerBreakdown").get(0);
        assertEquals("Reliable",choice.path("label").asText());
        assertTrue(choice.path("correct").asBoolean());
        assertEquals(1,choice.path("count").asInt());
    }

    @Test void concurrentDuplicateSubmissionsDoNotDoubleScore()throws Exception{
        String code=create(artifact("SPEED_QUIZ",QUIZ),100);JsonNode player=join(code);call("POST","/rooms/"+code+"/start",null,teacherToken,null);state(player);
        Map<String,Object> answer=Map.of("submissionId",UUID.randomUUID(),"questionIndex",0,"selectedAnswer",0);
        List<CompletableFuture<Result>> pending=new ArrayList<>();for(int i=0;i<10;i++)pending.add(CompletableFuture.supplyAsync(()->{try{return submit(player,answer);}catch(Exception ex){throw new CompletionException(ex);}}));
        Set<Integer> scores=new HashSet<>();for(var task:pending){Result result=task.get(20,TimeUnit.SECONDS);assertEquals(200,result.status,result.body.toString());scores.add(result.data().path("score").asInt());}assertEquals(1,scores.size());assertEquals(1,state(player).data().path("currentIndex").asInt());call("POST","/rooms/"+code+"/end",null,teacherToken,null);
    }

    @Test void concurrentDifferentIdsCannotAnswerTheSameQuestionTwice()throws Exception{
        String code=create(artifact("SPEED_QUIZ",QUIZ),100);JsonNode player=join(code);call("POST","/rooms/"+code+"/start",null,teacherToken,null);state(player);
        List<CompletableFuture<Result>> tasks=new ArrayList<>();for(int i=0;i<10;i++)tasks.add(CompletableFuture.supplyAsync(()->{try{return submit(player,Map.of("submissionId",UUID.randomUUID(),"questionIndex",0,"selectedAnswer",0));}catch(Exception ex){throw new CompletionException(ex);}}));
        int accepted=0;for(var task:tasks){Result result=task.get(20,TimeUnit.SECONDS);if(result.status==200)accepted++;else assertEquals(409,result.status,result.body.toString());}
        assertEquals(1,accepted);Result stats=call("GET","/analytics/sessions/"+code+"/questions",null,teacherToken,null);assertEquals(1,stats.data().get(0).path("totalAnswers").asInt());call("POST","/rooms/"+code+"/end",null,teacherToken,null);
    }

    @Test void capacityIsEnforcedUnderConcurrentJoin()throws Exception{
        String code=create(artifact("SPEED_QUIZ",QUIZ),2);List<CompletableFuture<Result>> tasks=new ArrayList<>();for(int i=0;i<5;i++)tasks.add(CompletableFuture.supplyAsync(()->{try{return call("POST","/rooms/"+code+"/join",Map.of("playerName","Concurrent student"),null,null);}catch(Exception ex){throw new CompletionException(ex);}}));
        int accepted=0;for(var task:tasks){int status=task.get(20,TimeUnit.SECONDS).status;if(status==200)accepted++;else assertEquals(409,status);}assertEquals(2,accepted);
    }

    @Test void timerFinishesTheRoomAndKeepsTheServerLeaderboardAvailable() throws Exception {
        String code = create(artifact("SPEED_QUIZ", QUIZ), 5);
        join(code);
        assertEquals(200,call("POST","/rooms/"+code+"/start",null,teacherToken,null).status);
        GameRoom playing = rooms.findByRoomCode(code).orElseThrow();
        playing.setDeadline(Instant.now().minusSeconds(1));
        rooms.save(playing);
        gameRooms.expireRooms();
        assertEquals("FINISHED",call("GET","/rooms/"+code,null,null,null).data().path("status").asText());
        assertEquals(1,call("GET","/rooms/"+code+"/leaderboard",null,teacherToken,null).data().path("rankings").size());
    }

    @Test void matchingReportsFirstAttemptAndHidesPairMapping()throws Exception{
        String json="{\"pairs\":[{\"id\":1,\"term\":\"TCP\",\"definition\":\"Reliable\"},{\"id\":2,\"term\":\"UDP\",\"definition\":\"Datagram\"}],\"time_limit_seconds\":60}";
        String code=create(artifact("MATCHING_PAIR",json),30);JsonNode player=join(code);call("POST","/rooms/"+code+"/start",null,teacherToken,null);JsonNode content=state(player).data().path("content");String term=null,right=null,wrong=null;
        for(JsonNode card:content.path("terms"))if(card.path("text").asText().equals("TCP"))term=card.path("id").asText();
        for(JsonNode card:content.path("definitions")){if(card.path("text").asText().equals("Reliable"))right=card.path("id").asText();else wrong=card.path("id").asText();}
        assertNotEquals(term,right);assertFalse(content.has("termMap"));
        assertFalse(submit(player,Map.of("submissionId",UUID.randomUUID(),"termId",term,"definitionId",wrong)).data().path("lastCorrect").asBoolean());
        assertTrue(submit(player,Map.of("submissionId",UUID.randomUUID(),"termId",term,"definitionId",right)).data().path("lastCorrect").asBoolean());
        Result stats=call("GET","/analytics/sessions/"+code+"/questions",null,teacherToken,null);
        JsonNode tcp=stats.data().get(0);
        assertEquals(1,tcp.path("totalAnswers").asInt());
        assertEquals(0,tcp.path("correctRate").asDouble());
        assertEquals(1,tcp.path("incorrectRate").asDouble());
        assertEquals(1,tcp.path("incorrectAnswers").asInt());
        JsonNode wrongChoice=tcp.path("answerBreakdown").get(1);
        assertEquals("Datagram",wrongChoice.path("label").asText());
        assertEquals(1,wrongChoice.path("count").asInt());
        assertEquals(1,stats.data().get(1).path("unanswered").asInt());
        call("POST","/rooms/"+code+"/end",null,teacherToken,null);
    }

    @Test void crosswordDraftIsGradedOnTimeoutWithoutLeakingAnswers()throws Exception{
        Map<String,Object> draft=new LinkedHashMap<>();draft.put("size",10);List<Map<String,Object>> grid=new ArrayList<>();Map<String,String> cells=new HashMap<>();
        String word="PYTHON";for(int i=0;i<word.length();i++){grid.add(Map.of("row",5,"col",2+i,"letter",word.substring(i,i+1)));cells.put("5:"+(2+i),word.substring(i,i+1));}
        String down="TOAN";for(int i=1;i<down.length();i++){grid.add(Map.of("row",5+i,"col",4,"letter",down.substring(i,i+1)));cells.put((5+i)+":4",down.substring(i,i+1));}
        draft.put("grid",grid);draft.put("clues",List.of(Map.of("id",1,"number",1,"answer","PYTHON","clue","Programming language","direction","ACROSS","start_row",5,"start_col",2),Map.of("id",2,"number",2,"answer","TOAN","clue","School subject","direction","DOWN","start_row",5,"start_col",4)));draft.put("time_limit_seconds",30);
        String code=create(artifact("CROSSWORD",mapper.writeValueAsString(draft)),30);JsonNode player=join(code);call("POST","/rooms/"+code+"/start",null,teacherToken,null);Result initial=state(player);assertFalse(initial.data().path("content").path("clues").get(0).has("answer"));assertFalse(initial.data().path("content").path("grid").get(0).has("letter"));
        assertEquals(200,call("PUT","/rooms/participants/"+player.path("participantId").asText()+"/draft",Map.of("submissionId",UUID.randomUUID(),"cells",cells),null,player.path("participantToken").asText()).status);
        ParticipantScore participant=participants.findById(UUID.fromString(player.path("participantId").asText())).orElseThrow();participant.setDeadline(Instant.now().minusSeconds(1));participants.save(participant);
        Result done=state(player);assertTrue(done.data().path("completed").asBoolean());assertEquals(20,done.data().path("score").asInt());call("POST","/rooms/"+code+"/end",null,teacherToken,null);
        Result stats = call("GET","/analytics/sessions/"+code+"/questions",null,teacherToken,null);
        assertEquals(1,stats.data().get(0).path("correctAnswers").asInt());
        assertEquals(0,stats.data().get(0).path("incorrectAnswers").asInt());
        assertTrue(stats.data().get(0).path("answerBreakdown").isNull());
    }

    @Test void unknownRoutesAndInvalidTokensKeepTheEnvelope()throws Exception{
        assertEquals(404,call("GET","/missing-api",null,teacherToken,null).status);
        assertEquals(401,call("GET","/users/profile",null,"not-a-jwt",null).status);
    }

    @Test void timeoutIsReportedAsUnansweredInsteadOfAnAnswerChoice()throws Exception{
        String code=create(artifact("SPEED_QUIZ",QUIZ),30);JsonNode player=join(code);
        call("POST","/rooms/"+code+"/start",null,teacherToken,null);state(player);
        ParticipantScore participant=participants.findById(UUID.fromString(player.path("participantId").asText())).orElseThrow();
        participant.setDeadline(Instant.now().minusSeconds(1));participants.save(participant);state(player);
        Result stats=call("GET","/analytics/sessions/"+code+"/questions",null,teacherToken,null);
        JsonNode question=stats.data().get(0);
        assertEquals(0,question.path("totalAnswers").asInt());
        assertEquals(1,question.path("unanswered").asInt());
        assertTrue(question.path("correctRate").isNull());
        assertTrue(question.path("incorrectRate").isNull());
        Result csv=call("GET","/analytics/sessions/"+code+"/export/csv?dataset=questions",null,teacherToken,null);
        assertEquals(200,csv.status,csv.body.toString());
        byte[] csvBytes=Base64.getDecoder().decode(csv.data().path("contentBase64").asText());
        assertTrue(new String(csvBytes,StandardCharsets.UTF_8).contains("\"What is TCP?\",\"\",\"0\",\"1\",\"1\",\"false\""));
        call("POST","/rooms/"+code+"/end",null,teacherToken,null);
    }

    @Test void disabledTemplateBlocksNewRoomsButNotAnExistingRoom()throws Exception{
        GameArtifact game=artifact("SPEED_QUIZ",QUIZ);String existing=create(game,30);
        try{
            assertEquals(200,call("PUT","/admin/templates",Map.of("artifactType","SPEED_QUIZ","enabled",false,"defaultCount",6,"defaultSeconds",42),adminToken,null).status);
            assertEquals(409,call("POST","/rooms",Map.of("artifactId",game.getId(),"maxPlayers",30),teacherToken,null).status);
            assertEquals(200,call("POST","/rooms/"+existing+"/start",null,teacherToken,null).status);
            call("POST","/rooms/"+existing+"/end",null,teacherToken,null);
        }finally{call("PUT","/admin/templates",Map.of("artifactType","SPEED_QUIZ","enabled",true,"defaultCount",10,"defaultSeconds",15),adminToken,null);}
    }

    @Test void lockedAccountsAndLastAdminAreProtected()throws Exception{
        assertEquals(403,call("GET","/admin/users",null,teacherToken,null).status);
        User temporary=user(Role.EDUCATOR);String token=token(temporary);
        assertEquals(200,call("PUT","/admin/users/"+temporary.getId(),Map.of("enabled",false,"role","EDUCATOR"),adminToken,null).status);
        assertEquals(401,call("GET","/users/profile",null,token,null).status);
        assertEquals(409,call("PUT","/admin/users/"+admin.getId(),Map.of("enabled",false,"role","ADMIN"),adminToken,null).status);
    }

    @AfterAll void cleanup()throws SQLException{
        if(!SCHEMA.matches("edu_test_[a-f0-9]{32}"))throw new IllegalStateException("Unsafe test schema");
        try(Connection connection=connection();Statement sql=connection.createStatement()){sql.execute("DROP SCHEMA IF EXISTS "+SCHEMA+" CASCADE");}
    }
}
