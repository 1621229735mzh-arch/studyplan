package com.kaoyan.study.learning;

import com.kaoyan.study.learning.dto.StudyRecordCreateRequest;
import com.kaoyan.study.learning.service.StudyRecordService;
import com.kaoyan.study.plan.entity.Task;
import com.kaoyan.study.plan.service.TaskService;
import com.kaoyan.study.settings.dto.StudyUnitRequest;
import com.kaoyan.study.settings.dto.SubjectRequest;
import com.kaoyan.study.settings.service.StudyUnitService;
import com.kaoyan.study.settings.service.SubjectService;
import com.kaoyan.study.support.HttpTestClient;
import com.kaoyan.study.support.MySqlTestSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import static org.assertj.core.api.Assertions.assertThat;

/** HTTP validation and real MySQL idempotency/rollback regression. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "app.preset-account.username=kaoyan", "app.preset-account.password=test-only-password"})
class LearningRecordSafetyIntegrationTest {
    @DynamicPropertySource
    static void db(DynamicPropertyRegistry registry) { MySqlTestSupport.registerDataSource(registry); }

    @LocalServerPort int port;
    @Autowired SubjectService subjects;
    @Autowired StudyUnitService units;
    @Autowired TaskService tasks;
    @Autowired StudyRecordService records;
    HttpTestClient client;
    Task task;
    LocalDate date = LocalDate.of(2026, 10, 18);

    @BeforeEach
    void setup() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);
        var subject = subjects.create(new SubjectRequest("安全回归-" + suffix, null, null, 0, true));
        var unit = units.create(new StudyUnitRequest("量-" + suffix, 0, true));
        task = tasks.create(subject.getId(), unit.getId(), "记录安全", null);
        client = new HttpTestClient("http://127.0.0.1:" + port);
        assertThat(client.post("/api/auth/login", """
                {"username":"kaoyan","password":"test-only-password"}
                """, client.fetchCsrfToken()).status()).isEqualTo(200);
    }

    String body(String amount, String token) {
        return """
                {"taskId":%d,"recordDate":"%s","amount":%s,"content":"原内容","clientToken":"%s"}
                """.formatted(task.getId(), date, amount, token);
    }

    HttpTestClient.Response post(String body) {
        return client.post("/api/learning/records", body, client.fetchCsrfToken());
    }

    @ParameterizedTest
    @ValueSource(strings = {"amount", "task", "date", "content", "note", "duration"})
    void changedPayloadCannotSilentlyReturnTheOriginalRecord(String field) {
        String original = body("1", UUID.randomUUID().toString());
        assertThat(post(original).status()).isEqualTo(201);
        String changed = switch (field) {
            case "amount" -> original.replace("\"amount\":1", "\"amount\":2");
            case "task" -> original.replace("\"taskId\":" + task.getId(), "\"taskId\":null");
            case "date" -> original.replace(date.toString(), date.plusDays(1).toString());
            case "content" -> original.replace("原内容", "新内容");
            case "note" -> original.replace("\"content\"", "\"note\":\"新复盘\",\"content\"");
            case "duration" -> original.replace("\"content\"", "\"durationMinutes\":10,\"content\"");
            default -> throw new IllegalArgumentException(field);
        };
        var retry = post(changed);
        assertThat(retry.status()).as(retry.body()).isEqualTo(409);
        assertThat(retry.string("$.code")).isEqualTo("TOKEN_REUSED");
        assertThat(records.list(date, date.plusDays(1), task.getId(), null)).hasSize(1);
        assertThat(tasks.progress(task.getId()).completedAmount()).isEqualByComparingTo("1");
    }

    @Test
    void deletedTokenReturnsConflictAndDoesNotResurrectTheRecord() {
        String original = body("1", UUID.randomUUID().toString());
        var saved = post(original);
        long id = saved.number("$.id").longValue();
        records.delete(id, saved.number("$.version").longValue());
        var retry = post(original);
        assertThat(retry.status()).as(retry.body()).isEqualTo(409);
        assertThat(retry.string("$.code")).isEqualTo("TOKEN_REUSED");
        assertThat(records.list(date, date, task.getId(), null)).isEmpty();
        assertThat(tasks.progress(task.getId()).completedAmount()).isEqualByComparingTo("0");
    }

    @ParameterizedTest
    @ValueSource(strings = {"100000000", "1.0000001"})
    void invalidCreateAmountIsRejectedBeforeTheDatabase(String amount) {
        var result = post(body(amount, UUID.randomUUID().toString()));
        assertThat(result.status()).as(result.body()).isEqualTo(400);
        assertThat(result.string("$.code")).isEqualTo("VALIDATION_FAILED");
        assertThat(records.list(date, date, task.getId(), null)).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings = {"100000000", "1.0000001"})
    void invalidUpdateLeavesTheOriginalAmountAndVersion(String amount) {
        var saved = post(body("1", UUID.randomUUID().toString()));
        long id = saved.number("$.id").longValue();
        String update = body(amount, "unused").replace("\"content\"", "\"version\":0,\"content\"");
        var result = client.put("/api/learning/records/" + id, update, client.fetchCsrfToken());
        assertThat(result.status()).as(result.body()).isEqualTo(400);
        assertThat(result.string("$.code")).isEqualTo("VALIDATION_FAILED");
        assertThat(records.get(id).amount()).isEqualByComparingTo("1");
        assertThat(records.get(id).version()).isZero();
    }

    @Test
    void dayProgressUsesTheSameStorageLimit() {
        var result = client.post("/api/learning/records/day-progress", """
                {"date":"%s","taskId":%d,"completionPercent":100,"revision":"snapshot",
                 "clientToken":"%s","actualAmount":100000000}
                """.formatted(date, task.getId(), UUID.randomUUID()), client.fetchCsrfToken());
        assertThat(result.status()).as(result.body()).isEqualTo(400);
        assertThat(result.string("$.code")).isEqualTo("VALIDATION_FAILED");
    }

    @Test
    void maximumAmountAndEquivalentRetryRemainSupported() {
        String token = UUID.randomUUID().toString();
        var saved = post(body("99999999.999999", token));
        assertThat(saved.status()).as(saved.body()).isEqualTo(201);
        assertThat(post(body("99999999.999999", token)).number("$.id")).isEqualTo(saved.number("$.id"));
        String otherToken = UUID.randomUUID().toString();
        var first = post(body("1.0", otherToken));
        String equivalent = body("1.000000", otherToken).replace("\"content\"",
                "\"subjectId\":" + task.getSubjectId() + ",\"unitId\":" + task.getUnitId() + ",\"content\"");
        assertThat(post(equivalent).number("$.id")).isEqualTo(first.number("$.id"));
    }

    @Test
    void concurrentIdenticalSubmissionsCountOnlyOnce() throws Exception {
        var request = new StudyRecordCreateRequest(task.getId(), null, null, date, BigDecimal.ONE,
                null, "并发", null, UUID.randomUUID().toString());
        var start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            java.util.concurrent.Callable<Long> submit = () -> { start.await(); return records.create(request).id(); };
            var first = executor.submit(submit);
            var second = executor.submit(submit);
            start.countDown();
            assertThat(first.get(15, TimeUnit.SECONDS)).isEqualTo(second.get(15, TimeUnit.SECONDS));
        }
        assertThat(records.list(date, date, task.getId(), null)).hasSize(1);
        assertThat(tasks.progress(task.getId()).completedAmount()).isEqualByComparingTo("1");
    }
}
