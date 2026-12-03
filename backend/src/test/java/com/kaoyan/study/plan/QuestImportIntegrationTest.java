package com.kaoyan.study.plan;

import com.kaoyan.study.common.exception.ConflictException;
import com.kaoyan.study.learning.dto.StudyRecordCreateRequest;
import com.kaoyan.study.learning.service.StudyRecordService;
import com.kaoyan.study.plan.dto.*;
import com.kaoyan.study.plan.service.*;
import com.kaoyan.study.review.dto.ReviewItemCreateRequest;
import com.kaoyan.study.review.service.*;
import com.kaoyan.study.settings.dto.*;
import com.kaoyan.study.settings.service.*;
import com.kaoyan.study.support.*;
import com.kaoyan.study.today.service.TodayService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.*;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;
import java.math.BigDecimal;
import java.nio.file.*;
import java.time.LocalDate;
import java.util.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
        "app.preset-account.username=kaoyan", "app.preset-account.password=test-only-password"})
@WithMockUser(username="kaoyan")
class QuestImportIntegrationTest {
    @DynamicPropertySource static void db(DynamicPropertyRegistry registry) { MySqlTestSupport.registerDataSource(registry); }
    @Autowired QuestImportService imports;
    @Autowired PlanImportService standardImports;
    @Autowired TaskService tasks;
    @Autowired TaskActivityService activities;
    @Autowired TaskQuestService taskQuests;
    @Autowired ReviewQuestService reviewQuests;
    @Autowired StudyRecordService records;
    @Autowired ReviewService reviews;
    @Autowired SubjectService subjects;
    @Autowired StudyUnitService units;
    @Autowired DailyPlanService daily;
    @Autowired TodayService today;
    @Autowired StudyDay studyDay;
    @Autowired JdbcTemplate jdbc;
    @Autowired PlatformTransactionManager transactions;
    @LocalServerPort int port;
    final JsonMapper json=JsonMapper.builder().build();
    record Fixture(Long main,Long daily,Long laterReview,Long review,LocalDate date,String document) {}

    Fixture fixture() {
        String suffix=UUID.randomUUID().toString().substring(0,8);
        String subject="期末-"+suffix;
        var s=subjects.create(new SubjectRequest(subject,null,null,0,true));
        var u=units.create(new StudyUnitRequest("题-"+suffix,0,true));
        var main=tasks.create(s.getId(),u.getId(),"原主线-"+suffix,BigDecimal.ONE);
        var later=tasks.create(s.getId(),u.getId(),"后续加入复习-"+suffix,BigDecimal.ONE);
        var dailyTask=tasks.create(s.getId(),u.getId(),"每日-"+suffix,null);
        new TransactionTemplate(transactions).executeWithoutResult(tx -> activities.create(dailyTask.getId(),new TaskActivityService.Activity("COUNT_STUDY","日常练习",0)));
        var date=studyDay.today().minusDays(1);
        daily.addItem(date,new DailyItemCreateRequest(main.getId(),BigDecimal.ONE,null));
        daily.addItem(date,new DailyItemCreateRequest(dailyTask.getId(),null,null));
        for (var task:List.of(main,later)) records.create(new StudyRecordCreateRequest(task.getId(),null,null,date,BigDecimal.ONE,null,"真实学习",null,UUID.randomUUID().toString()));
        var review=reviews.addToReview(new ReviewItemCreateRequest(main.getId(),null,null,null));
        String doc="""
            {"schemaVersion":3,"planId":"finals-%s","title":"新主线","startDate":"%s","endDate":"%s",
             "goals":[],"months":[{"month":"%s","title":"复习"}],"weeks":[{"startDate":"%s","title":"复习"}],
             "tasks":[{"key":"recap","subject":"%s","unit":"%s","title":"新期末复习-%s","plannedAmount":null,
              "activity":{"mode":"RECAP","description":"闭书动笔再订正","flexibleMinutes":0}}],
             "days":[{"date":"%s","items":[{"taskKey":"recap","amount":null,"estimatedMinutes":50}]}]}
            """.formatted(suffix,date,date,date.toString().substring(0,7),date.with(java.time.DayOfWeek.MONDAY),subject,u.getName(),suffix,date);
        return new Fixture(main.getId(),dailyTask.getId(),later.getId(),review.getId(),date,doc);
    }
    List<Map<String,Object>> rows(String table) { return jdbc.queryForList("SELECT * FROM "+table+" ORDER BY id"); }
    List<Map<String,Object>> assignments(String table,String key) { return jdbc.queryForList("SELECT * FROM "+table+" ORDER BY "+key); }

    @Test void movesIdentitiesWithoutChangingHistoryAndFutureReviewsInheritSource() {
        var f=fixture();
        var oldTasks=rows("task");var oldRecords=rows("study_record");var oldReviews=rows("review_item");var oldDates=rows("daily_plan_item");
        var p=imports.preview(f.document());
        assertThat(p.movedTasks()).extracting(QuestMove::id).contains(f.main(),f.laterReview()).doesNotContain(f.daily());
        assertThat(p.movedReviews()).extracting(QuestMove::id).contains(f.review());
        assertThat(taskQuests.assignments()).doesNotContainKey(f.main());
        imports.confirm(new PlanImportRequest(f.document(),p.previewToken()));
        assertThat(rows("task")).containsAll(oldTasks);assertThat(rows("study_record")).isEqualTo(oldRecords);
        assertThat(rows("review_item")).isEqualTo(oldReviews);assertThat(rows("daily_plan_item")).containsAll(oldDates);
        assertThat(taskQuests.assignments()).containsEntry(f.main(),"SIDE").doesNotContainKey(f.daily());
        assertThat(reviewQuests.assignments()).containsEntry(f.review(),"SIDE");
        var later=reviews.addToReview(new ReviewItemCreateRequest(f.laterReview(),null,null,null));
        assertThat(reviewQuests.assignments()).containsEntry(later.getId(),"SIDE");
        var checklist=today.today(f.date()).sections().stream().flatMap(s->s.tasks().stream()).filter(t->"LEARNING".equals(t.kind())).toList();
        assertThat(checklist).anySatisfy(t->{assertThat(t.id()).isEqualTo(f.main());assertThat(t.quest()).isEqualTo("SIDE");});
        assertThat(checklist).anySatisfy(t->{assertThat(t.id()).isEqualTo(f.daily());assertThat(t.quest()).isEqualTo("DAILY");});
        assertThat(checklist).anySatisfy(t->{assertThat(t.title()).startsWith("新期末复习-");assertThat(t.quest()).isEqualTo("MAIN");});
        long count=jdbc.queryForObject("SELECT COUNT(*) FROM task",Long.class);
        assertThatThrownBy(()->imports.confirm(new PlanImportRequest(f.document(),p.previewToken()))).isInstanceOf(ConflictException.class);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM task",Long.class)).isEqualTo(count);
    }

    @Test void staleImportRollsBackBothReassignmentsAndCanBeRepreviewed() {
        var f=fixture();var p=imports.preview(f.document());
        var oldTaskQuests=assignments("task_quest","task_id");var oldReviewQuests=assignments("review_quest","review_item_id");
        long count=jdbc.queryForObject("SELECT COUNT(*) FROM task",Long.class);
        jdbc.update("UPDATE plan_workspace_revision SET version=version+1 WHERE id=1");
        assertThatThrownBy(()->imports.confirm(new PlanImportRequest(f.document(),p.previewToken()))).isInstanceOf(ConflictException.class);
        assertThat(assignments("task_quest","task_id")).isEqualTo(oldTaskQuests);
        assertThat(assignments("review_quest","review_item_id")).isEqualTo(oldReviewQuests);
        assertThat(jdbc.queryForObject("SELECT COUNT(*) FROM task",Long.class)).isEqualTo(count);
        var refreshed=imports.preview(f.document());
        imports.confirm(new PlanImportRequest(f.document(),refreshed.previewToken()));
    }

    @Test void changedFileAndChangedReviewAreRejectedBeforeMoving() {
        var f=fixture();var p=imports.preview(f.document());
        assertThatThrownBy(()->imports.confirm(new PlanImportRequest(f.document()+" ",p.previewToken()))).isInstanceOf(ConflictException.class);
        jdbc.update("UPDATE review_item SET version=version+1 WHERE id=?",f.review());
        assertThatThrownBy(()->imports.confirm(new PlanImportRequest(f.document(),p.previewToken()))).isInstanceOf(ConflictException.class);
        assertThat(taskQuests.assignments()).doesNotContainKey(f.main());
    }

    @Test void generatedFinalsDocumentPassesRealCatalogValidation() throws Exception {
        String text = Files.readString(Path.of("../docs/business/finals-review-plan-20261201.json"));
        // Canonical subject names are required by the document. Roll this fixture
        // back so other classes sharing the test database can create their own.
        new TransactionTemplate(transactions).executeWithoutResult(status -> {
            status.setRollbackOnly();
            verifyFinalsDocument(text);
        });
    }

    private void verifyFinalsDocument(String text) {
        for (String name:List.of("微机原理","数据库","数据挖掘","计算机网络")) {
            if (subjects.list(false).stream().noneMatch(s->s.getName().equals(name))) subjects.create(new SubjectRequest(name,"期末课程",null,100,true));
        }
        var p=standardImports.preview(text);
        assertThat(p.taskCount()).isEqualTo(48);assertThat(p.dayCount()).isEqualTo(34);assertThat(p.itemCount()).isEqualTo(48);
        assertThat(p.document().days().stream().flatMap(d->d.items().stream()).mapToInt(i->i.estimatedMinutes()).sum()).isEqualTo(2830);
        assertThat(p.document().days().stream().filter(d->d.date().isAfter(LocalDate.of(2026,12,25)))).allSatisfy(d->assertThat(d.items()).isEmpty());
    }

    @Test void transitionEndpointsRequireLoginAndCsrf() {
        var c=new HttpTestClient("http://127.0.0.1:"+port);
        assertThat(c.post("/api/plan/quest-imports/preview","{}",c.fetchCsrfToken()).status()).isEqualTo(401);
        assertThat(c.post("/api/auth/login","{\"username\":\"kaoyan\",\"password\":\"test-only-password\"}",c.fetchCsrfToken()).status()).isEqualTo(200);
        assertThat(c.post("/api/plan/quest-imports/confirm","{}",null).status()).isEqualTo(403);
    }
}
