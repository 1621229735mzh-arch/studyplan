package com.kaoyan.study.learning.service;

import com.kaoyan.study.common.TextDigest;
import com.kaoyan.study.learning.dto.DayLearningTaskView;
import com.kaoyan.study.learning.mapper.ContinuationProgressMapper;
import com.kaoyan.study.learning.mapper.ContinuationProgressMapper.Row;
import com.kaoyan.study.plan.service.TaskActivityService;
import com.kaoyan.study.plan.service.TaskContinuationService;
import com.kaoyan.study.plan.service.TaskContinuationService.Definition;
import org.springframework.stereotype.Service;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

/** Derives admission dates and percentages from records; reading never moves or creates plans. */
@Service
public class ContinuationLearningService {
    public record Context(Long streamId,String title,Integer position,LocalDate referenceDate,boolean carried,boolean optional,
            boolean referenceDay,TextbookPageProgress.Range pageRange) {
        public Context(Long streamId,String title,Integer position,LocalDate referenceDate,boolean carried,boolean optional,boolean referenceDay) {
            this(streamId,title,position,referenceDate,carried,optional,referenceDay,null);
        }
    }
    private final TaskContinuationService plans;
    private final ContinuationProgressMapper records;
    public ContinuationLearningService(TaskContinuationService plans,ContinuationProgressMapper records) {
        this.plans=plans; this.records=records;
    }
    public BigDecimal total(Long taskId) { return records.total(taskId); }
    public List<DayLearningTaskView> dayTasks(LocalDate date) {
        var groups=plans.all().stream().collect(Collectors.groupingBy(Definition::streamId,LinkedHashMap::new,Collectors.toList()));
        if (groups.isEmpty()) return List.of();
        var history=records.histories(groups.keySet()).stream().collect(Collectors.groupingBy(
                ContinuationProgressMapper.StreamRow::streamId,
                Collectors.mapping(ContinuationProgressMapper.StreamRow::record, Collectors.toList())));
        var result=new ArrayList<DayLearningTaskView>();
        for (var group:groups.entrySet()) result.addAll(project(group.getValue(),history.getOrDefault(group.getKey(),List.of()),date));
        return result;
    }

    public Optional<DayLearningTaskView> dayTask(LocalDate date, Long taskId) {
        Long streamId=plans.streamId(taskId);
        if (streamId==null) return Optional.empty();
        return project(plans.forStream(streamId),records.history(streamId),date).stream()
                .filter(task->task.id().equals(taskId)).findFirst();
    }

    /** Partial progress admits the next chunk on the next study date. Completing all earlier
     * chunks admits it immediately, even ahead of its reference date. Gaps never accumulate slots. */
    public static List<DayLearningTaskView> project(List<Definition> definitions,List<Row> history,LocalDate date) {
        var ordered=definitions.stream().sorted(Comparator.comparing(Definition::position)).toList();
        if (ordered.isEmpty()) return List.of();
        var active=history.stream().filter(r->!r.deleted() && !r.recordDate().isAfter(date))
                .collect(Collectors.groupingBy(Row::taskId));
        boolean referenceDay=!ordered.getFirst().referenceDaysOnly()
                || ordered.stream().anyMatch(d->date.equals(d.referenceDate()));
        String revision=TextDigest.sha256("reference-day-continuation-v4"+ordered+history+date);
        var result=new ArrayList<DayLearningTaskView>();
        LocalDate admitted=null;
        List<Row> previousRows=List.of();
        boolean prefixCompleted=true;
        LocalDate prefixCompletedAt=null;
        for (var definition:ordered) {
            var own=active.getOrDefault(definition.taskId(),List.of());
            boolean optional=false;
            if (admitted==null && definition.equals(ordered.getFirst()))
                admitted=definition.availableFrom()==null ? definition.referenceDate():definition.availableFrom();
            else if (admitted!=null) {
                final LocalDate previousAdmission=admitted;
                var firstProgress=previousRows.stream().filter(r->r.delta()!=null && r.delta().signum()>0
                        && !r.recordDate().isBefore(previousAdmission)).map(Row::recordDate).min(LocalDate::compareTo).orElse(null);
                admitted=firstProgress==null ? null : firstProgress.plusDays(1);
                if (prefixCompleted && prefixCompletedAt!=null && (admitted==null || prefixCompletedAt.isBefore(admitted))) {
                    admitted=prefixCompletedAt;
                    optional=admitted.equals(date) && own.isEmpty();
                }
            }
            // A correction may reopen an older chunk. Retain later records with their true task identity.
            var ownDate=own.stream().map(Row::recordDate).min(LocalDate::compareTo).orElse(null);
            if (ownDate!=null && (admitted==null || ownDate.isBefore(admitted))) admitted=ownDate;
            previousRows=own;
            var completedAt=completionDate(own);
            prefixCompleted=prefixCompleted && completedAt!=null;
            if (prefixCompleted && (prefixCompletedAt==null || completedAt.isAfter(prefixCompletedAt)))
                prefixCompletedAt=completedAt;
            if (admitted==null || date.isBefore(admitted)) continue;
            var before=percent(own.stream().filter(r->r.recordDate().isBefore(date)).toList());
            var completed=percent(own);
            // Rotation chooses new material; it must not hide previously due or started unfinished work.
            // Unstarted future material and today's optional next chunk remain choices, without accumulating slots.
            if (!referenceDay && own.stream().noneMatch(r->r.recordDate().equals(date))) {
                boolean unfinished=completed.compareTo(BigDecimal.valueOf(100))<0;
                boolean carriedUnfinished=unfinished && admitted.isBefore(date)
                        && (completed.signum()>0 || definition.referenceDate().isBefore(date));
                optional=!carriedUnfinished;
            }
            if (before.compareTo(BigDecimal.valueOf(100))>=0 && own.stream().noneMatch(r->r.recordDate().equals(date))) continue;
            var remaining=completed.compareTo(BigDecimal.valueOf(100))>=0 ? BigDecimal.ZERO
                    : definition.estimatedMinutes()==null ? null : BigDecimal.valueOf(definition.estimatedMinutes()).multiply(BigDecimal.ONE.subtract(completed.movePointLeft(2)))
                    .setScale(1,RoundingMode.HALF_UP);
            var activity=new TaskActivityService.Activity("CONTINUED_STUDY",definition.description(),0);
            result.add(new DayLearningTaskView(definition.taskId(),definition.subjectId(),definition.title(),null,null,completed,
                    definition.estimatedMinutes(),remaining,revision,null,activity,definition.unitName(),
                    new Context(definition.streamId(),definition.streamTitle(),definition.position(),definition.referenceDate(),admitted.isBefore(date),optional,referenceDay,
                            TextbookPageProgress.range(definition.streamTitle(),definition.description()))));
        }
        return result;
    }
    private static LocalDate completionDate(List<Row> rows) {
        BigDecimal cumulative=BigDecimal.ZERO;
        for (var row:rows.stream().sorted(Comparator.comparing(Row::recordDate)).toList()) {
            if (row.delta()!=null) cumulative=cumulative.add(row.delta());
            if (cumulative.compareTo(BigDecimal.valueOf(100))>=0) return row.recordDate();
        }
        return null;
    }
    private static BigDecimal percent(List<Row> rows) {
        return rows.stream().map(Row::delta).filter(Objects::nonNull).reduce(BigDecimal.ZERO,BigDecimal::add).min(BigDecimal.valueOf(100));
    }
}
