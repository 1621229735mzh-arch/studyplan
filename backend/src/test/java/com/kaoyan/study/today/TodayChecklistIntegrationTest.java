package com.kaoyan.study.today;
import com.kaoyan.study.common.exception.ConflictException;
import com.kaoyan.study.learning.dto.*;
import com.kaoyan.study.learning.service.DayLearningService;
import com.kaoyan.study.learning.service.StudyRecordService;
import com.kaoyan.study.plan.dto.*;
import com.kaoyan.study.plan.entity.*;
import com.kaoyan.study.plan.service.*;
import com.kaoyan.study.review.dto.*;
import com.kaoyan.study.review.entity.*;
import com.kaoyan.study.review.service.ReviewService;
import com.kaoyan.study.settings.dto.*;
import com.kaoyan.study.settings.service.*;
import com.kaoyan.study.support.MySqlTestSupport;
import com.kaoyan.study.today.dto.*;
import com.kaoyan.study.today.service.TodayService;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.*;
import java.util.concurrent.*;
import static org.assertj.core.api.Assertions.*;
@SpringBootTest
class TodayChecklistIntegrationTest {
 @Autowired DayLearningService dayLearning;
 @Autowired StudyRecordService learning;
 @Autowired TaskService tasks;
 @Autowired DailyPlanService plans;
 @Autowired ReviewService reviews;
 @Autowired StudySettingsService settings;
 @Autowired StudyDay studyDay;
 @Autowired SubjectService subjects;
 @Autowired StudyUnitService units;
 @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;
 @Autowired TodayService today;
 Task task; LocalDate date;
 @DynamicPropertySource static void properties(DynamicPropertyRegistry registry) {
  MySqlTestSupport.registerDataSource(registry);
  registry.add("app.preset-account.username", () -> "kaoyan");
  registry.add("app.preset-account.password", () -> "test-only-password");
 }
 @BeforeEach void setup() {
  String suffix = UUID.randomUUID().toString().substring(0,8);
  var subject = subjects.create(new SubjectRequest("今日测试-"+suffix, null, null, 0, true));
  var unit = units.create(new StudyUnitRequest("今日单位-"+suffix, 0, true));
  task = tasks.create(new TaskCreateRequest(subject.getId(), null, "今日学习", unit.getId(), BigDecimal.TEN));
  date = LocalDate.of(2040,1,1).plusDays(ThreadLocalRandom.current().nextInt(100000));
  plans.addItem(date, new DailyItemCreateRequest(task.getId(), BigDecimal.TEN, null, 100));
 }
 DayLearningTaskView snapshot() { return dayLearning.dayTasks(date).stream().filter(x -> x.id().equals(task.getId())).findFirst().orElseThrow(); }
 StudyRecordView save(int percent, int minutes) { return dayLearning.recordDayProgress(new DayProgressRequest(date, task.getId(), percent, minutes, snapshot().revision(), UUID.randomUUID().toString())); }
 TodaySubjectSection section() { return today.today(date).sections().stream().filter(x -> x.name().startsWith("今日测试-")).findFirst().orElseThrow(); }
 @Test void taskCountsFollowRecordsWithoutCountingDuplicatePlansOrUnplannedRecords() {
  var initial=today.today(date).taskCounts();
  var started=new TodayTaskCounts(initial.completed(),initial.inProgress()+1,initial.remaining()-1);
  var completed=new TodayTaskCounts(initial.completed()+1,initial.inProgress(),initial.remaining()-1);
  plans.addItem(date,new DailyItemCreateRequest(task.getId(),BigDecimal.TEN,PlanSource.WEEKLY,100));
  learning.create(new StudyRecordCreateRequest(null,task.getSubjectId(),null,date,null,5,null,null,UUID.randomUUID().toString()));
  assertThat(today.today(date).taskCounts()).isEqualTo(initial);
  var attempt=save(0,10);
  assertThat(snapshot().completionPercent()).isEqualByComparingTo("0");
  assertThat(today.today(date).taskCounts()).isEqualTo(started);
  var partial=save(30,10);
  var done=save(100,20);
  assertThat(today.today(date).taskCounts()).isEqualTo(completed);
  learning.delete(done.id(),done.version());
  assertThat(today.today(date).taskCounts()).isEqualTo(started);
  learning.delete(partial.id(),partial.version());
  assertThat(today.today(date).taskCounts()).isEqualTo(started);
  learning.delete(attempt.id(),attempt.version());
  assertThat(today.today(date).taskCounts()).isEqualTo(initial);
  assertThat(today.today(LocalDate.of(1900,1,1)).taskCounts()).isEqualTo(new TodayTaskCounts(0,0,0));
 }
 @Test void cumulativePercentCreatesOnlyDeltaAndRetainsTime() {
  assertThat(save(30,25).amount()).isEqualByComparingTo("3");
  assertThat(save(50,15).amount()).isEqualByComparingTo("2");
  assertThat(snapshot().remainingMinutes()).isEqualByComparingTo("50");
  assertThat(save(50,5).amount()).isNull();
  assertThat(save(100,40).amount()).isEqualByComparingTo("5");
  assertThat(tasks.progress(task.getId()).completedAmount()).isEqualByComparingTo("10");
  assertThat(section().actualMinutes()).isEqualTo(85);
  assertThat(section().remainingMinutes()).isEqualByComparingTo("0");
  assertThat(today.today(date).actualMinutes()).isEqualTo(85);
 }
 @Test void retryIsIdempotentWithOldRevision() {
  var req = new DayProgressRequest(date, task.getId(),30,20,snapshot().revision(),UUID.randomUUID().toString());
  var one=dayLearning.recordDayProgress(req);
  assertThat(dayLearning.recordDayProgress(req).id()).isEqualTo(one.id());
  assertThat(section().actualMinutes()).isEqualTo(20);
 }
 @Test void progressTokenBelongsToItsOriginalInputAndEntryPoint() {
  String token = UUID.randomUUID().toString();
  String revision = snapshot().revision();
  var first = dayLearning.recordDayProgress(new DayProgressRequest(date, task.getId(), 30, 20, revision, token));
  var equivalent = new DayProgressRequest(date, task.getId(), new BigDecimal("30.00"), 20,
          snapshot().revision(), token, null, null, null, null);
  assertThat(dayLearning.recordDayProgress(equivalent).id()).isEqualTo(first.id());
  assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(date, task.getId(), 60, 20, revision, token)))
          .isInstanceOf(ConflictException.class);
  assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(date, task.getId(), 30, 20,
          revision, token, null, "改动备注"))).isInstanceOf(ConflictException.class);
  var sameDerivedRecord = new StudyRecordCreateRequest(task.getId(), null, null, date, new BigDecimal("3"),
          20, null, null, token);
  assertThatThrownBy(() -> learning.create(sameDerivedRecord)).isInstanceOf(ConflictException.class);
  String directToken = UUID.randomUUID().toString();
  learning.create(new StudyRecordCreateRequest(task.getId(), null, null, date, BigDecimal.ONE, 5, null, null, directToken));
  assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(date, task.getId(), 40, 5, revision, directToken)))
          .isInstanceOf(ConflictException.class);
  assertThat(snapshot().completedAmount()).isEqualByComparingTo("4");
  assertThat(section().actualMinutes()).isEqualTo(25);
 }
 @Test void historicalProgressCanStillBeRetriedButRejectsChangedTimeAndRevokedTokens() {
  var request = new DayProgressRequest(date, task.getId(), 30, 20, snapshot().revision(), UUID.randomUUID().toString());
  var first = dayLearning.recordDayProgress(request);
  jdbc.update("UPDATE study_record SET submission_signature=NULL WHERE id=?", first.id());
  assertThat(dayLearning.recordDayProgress(request).id()).isEqualTo(first.id());
  assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(date, task.getId(), 30, 5,
          request.revision(), request.clientToken()))).isInstanceOf(ConflictException.class);
  learning.delete(first.id(), first.version());
  assertThatThrownBy(() -> dayLearning.recordDayProgress(request)).isInstanceOf(ConflictException.class);
 }
 @Test void recordAndPlanEditsRejectStaleSnapshotsAndDeletionRecalculates() {
  var old=snapshot(); var record=save(30,20);
  assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(date,task.getId(),50,10,old.revision(),UUID.randomUUID().toString()))).isInstanceOf(ConflictException.class);
  var beforeEdit=snapshot();
  learning.update(record.id(),new StudyRecordUpdateRequest(task.getId(),null,null,date,new BigDecimal("4"),35,null,null,record.version()));
  assertThat(snapshot().completionPercent()).isEqualByComparingTo("40");
  assertThat(section().actualMinutes()).isEqualTo(35);
  assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(date,task.getId(),50,10,beforeEdit.revision(),UUID.randomUUID().toString()))).isInstanceOf(ConflictException.class);
  var beforePlan=snapshot();var plan=plans.list(date).getFirst();
  plans.adjust(date,plan.id(),new DailyItemAdjustRequest(new BigDecimal("20"),plan.version(),"增加",200));
  assertThat(snapshot().remainingMinutes()).isEqualByComparingTo("160");
  assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(date,task.getId(),50,10,beforePlan.revision(),UUID.randomUUID().toString()))).isInstanceOf(ConflictException.class);
  learning.delete(record.id(),learning.get(record.id()).version());
  assertThat(snapshot().completionPercent()).isEqualByComparingTo("0");
  assertThat(section().actualMinutes()).isZero();
 }
 @Test void simultaneousSubmissionsDoNotDoubleCompletion() throws Exception {
  var revision=snapshot().revision();var gate=new CyclicBarrier(2);
  try(var executor=Executors.newFixedThreadPool(2)) {
   Callable<String> action=()-> {gate.await(5,TimeUnit.SECONDS);try{dayLearning.recordDayProgress(new DayProgressRequest(date,task.getId(),30,20,revision,UUID.randomUUID().toString()));return "saved";}catch(ConflictException e){return "stale";}};
   var a=executor.submit(action);var b=executor.submit(action);
   assertThat(List.of(a.get(10,TimeUnit.SECONDS),b.get(10,TimeUnit.SECONDS))).containsExactlyInAnyOrder("saved","stale");
  }
  assertThat(snapshot().completedAmount()).isEqualByComparingTo("3");
  assertThat(section().actualMinutes()).isEqualTo(20);
 }
 @Test void multipleSourcesShareChecklistAndMissingEstimateIsExplicit() {
  plans.addItem(date,new DailyItemCreateRequest(task.getId(),BigDecimal.TEN,PlanSource.WEEKLY,null));
  assertThat(section().tasks()).hasSize(1);
  assertThat(snapshot().plannedAmount()).isEqualByComparingTo("20");
  assertThat(section().missingEstimates()).isEqualTo(1);
  save(50,25);assertThat(snapshot().completedAmount()).isEqualByComparingTo("10");
  assertThat(section().actualMinutes()).isEqualTo(25);
 }
 @Test void fractionalQuantityIsNotRoundedAway() {
  var plan=plans.list(date).getFirst();plans.adjust(date,plan.id(),new DailyItemAdjustRequest(new BigDecimal("0.01"),plan.version(),null,10));
  assertThat(save(30,5).amount()).isEqualByComparingTo("0.003");
  assertThat(save(50,5).amount()).isEqualByComparingTo("0.002");
  assertThat(snapshot().completionPercent()).isEqualByComparingTo("50");
 }
 @Test void reviewPartialAndCompleteRetainHistoryWithoutIncreasingFirstLearning() {
  learning.create(new StudyRecordCreateRequest(task.getId(),null,null,studyDay.today().minusDays(1),BigDecimal.ONE,10,null,null,null));
  var item=reviews.addToReview(new ReviewItemCreateRequest(task.getId(),null,null,40,null));
  var config=settings.get();settings.update(new StudySettingsRequest(null,120,60,ReviewPhase.MAIN,1,3,7,config.getVersion()));
  reviews.confirm(new ReviewConfirmRequest(date,List.of(new ReviewConfirmRequest.Item(item.getId(),40))));
  var initial=today.today(date).taskCounts();
  reviews.recordDayProgress(new ReviewDayProgressRequest(item.getId(),date,0,5,reviews.get(item.getId()).getVersion(),null,UUID.randomUUID().toString()));
  assertThat(today.today(date).taskCounts()).isEqualTo(new TodayTaskCounts(initial.completed(),initial.inProgress()+1,initial.remaining()-1));
  var req=new ReviewDayProgressRequest(item.getId(),date,30,12,reviews.get(item.getId()).getVersion(),null,UUID.randomUUID().toString());
  var partial=reviews.recordDayProgress(req);
  assertThat(reviews.recordDayProgress(req).id()).isEqualTo(partial.id());
  assertThat(reviews.get(item.getId()).getStatus()).isEqualTo(ReviewStatus.SCHEDULED);
  assertThat(reviews.get(item.getId()).getLastResult()).isNull();
  assertThatThrownBy(()->reviews.recordDayProgress(new ReviewDayProgressRequest(item.getId(),date,50,8,req.version(),null,UUID.randomUUID().toString()))).isInstanceOf(ConflictException.class);
  reviews.recordDayProgress(new ReviewDayProgressRequest(item.getId(),date,50,8,reviews.get(item.getId()).getVersion(),null,UUID.randomUUID().toString()));
  reviews.recordDayProgress(new ReviewDayProgressRequest(item.getId(),date,100,20,reviews.get(item.getId()).getVersion(),MasteryResult.MASTERED,UUID.randomUUID().toString()));
  assertThat(reviews.get(item.getId()).getScheduledDate()).isNull();
  assertThat(reviews.get(item.getId()).getNextReviewDate()).isEqualTo(date.plusDays(7));
  var day=reviews.dayTasks(date).stream().filter(x->x.id().equals(item.getId())).findFirst().orElseThrow();
  assertThat(day.completionPercent()).isEqualByComparingTo("100");assertThat(day.actualMinutes()).isEqualTo(45);
  assertThat(section().actualMinutes()).isEqualTo(45);assertThat(section().tasks()).hasSize(2);
  assertThat(today.today(date).taskCounts()).isEqualTo(new TodayTaskCounts(initial.completed()+1,initial.inProgress(),initial.remaining()-1));
  assertThat(tasks.progress(task.getId()).completedAmount()).isEqualByComparingTo("1");
  assertThat(today.today(date).actualMinutes()).isEqualTo(today.today(date).sections().stream().mapToInt(TodaySubjectSection::actualMinutes).sum());
 }

 @Test void progressWithoutTimeIsValidatedIdempotentAndRecomputedOnDelete() {
  var before=snapshot();
  var request=new DayProgressRequest(date,task.getId(),40,null,before.revision(),UUID.randomUUID().toString());
  try (var factory=jakarta.validation.Validation.buildDefaultValidatorFactory()) {
   assertThat(factory.getValidator().validate(request)).isEmpty();
  }
  var record=dayLearning.recordDayProgress(request);
  assertThat(record.durationMinutes()).isNull();
  assertThat(record.amount()).isEqualByComparingTo("4");
  assertThat(dayLearning.recordDayProgress(request).id()).isEqualTo(record.id());
  assertThat(snapshot().completionPercent()).isEqualByComparingTo("40");
  assertThatThrownBy(()->dayLearning.recordDayProgress(new DayProgressRequest(date,task.getId(),70,null,before.revision(),UUID.randomUUID().toString()))).isInstanceOf(ConflictException.class);
  learning.delete(record.id(),record.version());
  assertThat(snapshot().completionPercent()).isEqualByComparingTo("0");
 }
 @Test void manualReviewWithoutBudgetOrTimeStillRequiresMasteryAndDoesNotAddLearningQuantity() {
  learning.create(new StudyRecordCreateRequest(task.getId(),null,null,studyDay.today(),BigDecimal.ONE,null,null,null,null));
  var item=reviews.addToReview(new ReviewItemCreateRequest(task.getId(),null,null,null,null));
  var config=settings.get();settings.update(new StudySettingsRequest(null,null,null,ReviewPhase.MAIN,1,3,7,config.getVersion()));
  var confirmation=new ReviewConfirmRequest(date,List.of(new ReviewConfirmRequest.Item(item.getId(),null)),true);
  assertThat(reviews.confirm(confirmation).scheduled()).hasSize(1);
  assertThat(reviews.confirm(confirmation).scheduled()).hasSize(1);
  assertThat(reviews.get(item.getId()).getEstimatedMinutes()).isNull();
  var partial=new ReviewDayProgressRequest(item.getId(),date,40,null,reviews.get(item.getId()).getVersion(),null,UUID.randomUUID().toString());
  try (var factory=jakarta.validation.Validation.buildDefaultValidatorFactory()) {
   assertThat(factory.getValidator().validate(partial)).isEmpty();
  }
  var record=reviews.recordDayProgress(partial);
  assertThat(record.durationMinutes()).isNull();
  assertThat(reviews.recordDayProgress(partial).id()).isEqualTo(record.id());
  assertThatThrownBy(()->reviews.recordDayProgress(new ReviewDayProgressRequest(item.getId(),date,100,null,reviews.get(item.getId()).getVersion(),null,UUID.randomUUID().toString()))).hasMessageContaining("掌握");
  reviews.recordDayProgress(new ReviewDayProgressRequest(item.getId(),date,100,null,reviews.get(item.getId()).getVersion(),MasteryResult.MASTERED,UUID.randomUUID().toString()));
  assertThat(tasks.progress(task.getId()).completedAmount()).isEqualByComparingTo("1");
 }

}
