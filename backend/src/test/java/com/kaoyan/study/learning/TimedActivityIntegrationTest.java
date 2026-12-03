package com.kaoyan.study.learning;

import com.kaoyan.study.common.exception.BusinessException;
import com.kaoyan.study.common.exception.ConflictException;
import com.kaoyan.study.learning.dto.*;
import com.kaoyan.study.learning.service.DayLearningService;
import com.kaoyan.study.learning.service.StudyRecordService;
import com.kaoyan.study.plan.dto.*;
import com.kaoyan.study.plan.service.*;
import com.kaoyan.study.settings.dto.*;
import com.kaoyan.study.settings.service.*;
import com.kaoyan.study.support.MySqlTestSupport;
import com.kaoyan.study.today.dto.TodayChecklistTask;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

@SpringBootTest(webEnvironment=SpringBootTest.WebEnvironment.RANDOM_PORT)
class TimedActivityIntegrationTest {
    @DynamicPropertySource static void db(DynamicPropertyRegistry r) { MySqlTestSupport.registerDataSource(r); }
    @Autowired PlanImportService imports;
    @Autowired DayLearningService dayLearning;
    @Autowired StudyRecordService records;
    @Autowired TaskService tasks;
    @Autowired DailyPlanService daily;
    @Autowired PlanWorkspaceService workspace;
    @Autowired SubjectService subjects;
    @Autowired StudyUnitService units;
    @Autowired com.kaoyan.study.today.service.TodayService today;
    Long study,recap,subjectId;
    String source;
    LocalDate date=LocalDate.of(2026,10,15);
    @BeforeEach void setup() {
        String suffix=UUID.randomUUID().toString().substring(0,8);
        String subject="数学-"+suffix,unit="题-"+suffix;
        subjectId=subjects.create(new SubjectRequest(subject,null,null,0,true)).getId();
        units.create(new StudyUnitRequest(unit,0,true));
        source="""
          {"schemaVersion":3,"planId":"%s","title":"限时高数","startDate":"2026-10-15","endDate":"2026-10-15",
           "goals":[],"months":[{"month":"2026-10","title":"本月"}],"weeks":[{"startDate":"2026-10-12","title":"本周"}],
           "tasks":[{"key":"learn","subject":"%s","unit":"%s","title":"新学练习","plannedAmount":null,
             "activity":{"mode":"TIMED_STUDY","description":"首次题量据实","flexibleMinutes":30}},
             {"key":"recap","subject":"%s","unit":"%s","title":"复盘","plannedAmount":null,
             "activity":{"mode":"RECAP","description":"不重复计量","flexibleMinutes":0}}],
           "days":[{"date":"2026-10-15","items":[{"taskKey":"learn","amount":null,"estimatedMinutes":100},
                    {"taskKey":"recap","amount":null,"estimatedMinutes":20}]}]}
          """.formatted(suffix,subject,unit,subject,unit);
        var preview=imports.preview(source);
        assertThat(tasks.list(subjectId,null,null)).isEmpty();
        imports.confirm(new PlanImportRequest(source,preview.previewToken()));
        var all=tasks.list(subjectId,null,null);
        study=all.stream().filter(t->t.getTitle().equals("新学练习")).findFirst().orElseThrow().getId();
        recap=all.stream().filter(t->t.getTitle().equals("复盘")).findFirst().orElseThrow().getId();
    }
    com.kaoyan.study.learning.dto.DayLearningTaskView snapshot(Long task) {
        return dayLearning.dayTasks(date).stream().filter(t->t.id().equals(task)).findFirst().orElseThrow();
    }
    DayProgressRequest request(Long task,int percent,int minutes,BigDecimal amount,String token) {
        return new DayProgressRequest(date,task,percent,minutes,snapshot(task).revision(),token,amount,"教材p12；基础篇第5题；卡在条件");
    }
    @Test void actualQuantityIsIndependentOfTimeAndDeletingReopensActivity() {
        var initialCounts=today.today(date).taskCounts();
        var first=dayLearning.recordDayProgress(request(study,0,40,new BigDecimal("3"),UUID.randomUUID().toString()));
        var startedCounts=new com.kaoyan.study.today.dto.TodayTaskCounts(
                initialCounts.completed(),initialCounts.inProgress()+1,initialCounts.remaining()-1);
        assertThat(today.today(date).taskCounts()).isEqualTo(startedCounts);
        assertThat(first.amount()).isEqualByComparingTo("3");
        assertThat(snapshot(study).plannedAmount()).isNull();
        assertThat(snapshot(study).completionPercent()).isEqualByComparingTo("0");
        assertThat(snapshot(study).remainingMinutes()).isEqualByComparingTo("60");
        var req=request(study,100,50,new BigDecimal("2"),UUID.randomUUID().toString());
        var done=dayLearning.recordDayProgress(req);
        assertThat(dayLearning.recordDayProgress(req).id()).isEqualTo(done.id());
        assertThat(today.today(date).taskCounts()).isEqualTo(new com.kaoyan.study.today.dto.TodayTaskCounts(
                initialCounts.completed()+1,initialCounts.inProgress(),initialCounts.remaining()-1));
        assertThat(snapshot(study).completionPercent()).isEqualByComparingTo("100");
        assertThat(snapshot(study).remainingMinutes()).isEqualByComparingTo("0");
        assertThat(tasks.progress(study).completedAmount()).isEqualByComparingTo("5");
        records.delete(done.id(),done.version());
        assertThat(today.today(date).taskCounts()).isEqualTo(startedCounts);
        assertThat(snapshot(study).completionPercent()).isEqualByComparingTo("0");
        assertThat(tasks.progress(study).completedAmount()).isEqualByComparingTo("3");
    }
    @Test void recapCannotAddQuantityViaEitherRecordEntryOrEdit() {
        assertThatThrownBy(()->dayLearning.recordDayProgress(request(recap,100,20,BigDecimal.ONE,UUID.randomUUID().toString()))).isInstanceOf(BusinessException.class);
        var record=dayLearning.recordDayProgress(request(recap,100,20,null,UUID.randomUUID().toString()));
        assertThat(record.amount()).isNull();
        assertThatThrownBy(()->records.create(new StudyRecordCreateRequest(recap,null,null,date,BigDecimal.ONE,10,null,null,UUID.randomUUID().toString()))).isInstanceOf(BusinessException.class);
        assertThatThrownBy(()->records.update(record.id(),new StudyRecordUpdateRequest(recap,null,null,date,BigDecimal.ONE,20,null,null,record.version()))).isInstanceOf(BusinessException.class);
        assertThat(tasks.progress(recap).completedAmount()).isEqualByComparingTo("0");
    }
    @Test void staleDevicesAndInventedPercentagesAreRejected() {
        var stale=request(study,100,20,null,UUID.randomUUID().toString());
        dayLearning.recordDayProgress(request(study,0,10,null,UUID.randomUUID().toString()));
        assertThatThrownBy(()->dayLearning.recordDayProgress(stale)).isInstanceOf(BusinessException.class);
        assertThatThrownBy(()->dayLearning.recordDayProgress(request(study,50,20,null,UUID.randomUUID().toString()))).isInstanceOf(BusinessException.class);
        assertThat(dayLearning.recordDayProgress(request(study,100,0,null,UUID.randomUUID().toString())).durationMinutes()).isZero();
    }
    @Test void timeOnlyWorkspaceDoesNotInventQuantityAndAllowsBudgetEdit() {
        var result=workspace.read(date,date,subjectId);
        assertThat(result.entries()).hasSize(2).allSatisfy(e->assertThat(e.plannedAmount()).isNull());
        assertThat(result.months().getFirst().amounts().getFirst().plannedAmount()).isNull();
        var item=daily.list(date).stream().filter(i->i.taskId().equals(study)).findFirst().orElseThrow();
        daily.adjust(date,item.id(),new DailyItemAdjustRequest(null,item.version(),"校准用时",90));
        assertThat(snapshot(study).estimatedMinutes()).isEqualTo(90);
        var changed=daily.list(date).stream().filter(i->i.taskId().equals(study)).findFirst().orElseThrow();
        assertThatThrownBy(()->daily.adjust(date,changed.id(),new DailyItemAdjustRequest(BigDecimal.ONE,changed.version(),"伪造题数",90))).isInstanceOf(BusinessException.class);
    }
    @Test void strictImportKeepsLegacyQuantitiesRequiredAndActivityMetadataTyped() {
        for (String invalid:new String[]{source.replace("\"schemaVersion\":3","\"schemaVersion\":1"),
                source.replace("\"flexibleMinutes\":30","\"flexibleMinutes\":\"30\""),
                source.replace("\"amount\":null","\"amount\":1"),
                source.replace("\"estimatedMinutes\":100","\"estimatedMinutes\":null"),
                source.replace("TIMED_STUDY","OTHER")})
            assertThatThrownBy(()->imports.preview(invalid)).isInstanceOf(BusinessException.class);
    }

    @Test void canEndStudyAndRecapWithoutRecordingTime() {
        for (var id:java.util.List.of(study,recap)) {
            var req=new DayProgressRequest(date,id,100,null,snapshot(id).revision(),UUID.randomUUID().toString(),null,null);
            var saved=dayLearning.recordDayProgress(req);
            assertThat(saved.durationMinutes()).isNull();
            assertThat(saved.amount()).isNull();
            assertThat(dayLearning.recordDayProgress(req).id()).isEqualTo(saved.id());
            assertThat(snapshot(id).completionPercent()).isEqualByComparingTo("100");
            records.delete(saved.id(),saved.version());
            assertThat(snapshot(id).completionPercent()).isEqualByComparingTo("0");
        }
    }
    @Test void importedActivitiesDoNotRequireEstimates() {
        var withoutTime=source.replaceAll("\"estimatedMinutes\":(100|20)","\"estimatedMinutes\":null")
                .replaceAll("\"flexibleMinutes\":(30|0)","\"flexibleMinutes\":null");
        withoutTime=withoutTime.replaceFirst("\"planId\":\"[^\"]+\"", "\"planId\":\""+UUID.randomUUID()+"\"");
        var preview=imports.preview(withoutTime);
        assertThat(preview).isNotNull();
        imports.confirm(new PlanImportRequest(withoutTime,preview.previewToken()));
        assertThat(daily.list(date).stream().filter(p->p.subjectId().equals(subjectId)).filter(p->!p.taskId().equals(study) && !p.taskId().equals(recap)).toList()).hasSize(2).allSatisfy(p->assertThat(p.estimatedMinutes()).isNull());
        var item=daily.list(date).stream().filter(p->p.taskId().equals(study)).findFirst().orElseThrow();
        daily.adjust(date,item.id(),new DailyItemAdjustRequest(null,item.version(),"无需计时",null));
        assertThat(snapshot(study).estimatedMinutes()).isNull();
    }

    @Test
    @Transactional(isolation = Isolation.READ_COMMITTED)
    void academicWorkCarriesBySubjectAndActivityWithoutChangingTheCalendar() {
        for (var name : List.of("微机原理", "数据库")) {
            if (subjects.list(false).stream().noneMatch(subject -> subject.getName().equals(name))) {
                subjects.create(new SubjectRequest(name, "期末课程", null, 100, true));
            }
        }
        var file = """
            {"schemaVersion":3,"planId":"%s","title":"四科期末接续验证","startDate":"2026-01-05","endDate":"2026-01-07",
             "goals":[],"months":[{"month":"2026-01","title":"本月"}],"weeks":[{"startDate":"2026-01-05","title":"本周"}],
             "tasks":[
               {"key":"intro","subject":"微机原理","unit":"题","title":"微机第一段","plannedAmount":null,"activity":{"mode":"TIMED_STUDY"}},
               {"key":"second","subject":"微机原理","unit":"题","title":"微机第二段","plannedAmount":null,"activity":{"mode":"TIMED_STUDY"}},
               {"key":"exercise","subject":"微机原理","unit":"题","title":"微机练习","plannedAmount":null,"activity":{"mode":"RECAP"}},
               {"key":"new","subject":"微机原理","unit":"题","title":"微机第三段","plannedAmount":null,"activity":{"mode":"TIMED_STUDY"}},
               {"key":"database","subject":"数据库","unit":"题","title":"数据库进度","plannedAmount":null,"activity":{"mode":"TIMED_STUDY"}}],
             "days":[{"date":"2026-01-05","items":[{"taskKey":"intro","amount":null,"estimatedMinutes":50},
                {"taskKey":"second","amount":null,"estimatedMinutes":40},{"taskKey":"exercise","amount":null,"estimatedMinutes":20}]},
                {"date":"2026-01-06","items":[{"taskKey":"new","amount":null,"estimatedMinutes":30},
                {"taskKey":"database","amount":null,"estimatedMinutes":25}]},
                {"date":"2026-01-07","items":[]}]}
            """.formatted(UUID.randomUUID());
        var preview = imports.preview(file);
        imports.confirm(new PlanImportRequest(file, preview.previewToken()));
        var original = LocalDate.of(2026, 1, 5);
        var next = original.plusDays(1);
        var followup = original.plusDays(2);
        var first = academicTask(original, "微机第一段");
        var partial = dayLearning.recordDayProgress(new DayProgressRequest(original, first.id(), 0, 18,
                first.revision(), UUID.randomUUID().toString(), null, "读到第 30 页"));

        assertThat(today.today(next).plannedTasks()).extracting(DailyPlanItemView::taskTitle)
                .containsExactly("微机第三段", "数据库进度");
        assertThat(academicTasks(next).stream().filter(task -> task.completionPercent().signum() == 0))
                .extracting(TodayChecklistTask::title).containsExactly("微机第一段", "微机练习", "微机第三段", "数据库进度");
        var carried = academicTask(next, "微机第一段");
        assertThat(carried.academicCarry().referenceDate()).isEqualTo(original);
        assertThat(carried.academicCarry().lastNote()).isEqualTo("读到第 30 页");
        assertThat(carried.academicCarry().started()).isTrue();
        assertThat(carried.remainingMinutes()).isEqualByComparingTo("32");

        var completion = new DayProgressRequest(next, carried.id(), 100, 12,
                carried.revision(), UUID.randomUUID().toString(), null, null);
        var saved = dayLearning.recordDayProgress(completion);
        assertThat(dayLearning.recordDayProgress(completion).id()).isEqualTo(saved.id());
        assertThat(saved.recordDate()).isEqualTo(next);
        assertThat(academicTask(next, "微机第一段").completionPercent()).isEqualByComparingTo("100");
        assertThat(academicTask(next, "微机第二段").academicCarry().referenceDate()).isEqualTo(original);
        assertThat(academicTasks(followup)).extracting(TodayChecklistTask::title)
                .containsExactly("微机第二段", "微机练习", "数据库进度");
        assertThatThrownBy(() -> dayLearning.recordDayProgress(new DayProgressRequest(original, first.id(), 100,
                null, academicTask(original, "微机第一段").revision(), UUID.randomUUID().toString(), null, null)))
                .isInstanceOf(ConflictException.class);

        records.delete(saved.id(), saved.version());
        assertThat(academicTask(followup, "微机第一段").remainingMinutes()).isEqualByComparingTo("32");
        records.delete(partial.id(), partial.version());
        assertThat(academicTask(followup, "微机第一段").academicCarry().lastNote()).isNull();
    }

    private List<TodayChecklistTask> academicTasks(LocalDate on) {
        return today.today(on).sections().stream().flatMap(section -> section.tasks().stream())
                .filter(task -> task.academicCarry() != null).toList();
    }

    private TodayChecklistTask academicTask(LocalDate on, String title) {
        return academicTasks(on).stream().filter(task -> task.title().equals(title)).findFirst().orElseThrow();
    }

}
