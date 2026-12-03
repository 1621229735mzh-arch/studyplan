package com.kaoyan.study.learning;

import com.kaoyan.study.common.exception.BusinessException;
import com.kaoyan.study.learning.dto.*;
import com.kaoyan.study.learning.service.DayLearningService;
import com.kaoyan.study.learning.service.StudyRecordService;
import com.kaoyan.study.plan.dto.*;
import com.kaoyan.study.plan.service.*;
import com.kaoyan.study.settings.dto.*;
import com.kaoyan.study.settings.service.*;
import com.kaoyan.study.support.MySqlTestSupport;
import com.kaoyan.study.today.service.TodayService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.DynamicPropertyRegistry;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT, properties={
        "app.preset-account.username=kaoyan", "app.preset-account.password=test-only-password"})
class ContinuedStudyIntegrationTest {
    @DynamicPropertySource static void db(DynamicPropertyRegistry r) { MySqlTestSupport.registerDataSource(r); }
    @Autowired PlanImportService imports;
    @Autowired DayLearningService dayLearning;
    @Autowired StudyRecordService records;
    @Autowired TaskService tasks;
    @Autowired DailyPlanService daily;
    @Autowired TodayService today;
    @Autowired PlanWorkspaceService workspace;
    @Autowired SubjectService subjects;
    @Autowired StudyUnitService units;
    @Autowired com.kaoyan.study.progress.service.CatalogService catalog;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
    LocalDate start=LocalDate.of(2026,10,15);
    Long subjectId;
    String source;
    Map<String,Long> ids;
    @BeforeEach void setup() {
        String suffix=UUID.randomUUID().toString().substring(0,8);
        String subject="数接续-"+suffix,unit="题-"+suffix;
        subjectId=subjects.create(new SubjectRequest(subject,null,null,0,true)).getId();
        units.create(new StudyUnitRequest(unit,0,true));
        var entries=new ArrayList<String>(); var days=new ArrayList<String>();
        for (int i=1;i<=3;i++) {
            for (String book:List.of("教材","练习")) entries.add("""
                {"key":"%s%d","subject":"%s","unit":"%s","title":"%s%d","plannedAmount":null,
                 "activity":{"mode":"CONTINUED_STUDY","description":"%s具体学习内容%d","flexibleMinutes":0},
                 "continuation":{"streamKey":"%s","title":"%s","position":%d}}
                """.formatted(book.equals("教材")?"book":"practice",i,subject,unit,book,i,book,i,book.equals("教材")?"book":"practice",book,i));
            days.add("""
                {"date":"%s","items":[{"taskKey":"book%d","amount":null,"estimatedMinutes":%d},
                  {"taskKey":"practice%d","amount":null,"estimatedMinutes":%d}]}
                """.formatted(start.plusDays(i-1),i,i==2?60:75,i,i==2?60:45));
        }
        source="""
            {"schemaVersion":5,"planId":"continued-%s","title":"高数接续","startDate":"2026-10-15","endDate":"2026-10-17",
             "goals":[],"months":[{"month":"2026-10","title":"本月"}],"weeks":[{"startDate":"2026-10-12","title":"本周"}],
             "tasks":[%s],"days":[%s]}
            """.formatted(suffix,String.join(",",entries),String.join(",",days));
        var preview=imports.preview(source);
        imports.confirm(new PlanImportRequest(source,preview.previewToken()));
        ids=new HashMap<>();tasks.list(subjectId,null,null).forEach(t->ids.put(t.getTitle(),t.getId()));
    }
    List<DayLearningTaskView> snapshots(LocalDate date) { return dayLearning.dayTasks(date).stream().filter(t->t.subjectId().equals(subjectId)).toList(); }
    DayLearningTaskView snapshot(String title,LocalDate date) { return snapshots(date).stream().filter(t->t.title().equals(title)).findFirst().orElseThrow(); }
    DayProgressRequest request(String title,LocalDate date,int percent,int minutes) {
        var task=snapshot(title,date);
        return new DayProgressRequest(date,task.id(),percent,minutes,task.revision(),UUID.randomUUID().toString());
    }
    @Test void sessionMinutesStayWithTheirProgressAndRetriesCannotSilentlyChangeTime() {
        var schedule=workspace.read(start,start.plusDays(2),subjectId).entries();
        var request=request("教材1",start,40,45);
        var first=dayLearning.recordDayProgress(request);
        assertThat(first.durationMinutes()).isEqualTo(45);
        assertThat(first.continuationDelta()).isEqualByComparingTo("40");
        assertThat(dayLearning.recordDayProgress(request).id()).isEqualTo(first.id());
        assertThatThrownBy(()->dayLearning.recordDayProgress(new DayProgressRequest(start,first.taskId(),40,50,
                request.revision(),request.clientToken()))).isInstanceOf(BusinessException.class).hasMessageContaining("不同用时");
        var timeOnly=dayLearning.recordDayProgress(request("教材1",start,40,10));
        assertThat(timeOnly.continuationDelta()).isNull();
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("40");
        var second=dayLearning.recordDayProgress(request("教材1",start,100,70));
        assertThat(second.continuationDelta()).isEqualByComparingTo("60");
        assertThat(second.durationMinutes()).isEqualTo(70);
        var changed=records.update(first.id(),new StudyRecordUpdateRequest(first.taskId(),null,null,start,null,50,
                null,null,first.version()));
        assertThat(changed.continuationDelta()).isEqualByComparingTo("40");
        assertThat(changed.durationMinutes()).isEqualTo(50);
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("100");
        assertThatThrownBy(()->records.update(first.id(),new StudyRecordUpdateRequest(first.taskId(),null,null,start,null,20,
                null,null,first.version()))).isInstanceOf(BusinessException.class);
        var cleared=records.update(changed.id(),new StudyRecordUpdateRequest(changed.taskId(),null,null,start,null,null,
                null,null,changed.version()));
        assertThat(cleared.durationMinutes()).isNull();
        assertThat(cleared.continuationDelta()).isEqualByComparingTo("40");
        records.delete(second.id(),second.version());
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("40");
        assertThat(workspace.read(start,start.plusDays(2),subjectId).entries().stream()
                .map(e->List.of(e.date(),e.taskId(),e.estimatedMinutes())).toList())
                .isEqualTo(schedule.stream().map(e->List.of(e.date(),e.taskId(),e.estimatedMinutes())).toList());
    }
    void usePageRange(String description) {
        jdbc.update("UPDATE study_continuation_stream SET title='高数主教材' WHERE id=(SELECT stream_id FROM task_continuation WHERE task_id=?)",ids.get("教材1"));
        jdbc.update("UPDATE task_activity SET description=? WHERE task_id=?",description,ids.get("教材1"));
    }
    DayProgressRequest pageRequest(int page,Integer minutes,String token) {
        var task=snapshot("教材1",start);
        return new DayProgressRequest(start,task.id(),null,minutes,task.revision(),token,null,null,null,page);
    }
    @Test void pageInputUsesOriginalRecordProgressAndSupportsRetryTimeOnlyCompletionAndDeletion() {
        usePageRange("阅读与例题。印刷25—27页（PDF31—33页）；教材基础习题另列为独立做题量。");
        assertThat(snapshot("教材1",start).continuation().pageRange().startPage()).isEqualTo(25);
        assertThat(today.today(start).sections().stream().flatMap(s->s.tasks().stream()).filter(t->t.id().equals(ids.get("教材1"))).findFirst().orElseThrow()
                .continuation().pageRange().endPage()).isEqualTo(27);
        var reference=workspace.read(start,start.plusDays(2),subjectId).entries();
        var request=pageRequest(25,40,UUID.randomUUID().toString());
        var first=dayLearning.recordDayProgress(request);
        assertThat(first.continuationDelta()).isEqualByComparingTo("33.33");
        assertThat(first.note()).contains("已学完至第25页","印刷25—27页");
        assertThat(first.durationMinutes()).isEqualTo(40);
        assertThat(dayLearning.recordDayProgress(request).id()).isEqualTo(first.id());
        assertThatThrownBy(()->dayLearning.recordDayProgress(pageRequest(26,40,request.clientToken())))
                .hasMessageContaining("不同页码");
        assertThatThrownBy(()->dayLearning.recordDayProgress(pageRequest(24,null,UUID.randomUUID().toString())))
                .hasMessageContaining("页码范围");
        var timeOnly=dayLearning.recordDayProgress(pageRequest(25,10,UUID.randomUUID().toString()));
        assertThat(timeOnly.continuationDelta()).isNull();
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("33.33");
        var exact=snapshot("教材1",start);
        var decimalTimeOnly=dayLearning.recordDayProgress(new DayProgressRequest(start,exact.id(),new BigDecimal("33.33"),5,exact.revision(),UUID.randomUUID().toString(),null,null,null,null));
        assertThat(decimalTimeOnly.continuationDelta()).isNull();
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("33.33");
        var second=dayLearning.recordDayProgress(pageRequest(26,null,UUID.randomUUID().toString()));
        assertThat(second.continuationDelta()).isEqualByComparingTo("33.33");
        assertThatThrownBy(()->dayLearning.recordDayProgress(pageRequest(25,10,UUID.randomUUID().toString())))
                .hasMessageContaining("不能降低");
        var last=dayLearning.recordDayProgress(pageRequest(27,null,UUID.randomUUID().toString()));
        assertThat(last.continuationDelta()).isEqualByComparingTo("33.34");
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("100");
        records.delete(last.id(),last.version());
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("66.66");
        assertThat(workspace.read(start,start.plusDays(2),subjectId).entries().stream().map(e->List.of(e.date(),e.taskId(),e.estimatedMinutes())).toList())
                .isEqualTo(reference.stream().map(e->List.of(e.date(),e.taskId(),e.estimatedMinutes())).toList());
    }
    @Test void pageInputDoesNotInventProgressForMixedTasksAndCannotReplaceLaterRecords() {
        usePageRange("阅读印刷25—27页\n独立完成习题，印刷27—28页");
        assertThat(snapshot("教材1",start).continuation().pageRange()).isNull();
        assertThatThrownBy(()->dayLearning.recordDayProgress(pageRequest(26,null,UUID.randomUUID().toString())))
                .hasMessageContaining("连续教材阅读范围");
        usePageRange("阅读印刷25—27页");
        dayLearning.recordDayProgress(request("教材1",start.plusDays(1),70,10));
        assertThatThrownBy(()->dayLearning.recordDayProgress(pageRequest(26,null,UUID.randomUUID().toString())))
                .hasMessageContaining("后续日期进度");
    }
    @Test void rotationDaysKeepUnscheduledBooksOptionalAndActualRecordsAuthoritative() {
        var baseline=today.today(start).taskCounts();
        Long bookStream=jdbc.queryForObject("SELECT stream_id FROM task_continuation WHERE task_id=?",Long.class,ids.get("教材1"));
        Long practiceStream=jdbc.queryForObject("SELECT stream_id FROM task_continuation WHERE task_id=?",Long.class,ids.get("练习1"));
        jdbc.update("UPDATE study_continuation_stream SET reference_days_only=1,available_from=? WHERE id IN (?,?)",start,bookStream,practiceStream);
        for (int i=1;i<=3;i++) {
            jdbc.update("UPDATE daily_plan_item SET plan_date=? WHERE task_id=?",start.plusDays((i-1)*2),ids.get("教材"+i));
            jdbc.update("UPDATE daily_plan_item SET plan_date=? WHERE task_id=?",start.plusDays(10+(i-1)*2),ids.get("练习"+i));
        }
        assertThat(snapshot("教材1",start).continuation().optional()).isFalse();
        assertThat(snapshot("练习1",start).continuation().optional()).isTrue();
        assertThat(snapshot("练习1",start).continuation().referenceDay()).isFalse();
        assertThat(today.today(start).taskCounts().remaining()).isEqualTo(baseline.remaining()-1);
        assertThat(snapshots(start.minusDays(1))).isEmpty();
        assertThat(snapshot("教材1",start.plusDays(1)).continuation().optional()).isFalse();
        assertThat(snapshot("教材1",start.plusDays(1)).continuation().carried()).isTrue();
        assertThat(snapshot("练习1",start.plusDays(1)).continuation().optional()).isTrue();
        var beforePartial=today.today(start.plusDays(1)).taskCounts();
        var stale=request("教材1",start.plusDays(1),60,10);
        var saved=dayLearning.recordDayProgress(request("教材1",start.plusDays(1),40,10));
        assertThat(saved.amount()).isNull();
        assertThat(saved.continuationDelta()).isEqualByComparingTo("40");
        assertThat(today.today(start.plusDays(1)).taskCounts()).isEqualTo(new com.kaoyan.study.today.dto.TodayTaskCounts(
                beforePartial.completed(),beforePartial.inProgress()+1,beforePartial.remaining()-1));
        assertThat(snapshot("教材1",start.plusDays(1)).continuation().optional()).isFalse();
        assertThat(snapshot("练习1",start.plusDays(1)).continuation().optional()).isTrue();
        assertThat(snapshot("教材1",start.plusDays(2)).continuation().optional()).isFalse();
        assertThat(snapshot("教材2",start.plusDays(2)).continuation().optional()).isFalse();
        assertThatThrownBy(()->dayLearning.recordDayProgress(stale)).isInstanceOf(BusinessException.class);
        records.delete(saved.id(),saved.version());
        assertThat(snapshot("教材1",start.plusDays(1)).continuation().optional()).isFalse();
        assertThat(snapshot("练习1",start.plusDays(1)).continuation().optional()).isTrue();
        assertThat(snapshots(start.plusDays(2))).extracting(DayLearningTaskView::title).doesNotContain("教材2");
        // Choosing an off-day book remains possible and does not require completing the textbook first.
        dayLearning.recordDayProgress(request("练习1",start,100,10));
        assertThat(snapshot("练习2",start).continuation().optional()).isTrue();
        assertThat(snapshots(start.plusDays(10))).extracting(DayLearningTaskView::title).contains("练习2");
    }
    @Test void taskCountsUseConcreteContentsAndCarriedPartialProgress() {
        var baseline=today.today(start).taskCounts();
        var tomorrow=today.today(start.plusDays(1)).taskCounts();
        dayLearning.recordDayProgress(request("教材1",start,40,10));
        assertThat(today.today(start).taskCounts()).isEqualTo(new com.kaoyan.study.today.dto.TodayTaskCounts(
                baseline.completed(),baseline.inProgress()+1,baseline.remaining()-1));
        // One carried partial content and one newly admitted content, rather than one book group.
        assertThat(today.today(start.plusDays(1)).taskCounts()).isEqualTo(new com.kaoyan.study.today.dto.TodayTaskCounts(
                tomorrow.completed(),tomorrow.inProgress()+1,tomorrow.remaining()));
        var done=dayLearning.recordDayProgress(request("教材1",start.plusDays(1),100,10));
        assertThat(today.today(start.plusDays(1)).taskCounts()).isEqualTo(new com.kaoyan.study.today.dto.TodayTaskCounts(
                tomorrow.completed()+1,tomorrow.inProgress(),tomorrow.remaining()));
        records.delete(done.id(),done.version());
        assertThat(today.today(start.plusDays(1)).taskCounts()).isEqualTo(new com.kaoyan.study.today.dto.TodayTaskCounts(
                tomorrow.completed(),tomorrow.inProgress()+1,tomorrow.remaining()));
    }
    @Test void zeroDaysDoNotAccumulateAndEndDateIsOnlyAReference() {
        assertThat(snapshots(start.plusDays(40))).extracting(DayLearningTaskView::title).containsExactly("教材1","练习1");
        dayLearning.recordDayProgress(request("教材1",start,0,30));
        assertThat(snapshots(start.plusDays(1))).extracting(DayLearningTaskView::title).containsExactly("教材1","练习1");
        assertThatThrownBy(()->dayLearning.recordDayProgress(new DayProgressRequest(start,ids.get("教材2"),10,1,"stale",UUID.randomUUID().toString())))
                .isInstanceOf(BusinessException.class);
    }
    @Test void finishingOnlyOldContentDefersTheNewContentAndKeepsBooksIndependent() {
        dayLearning.recordDayProgress(request("教材1",start,40,30));
        assertThat(snapshot("教材1",start.plusDays(1)).remainingMinutes()).isEqualByComparingTo("45");
        assertThat(snapshots(start.plusDays(1))).extracting(DayLearningTaskView::title).containsExactly("教材1","教材2","练习1");
        dayLearning.recordDayProgress(request("教材1",start.plusDays(1),100,25));
        assertThat(snapshots(start.plusDays(2))).extracting(DayLearningTaskView::title).containsExactly("教材2","练习1");
        dayLearning.recordDayProgress(request("教材2",start.plusDays(2),30,20));
        assertThat(snapshots(start.plusDays(3))).extracting(DayLearningTaskView::title).containsExactly("教材2","教材3","练习1");
        assertThat(snapshot("教材2",start.plusDays(3)).completionPercent()).isEqualByComparingTo("30");
        // Exercise progress does not require the matching textbook chunk.
        dayLearning.recordDayProgress(request("练习1",start,100,15));
        dayLearning.recordDayProgress(request("练习2",start.plusDays(1),50,15));
        assertThat(snapshots(start.plusDays(2))).extracting(DayLearningTaskView::title).contains("练习2","练习3");
    }
    @Test void retriesStaleDevicesAndDeleteRecreateAreSafeWithoutInventingQuantity() {
        var stale=request("教材1",start,80,20);
        var req=request("教材1",start,40,30);
        var record=dayLearning.recordDayProgress(req);
        assertThat(record.amount()).isNull();
        assertThat(record.continuationDelta()).isEqualByComparingTo("40");
        assertThat(workspace.read(start,start,subjectId).months().getFirst().amounts()).isEmpty();
        assertThat(dayLearning.recordDayProgress(req).id()).isEqualTo(record.id());
        assertThat(tasks.progress(ids.get("教材1")).completedAmount()).isEqualByComparingTo("0");
        assertThatThrownBy(()->dayLearning.recordDayProgress(stale)).isInstanceOf(BusinessException.class);
        records.delete(record.id(),record.version());
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("0");
        assertThat(snapshots(start.plusDays(1))).extracting(DayLearningTaskView::title).doesNotContain("教材2");
        assertThatThrownBy(()->dayLearning.recordDayProgress(req)).isInstanceOf(BusinessException.class);
        dayLearning.recordDayProgress(request("教材1",start,40,30));
        assertThat(snapshot("教材1",start).revision()).isNotEqualTo(req.revision());
        var response=today.today(start.plusDays(1));
        assertThat(response.sections().stream().flatMap(s->s.tasks().stream()).filter(t->t.id().equals(ids.get("教材1"))).findFirst().orElseThrow().continuation().title()).isEqualTo("教材");
    }
    @Test void completedTodayStaysVisibleUntilTomorrowAndPercentUsesAllDates() {
        dayLearning.recordDayProgress(request("教材1",start,40,10));
        dayLearning.recordDayProgress(request("教材1",start.plusDays(1),60,10));
        assertThat(snapshot("教材1",start.plusDays(1)).completionPercent()).isEqualByComparingTo("60");
        dayLearning.recordDayProgress(request("教材1",start.plusDays(1),100,10));
        assertThat(snapshot("教材1",start.plusDays(1)).completionPercent()).isEqualByComparingTo("100");
        assertThat(snapshots(start.plusDays(2))).extracting(DayLearningTaskView::title).doesNotContain("教材1");
        assertThatThrownBy(()->dayLearning.recordDayProgress(request("教材1",start,80,10))).isInstanceOf(BusinessException.class);
    }
    @Test void strictImportAndReferenceScheduleKeepTheStreamConsistent() {
        for (String bad:List.of(source.replace("\"schemaVersion\":5","\"schemaVersion\":4"),
                source.replace("\"position\":2","\"position\":1"),source.replace("\"position\":2","\"position\":2.5"),
                source.replace("CONTINUED_STUDY","TIMED_STUDY"),source.replace("\"amount\":null","\"amount\":1")))
            assertThatThrownBy(()->imports.preview(bad)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(()->imports.preview(source)).isInstanceOf(BusinessException.class);
        var ref=daily.list(start).stream().filter(i->i.taskId().equals(ids.get("教材1"))).findFirst().orElseThrow();
        assertThatThrownBy(()->daily.removeItem(start,ref.id(),ref.version())).isInstanceOf(BusinessException.class);
        daily.adjust(start,ref.id(),new DailyItemAdjustRequest(null,ref.version(),"调整预计用时",90));
        assertThat(snapshot("教材1",start).estimatedMinutes()).isEqualTo(90);
        assertThatThrownBy(()->tasks.delete(ids.get("教材1"))).isInstanceOf(BusinessException.class);
    }
    @Test void recordEditingKeepsPercentageAndCannotBypassAdmission() {
        var record=dayLearning.recordDayProgress(request("教材1",start,40,30));
        var changed=records.update(record.id(),new StudyRecordUpdateRequest(record.taskId(),null,null,start,null,35,"函数定义",null,record.version()));
        assertThat(changed.continuationDelta()).isEqualByComparingTo("40");
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("40");
        assertThatThrownBy(()->records.update(changed.id(),new StudyRecordUpdateRequest(changed.taskId(),null,null,start.plusDays(1),null,35,null,null,changed.version())))
                .isInstanceOf(BusinessException.class);
        assertThatThrownBy(()->records.create(new StudyRecordCreateRequest(ids.get("教材3"),null,null,start,null,20,null,null,UUID.randomUUID().toString())))
                .isInstanceOf(BusinessException.class);
        var ordinary=tasks.create(subjectId,changed.unitId(),"普通用时记录",null);
        var extra=records.create(new StudyRecordCreateRequest(ordinary.getId(),null,null,start,null,10,null,null,UUID.randomUUID().toString()));
        assertThatThrownBy(()->records.update(extra.id(),new StudyRecordUpdateRequest(ids.get("教材3"),null,null,start,null,10,null,null,extra.version())))
                .isInstanceOf(BusinessException.class);
    }
    @Test void sameBookConcurrentChangesRejectOneStaleSnapshot() throws Exception {
        dayLearning.recordDayProgress(request("教材1",start,40,20));
        var day=start.plusDays(1);
        var first=request("教材1",day,100,10);var second=request("教材2",day,30,10);
        var startTogether=new java.util.concurrent.CountDownLatch(1);
        try (var executor=java.util.concurrent.Executors.newFixedThreadPool(2)) {
            java.util.function.Function<DayProgressRequest,java.util.concurrent.Callable<Boolean>> action=req->()->{
                startTogether.await();
                try { dayLearning.recordDayProgress(req); return true; }
                catch (BusinessException stale) { return false; }
            };
            var a=executor.submit(action.apply(first)); var b=executor.submit(action.apply(second));startTogether.countDown();
            assertThat(List.of(a.get(15,java.util.concurrent.TimeUnit.SECONDS),b.get(15,java.util.concurrent.TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder(true,false);
        }
    }
    @Test void downloadableExampleUsesTwoIndependentStreamsAndVariable120MinuteBudget() throws Exception {
        var sample=java.nio.file.Files.readString(java.nio.file.Path.of("../docs/business/plan-import-continuation-example.json"));
        String subject=subjects.list(true).stream().filter(s->s.getId().equals(subjectId)).findFirst().orElseThrow().getName();
        String unit=units.list(true).getFirst().getName();
        var doc=imports.parse(sample.replace("数学一",subject).replace("\"unit\": \"讲\"","\"unit\": \""+unit+"\"").replace("\"unit\": \"题\"","\"unit\": \""+unit+"\""));
        imports.validate(doc);
        assertThat(doc.tasks()).hasSize(14).allSatisfy(t->assertThat(t.continuation()).isNotNull());
        assertThat(doc.days()).allSatisfy(d->assertThat(d.items().stream().mapToInt(PlanImportDocument.Item::estimatedMinutes).sum()).isEqualTo(120));
    }


    @Test void percentWithoutTimeAdvancesAndDeletionRestoresContent() {
        var dayItem=daily.list(start).stream().filter(p->p.taskId().equals(ids.get("教材1"))).findFirst().orElseThrow();
        daily.adjust(start,dayItem.id(),new DailyItemAdjustRequest(null,dayItem.version(),"无需计时",null));
        assertThat(snapshot("教材1",start).remainingMinutes()).isNull();
        var req=new DayProgressRequest(start,ids.get("教材1"),100,null,snapshot("教材1",start).revision(),UUID.randomUUID().toString());
        var record=dayLearning.recordDayProgress(req);
        assertThat(record.durationMinutes()).isNull();
        assertThat(record.continuationDelta()).isEqualByComparingTo("100");
        assertThat(dayLearning.recordDayProgress(req).id()).isEqualTo(record.id());
        assertThat(snapshots(start.plusDays(1))).extracting(DayLearningTaskView::title).contains("教材2").doesNotContain("教材1");
        records.delete(record.id(),record.version());
        assertThat(snapshots(start.plusDays(1))).extracting(DayLearningTaskView::title).contains("教材1").doesNotContain("教材2");
    }

    @Test void finishingTodayImmediatelyOffersNextContentAndAllowsMultipleChunks() {
        var referenceBefore=workspace.read(start,start.plusDays(2),subjectId);
        var baseline=today.today(start).taskCounts();
        dayLearning.recordDayProgress(request("教材1",start,100,0));
        assertThat(today.today(start).taskCounts()).isEqualTo(new com.kaoyan.study.today.dto.TodayTaskCounts(
                baseline.completed()+1,baseline.inProgress(),baseline.remaining()-1));
        assertThat(snapshots(start)).extracting(DayLearningTaskView::title).containsExactly("教材1","教材2","练习1");
        assertThat(snapshot("教材2",start).continuation().referenceDate()).isEqualTo(start.plusDays(1));
        assertThat(snapshot("教材2",start).continuation().optional()).isTrue();
        assertThat(snapshot("教材2",start).completionPercent()).isEqualByComparingTo("0");
        dayLearning.recordDayProgress(request("教材2",start,100,0));
        assertThat(snapshots(start)).extracting(DayLearningTaskView::title).containsExactly("教材1","教材2","教材3","练习1");
        var last=dayLearning.recordDayProgress(request("教材3",start,100,0));
        assertThatThrownBy(()->dayLearning.recordDayProgress(new DayProgressRequest(start,last.taskId(),100,0,
                snapshot("教材3",start).revision(),UUID.randomUUID().toString()))).isInstanceOf(BusinessException.class);
        assertThat(snapshots(start.plusDays(1))).extracting(DayLearningTaskView::title).containsExactly("练习1");
        assertThat(workspace.read(start,start.plusDays(2),subjectId).entries())
                .extracting(e->List.of(e.date(),e.taskId(),e.estimatedMinutes()))
                .isEqualTo(referenceBefore.entries().stream().map(e->List.of(e.date(),e.taskId(),e.estimatedMinutes())).toList());
    }

    @Test void earlyPartialContentContinuesTomorrowWithoutWaitingForReferenceDate() {
        dayLearning.recordDayProgress(request("教材1",start,100,0));
        dayLearning.recordDayProgress(request("教材2",start,30,0));
        assertThat(snapshot("教材2",start).continuation().optional()).isFalse();
        assertThat(snapshots(start)).extracting(DayLearningTaskView::title).doesNotContain("教材3");
        assertThat(snapshots(start.plusDays(1))).extracting(DayLearningTaskView::title).containsExactly("教材2","教材3","练习1");
        assertThat(snapshot("教材2",start.plusDays(1)).completionPercent()).isEqualByComparingTo("30");
    }

    @Test void unfinishedRemaindersMustBeFinishedBeforeContinuingAgainToday() {
        dayLearning.recordDayProgress(request("教材1",start,40,0));
        var tomorrow=start.plusDays(1);
        dayLearning.recordDayProgress(request("教材2",tomorrow,100,0));
        assertThat(snapshots(tomorrow)).extracting(DayLearningTaskView::title).doesNotContain("教材3");
        dayLearning.recordDayProgress(request("教材1",tomorrow,100,0));
        assertThat(snapshots(tomorrow)).extracting(DayLearningTaskView::title).contains("教材3");
    }

    @Test void deletingEarlyCompletionReopensOldContentWithoutChangingLaterRecordIdentity() {
        var first=dayLearning.recordDayProgress(request("教材1",start,100,0));
        var second=dayLearning.recordDayProgress(request("教材2",start,30,0));
        var stale=request("教材2",start,60,0);
        records.delete(first.id(),first.version());
        assertThat(snapshot("教材1",start).completionPercent()).isEqualByComparingTo("0");
        assertThat(snapshot("教材2",start).completionPercent()).isEqualByComparingTo("30");
        assertThat(snapshots(start)).extracting(DayLearningTaskView::title).doesNotContain("教材3");
        assertThatThrownBy(()->dayLearning.recordDayProgress(stale)).isInstanceOf(BusinessException.class);
        assertThat(records.update(second.id(),new StudyRecordUpdateRequest(second.taskId(),null,null,start,null,0,
                "保留原第二段记录",null,second.version())).taskId()).isEqualTo(ids.get("教材2"));
    }

    com.kaoyan.study.progress.dto.CatalogContracts.Document contentCatalog(String key) {
        var nodes=new ArrayList<com.kaoyan.study.progress.dto.CatalogContracts.NodeInput>();
        nodes.add(new com.kaoyan.study.progress.dto.CatalogContracts.NodeInput("chapter",null,"完整章节",null,0,List.of()));
        for(int i=1;i<=3;i++) nodes.add(new com.kaoyan.study.progress.dto.CatalogContracts.NodeInput("part-"+i,"chapter","教材"+i,null,i,List.of(ids.get("教材"+i))));
        return new com.kaoyan.study.progress.dto.CatalogContracts.Document(2,List.of(
                new com.kaoyan.study.progress.dto.CatalogContracts.CourseInput(key,"MATH","高等数学","教材完整目录",subjectId,tasks.get(ids.get("教材1")).getUnitId(),nodes,"CONTENT_PERCENT")));
    }
    String catalogJson(com.kaoyan.study.progress.dto.CatalogContracts.Document doc) {
        return tools.jackson.databind.json.JsonMapper.builder().build().writeValueAsString(doc);
    }
    @Test void catalogReadsOriginalPercentagesWithoutQuantityOrScheduleWritesAndImportIsIdempotent() {
        var learned=dayLearning.recordDayProgress(request("教材1",start,40,0));
        var original=records.list(null,null,null,null);
        var schedule=workspace.read(start,start.plusDays(2),subjectId).entries();
        String key="content-"+UUID.randomUUID();
        var preview=catalog.preview(catalogJson(contentCatalog(key)));
        assertThat(preview.changes().getFirst().previousTotal()).isNull();
        assertThat(preview.changes().getFirst().nextItems()).isEqualTo(3);
        var first=catalog.confirm(preview.previewToken());
        var course=first.courses().stream().filter(c->c.key().equals(key)).findFirst().orElseThrow();
        assertThat(course.totalAmount()).isNull();assertThat(course.completedAmount()).isNull();assertThat(course.recordedAmount()).isNull();
        assertThat(course.contentCounts()).isEqualTo(new com.kaoyan.study.progress.dto.CatalogContracts.ContentCounts(3,0,1,2));
        assertThat(course.nodes().stream().filter(n->n.key().equals("part-1")).findFirst().orElseThrow().completionPercent()).isEqualByComparingTo("40");
        assertThat(course.nodes().stream().filter(n->n.key().equals("chapter")).findFirst().orElseThrow().contentCounts()).isEqualTo(course.contentCounts());
        assertThat(first.cumulative()).noneMatch(q->q.subjectId().equals(subjectId));
        assertThat(records.list(null,null,null,null)).containsExactlyElementsOf(original);
        assertThat(workspace.read(start,start.plusDays(2),subjectId).entries()).isEqualTo(schedule);
        assertThat(catalog.confirm(preview.previewToken()).revision()).isEqualTo(first.revision());
        var repeat=catalog.preview(catalogJson(contentCatalog(key)));
        assertThat(repeat.changes().getFirst().addedNodes()).isZero();
        assertThat(catalog.confirm(repeat.previewToken()).courses().stream().filter(c->c.key().equals(key))).hasSize(1);
        assertThat(catalog.classifications(List.of(learned)).get(learned.id()).courseId()).isEqualTo(course.id());
    }
    @Test void catalogRecalculatesPartialCompletionAndDeletionWithoutASecondCompletionFact() {
        String key="content-"+UUID.randomUUID();
        catalog.confirm(catalog.preview(catalogJson(contentCatalog(key))).previewToken());
        var first=dayLearning.recordDayProgress(request("教材1",start,100,0));
        dayLearning.recordDayProgress(request("教材2",start,30,0));
        var course=catalog.library().courses().stream().filter(c->c.key().equals(key)).findFirst().orElseThrow();
        assertThat(course.contentCounts()).isEqualTo(new com.kaoyan.study.progress.dto.CatalogContracts.ContentCounts(3,1,1,1));
        records.delete(first.id(),first.version());
        course=catalog.library().courses().stream().filter(c->c.key().equals(key)).findFirst().orElseThrow();
        assertThat(course.contentCounts()).isEqualTo(new com.kaoyan.study.progress.dto.CatalogContracts.ContentCounts(3,0,1,2));
        assertThat(course.nodes().stream().filter(n->n.key().equals("part-2")).findFirst().orElseThrow().completionPercent()).isEqualByComparingTo("30");
    }
    @Test void catalogRejectsFabricatedQuantitiesMultiplePercentTasksAndModeChanges() {
        String key="content-"+UUID.randomUUID();
        String source=catalogJson(contentCatalog(key));
        assertThatThrownBy(()->catalog.preview(source.replace("\"schemaVersion\":2","\"schemaVersion\":1"))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(()->catalog.preview(source.replace("\"totalAmount\":null","\"totalAmount\":1"))).isInstanceOf(BusinessException.class);
        var ordinary=tasks.create(subjectId,tasks.get(ids.get("教材1")).getUnitId(),"数量任务",null);
        assertThatThrownBy(()->catalog.preview(source.replace("\"taskIds\":["+ids.get("教材1")+"]","\"taskIds\":["+ordinary.getId()+"]"))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(()->catalog.preview(source.replace("\"taskIds\":["+ids.get("教材1")+"]","\"taskIds\":["+ids.get("教材1")+","+ids.get("教材2")+"]"))).isInstanceOf(BusinessException.class);
        var library=catalog.confirm(catalog.preview(source).previewToken());
        var course=library.courses().stream().filter(c->c.key().equals(key)).findFirst().orElseThrow();
        var node=course.nodes().stream().filter(n->n.key().equals("part-1")).findFirst().orElseThrow();
        assertThatThrownBy(()->catalog.linkTasks(node.id(),new com.kaoyan.study.progress.dto.CatalogContracts.TaskLinkRequest(List.of(ordinary.getId()),library.revision()))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(()->catalog.preview(source.replace("CONTENT_PERCENT","QUANTITY"))).isInstanceOf(BusinessException.class);
    }

}
