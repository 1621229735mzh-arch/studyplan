package com.kaoyan.study.learning.service;

import com.kaoyan.study.common.TextDigest;
import com.kaoyan.study.common.exception.BusinessException;
import com.kaoyan.study.common.exception.ConflictException;
import com.kaoyan.study.common.exception.NotFoundException;
import com.kaoyan.study.learning.dto.CompletedProblemNumbersRequest;
import com.kaoyan.study.learning.dto.DayConfirmationRequest;
import com.kaoyan.study.learning.dto.DayLearningTaskView;
import com.kaoyan.study.learning.dto.DayProgressRequest;
import com.kaoyan.study.learning.dto.StudyRecordCreateRequest;
import com.kaoyan.study.learning.dto.StudyRecordView;
import com.kaoyan.study.learning.mapper.AcademicCarryMapper;
import com.kaoyan.study.learning.mapper.AcademicCarryMapper.Segment;
import com.kaoyan.study.learning.mapper.StudyRecordMapper;
import com.kaoyan.study.learning.mapper.StudyRecordMapper.DayActivity;
import com.kaoyan.study.plan.dto.DailyPlanItemView;
import com.kaoyan.study.plan.entity.PlanSource;
import com.kaoyan.study.plan.mapper.TaskMapper.ExecutionMetadata;
import com.kaoyan.study.plan.service.DailyPlanService;
import com.kaoyan.study.plan.service.TaskActivityService;
import com.kaoyan.study.plan.service.TaskContinuationService;
import com.kaoyan.study.plan.service.TaskSequenceService;
import com.kaoyan.study.plan.service.TaskService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

import static com.kaoyan.study.plan.service.TaskActivityService.counted;

/** 当日学习安排、累计进度和确认。所有写入都在任务锁保护下创建或撤销学习记录。 */
@Service
public class DayLearningService {
    private static final JsonMapper SIGNATURE_JSON = JsonMapper.builder().build();
    private static final DayActivity NO_ACTIVITY_RECORDS = new DayActivity(null, false, "0:0:0");

    private final StudyRecordService records;
    private final StudyRecordMapper studyRecordMapper;
    private final AcademicCarryMapper academicCarry;
    private final TaskService taskService;
    private final DailyPlanService dailyPlanService;
    private final TaskActivityService activities;
    private final TaskContinuationService continuations;
    private final ContinuationLearningService continuedLearning;
    private final TaskSequenceService sequencePlans;
    private final SequenceLearningService sequences;
    private final TimeDraftService timeDrafts;

    public DayLearningService(StudyRecordService records, StudyRecordMapper studyRecordMapper,
                              TaskService taskService, DailyPlanService dailyPlanService,
                              TaskActivityService activities, TaskContinuationService continuations,
                              ContinuationLearningService continuedLearning, TaskSequenceService sequencePlans,
                              SequenceLearningService sequences, TimeDraftService timeDrafts,
                              AcademicCarryMapper academicCarry) {
        this.records = records;
        this.studyRecordMapper = studyRecordMapper;
        this.academicCarry = academicCarry;
        this.taskService = taskService;
        this.dailyPlanService = dailyPlanService;
        this.activities = activities;
        this.continuations = continuations;
        this.continuedLearning = continuedLearning;
        this.sequencePlans = sequencePlans;
        this.sequences = sequences;
        this.timeDrafts = timeDrafts;
    }

    public List<DayLearningTaskView> dayTasks(LocalDate date) {
        return dayTasks(date, dailyPlanService.list(date), records.list(date, date, null, null));
    }

    public List<DayLearningTaskView> dayTasks(LocalDate date, List<DailyPlanItemView> dayPlans,
                                              List<StudyRecordView> dayRecords) {
        return dayTasks(date, dayPlans, dayRecords, null);
    }

    private Optional<DayLearningTaskView> dayTask(LocalDate date, Long taskId) {
        return dayTasks(date, dailyPlanService.list(date, taskId), records.list(date, date, taskId, null), taskId)
                .stream().findFirst();
    }

    private List<DayLearningTaskView> dayTasks(LocalDate date, List<DailyPlanItemView> dayPlans,
                                              List<StudyRecordView> dayRecords, Long onlyTaskId) {
        var academicSegments = academicCarry.segments(date, onlyTaskId);
        var academicIds = academicSegments.stream().map(Segment::taskId).collect(Collectors.toSet());
        var plans = dayPlans.stream()
                .filter(p -> p.source() != PlanSource.REVIEW && !academicIds.contains(p.taskId()))
                .collect(Collectors.groupingBy(
                    DailyPlanItemView::taskId, LinkedHashMap::new,
                    Collectors.toList()));
        var recordsByTask = dayRecords.stream()
                .filter(record -> record.taskId() != null)
                .collect(Collectors.groupingBy(StudyRecordView::taskId));
        var metadata = taskService.executionMetadata(plans.keySet());
        var activityIds = metadata.values().stream().filter(row -> row.activityMode() != null
                && !"CONTINUED_STUDY".equals(row.activityMode())).map(ExecutionMetadata::taskId).toList();
        Map<Long, DayActivity> activityByTask = activityIds.isEmpty() ? Map.of()
                : studyRecordMapper.dayActivities(date, activityIds).stream()
                    .collect(Collectors.toMap(DayActivity::taskId, Function.identity()));
        var tasks = new ArrayList<>(academicTasks(date, academicSegments, onlyTaskId));
        for (var entry : plans.entrySet()) {
            var execution = metadata.get(entry.getKey());
            if (execution == null) throw new NotFoundException("任务不存在");
            if (!"CONTINUED_STUDY".equals(execution.activityMode())) {
                tasks.add(plannedTask(date, entry.getValue(), recordsByTask.getOrDefault(entry.getKey(), List.of()),
                        execution, activityByTask.getOrDefault(entry.getKey(), NO_ACTIVITY_RECORDS)));
            }
        }
        if (onlyTaskId == null) {
            tasks.addAll(continuedLearning.dayTasks(date));
        } else {
            if (!tasks.isEmpty()) return List.copyOf(tasks);
            var continued = continuedLearning.dayTask(date, onlyTaskId);
            if (continued.isPresent()) return List.of(continued.get());
        }
        for (var task : sequencePlans.dailyPractice(date, onlyTaskId)) {
            var state = sequences.state(task.taskId(), date);
            var completed = completedAmount(recordsByTask.getOrDefault(task.taskId(), List.of()));
            tasks.add(new DayLearningTaskView(task.taskId(), task.subjectId(), task.title(), null, completed,
                    completed.signum() > 0 ? BigDecimal.valueOf(100) : BigDecimal.ZERO, null, null,
                    TextDigest.sha256(task.version() + ":" + date + ":" + state.revision()), state, null, task.unitName()));
        }
        return List.copyOf(tasks);
    }

    private record AcademicLane(Long subjectId, String mode) {}

    private List<DayLearningTaskView> academicTasks(LocalDate date, List<Segment> segments, Long onlyTaskId) {
        var admittedLanes = new HashSet<AcademicLane>();
        var tasks = new ArrayList<DayLearningTaskView>();
        for (var segment : segments) {
            boolean completed = segment.completedOn() != null;
            boolean carried = segment.referenceDate().isBefore(date);
            // Admit one overdue segment per subject and activity type. Keep today's actual work visible.
            boolean next = carried && !completed && admittedLanes.add(new AcademicLane(segment.subjectId(), segment.mode()));
            if (carried && !next && !segment.recordedToday()) continue;
            if (onlyTaskId != null && !onlyTaskId.equals(segment.taskId())) continue;

            BigDecimal remaining = completed ? BigDecimal.ZERO : segment.estimatedMinutes() == null ? null
                    : BigDecimal.valueOf(Math.max(0L, segment.estimatedMinutes() - segment.minutes()));
            var activity = new TaskActivityService.Activity(segment.mode(), segment.description(), segment.flexibleMinutes());
            String revision = TextDigest.sha256(date + ":" + segment.taskVersion() + ":" + segment.planItemId()
                    + ":" + segment.planVersion() + ":" + segment.referenceDate() + ":" + segment.history());
            var context = new DayLearningTaskView.AcademicCarry(segment.referenceDate(), segment.lastNote(), segment.history() != null);
            tasks.add(new DayLearningTaskView(segment.taskId(), segment.subjectId(), segment.title(), null, null,
                    completed ? BigDecimal.valueOf(100) : BigDecimal.ZERO, segment.estimatedMinutes(), remaining,
                    revision, null, activity, segment.unitName(), null, context));
        }
        return tasks;
    }

    private DayLearningTaskView plannedTask(LocalDate date, List<DailyPlanItemView> items,
                                            List<StudyRecordView> taskRecords, ExecutionMetadata execution, DayActivity activityRecords) {
        var first = items.getFirst();
        var taskId = first.taskId();
        var activity = execution.activityMode() == null ? null : new TaskActivityService.Activity(
                execution.activityMode(), execution.description(), execution.flexibleMinutes());
        var planned = activity == null ? items.stream().map(DailyPlanItemView::plannedAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add) : null;
        var completed = completedAmount(taskRecords);
        BigDecimal fraction;
        if (activity == null) {
            fraction = planned.signum() == 0 ? BigDecimal.ONE : completed.divide(planned, 10, RoundingMode.HALF_UP).min(BigDecimal.ONE);
        } else {
            boolean hasCount = counted(activity) && (completed.signum() > 0 || taskRecords.stream().anyMatch(r -> r.reviewAmount() != null));
            fraction = hasCount || activityRecords.completed() ? BigDecimal.ONE : BigDecimal.ZERO;
        }
        Integer estimate = items.stream().anyMatch(x -> x.estimatedMinutes() == null) ? null
                : items.stream().mapToInt(DailyPlanItemView::estimatedMinutes).sum();
        BigDecimal remaining = null;
        if (fraction.compareTo(BigDecimal.ONE) >= 0) {
            remaining = BigDecimal.ZERO;
        } else if (estimate != null && activity != null) {
            int minutes = taskRecords.stream().map(StudyRecordView::durationMinutes).filter(Objects::nonNull).mapToInt(Integer::intValue).sum();
            remaining = BigDecimal.valueOf(Math.max(0, estimate - minutes));
        } else if (estimate != null) {
            remaining = BigDecimal.valueOf(estimate).multiply(BigDecimal.ONE.subtract(fraction)).setScale(1, RoundingMode.HALF_UP);
        }
        var sequence = sequences.state(execution.sequence(), date);
        // Preserve the revision format used by open forms and cached snapshots.
        String revision = execution.version() + ":" + (activity == null ? "" : activity.mode()) + ":"
                + items.stream().sorted(Comparator.comparing(DailyPlanItemView::id))
                    .map(x -> "p" + x.id() + ":" + x.version()).collect(Collectors.joining(","))
                + ";" + taskRecords.stream().sorted(Comparator.comparing(StudyRecordView::id))
                    .map(x -> "r" + x.id() + ":" + x.version()).collect(Collectors.joining(","));
        if (sequence != null) revision += ";sequence:" + sequence.revision();
        if (activity != null && ("CHECK_ONLY".equals(activity.mode()) || counted(activity)))
            revision += ";confirmation:" + activityRecords.history();
        return new DayLearningTaskView(taskId, first.subjectId(), first.taskTitle(), planned, completed,
                fraction.movePointRight(2), estimate, remaining, TextDigest.sha256(revision), sequence, activity, first.unitName());
    }

    private static BigDecimal completedAmount(List<StudyRecordView> records) {
        return records.stream().map(StudyRecordView::amount).filter(Objects::nonNull).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Task lock serializes all confirmations and cancellations for this shared task. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public DayLearningTaskView confirmDay(DayConfirmationRequest request) {
        taskService.requireExistingForUpdate(request.taskId());
        var activity=activities.get(request.taskId());
        if (activity==null || !"CHECK_ONLY".equals(activity.mode()))
            throw new BusinessException("CONFIRMATION_TASK","此入口仅用于完成确认型安排");
        var snapshot=dayTask(request.date(),request.taskId())
                .orElseThrow(()->new NotFoundException("当天安排不存在"));
        boolean completed=snapshot.completionPercent().intValue()==100;
        // A repeated desired state is a no-op; a stale request must never reverse a later change.
        if (completed==request.completed()) return snapshot;
        if (!snapshot.revision().equals(request.revision()))
            throw new ConflictException("DAY_PROGRESS_STALE","当天安排或完成状态已变化，请刷新后重试");
        var retry=studyRecordMapper.findByClientToken(request.clientToken());
        if (retry!=null) throw new ConflictException("TOKEN_REUSED","该提交已处理，请刷新当前状态");
        if (request.completed()) {
            records.createEntry(new StudyRecordCreateRequest(request.taskId(),null,null,request.date(),null,null,
                    null,null,request.clientToken()), true, null, "confirmation");
        } else {
            for (var record:records.list(request.date(),request.date(),request.taskId(),null))
                if (studyRecordMapper.softDelete(record.id(),record.version())!=1)
                    throw new ConflictException("DAY_PROGRESS_STALE","完成记录已变化，请刷新后重试");
        }
        return dayTask(request.date(),request.taskId()).orElseThrow();
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public StudyRecordView recordDayProgress(DayProgressRequest request) {
        if (!request.isProgressSpecified())
            throw new BusinessException("PROGRESS_INPUT","请填写完成比例或已学完页码，二选一");
        if (request.completedPage()!=null && (request.actualAmount()!=null || request.problemNumber()!=null))
            throw new BusinessException("PAGE_PROGRESS_INPUT","页码进度不能同时填写数量或题号");
        taskService.requireExistingForUpdate(request.taskId());
        String signature = progressSignature(request);
        var retry = studyRecordMapper.findByClientToken(request.clientToken());
        if (retry != null) {
            StudyRecordService.requireActiveRetry(retry);
            if (!request.taskId().equals(retry.getTaskId()) || !request.date().equals(retry.getRecordDate()))
                throw new ConflictException("TOKEN_REUSED", "提交令牌已被其他记录使用");
            if (!Objects.equals(request.durationMinutes(), retry.getDurationMinutes()))
                throw new ConflictException("TOKEN_REUSED", "提交令牌已被不同用时的记录使用，请刷新后重试");
            if (request.completedPage()!=null || TextbookPageProgress.hasPageNote(retry.getNote())) {
                var definition=continuations.all().stream().filter(d->d.taskId().equals(request.taskId())).findFirst().orElse(null);
                var range=definition==null ? null : TextbookPageProgress.range(definition.streamTitle(),definition.description());
                if (request.completedPage()==null || range==null
                        || !Objects.equals(range.note(request.completedPage(),request.note()),retry.getNote()))
                    throw new ConflictException("TOKEN_REUSED","提交令牌已被不同页码的记录使用，请刷新后重试");
            } else {
                records.verifyCountRetry(retry,request.taskId(),request.date(),request.actualAmount());
                sequences.verifyNumberRetry(retry,request.taskId(),request.date(),request.completionPercent().compareTo(BigDecimal.valueOf(100))==0 ? BigDecimal.ONE:null,request.problemNumber());
            }
            if (retry.getSubmissionSignature() != null && !signature.equals(retry.getSubmissionSignature()))
                throw new ConflictException("TOKEN_REUSED", "提交令牌已被不同内容使用，请刷新后重试");
            return records.get(retry.getId());
        }
        timeDrafts.consume("task-" + request.taskId(), request.timeRange(), request.durationMinutes());
        continuations.lockForTasks(request.taskId());
        var snapshot = dayTask(request.date(),request.taskId())
                .orElseThrow(() -> new NotFoundException("当天学习安排不存在"));
        if (!snapshot.revision().equals(request.revision()))
            throw new ConflictException("DAY_PROGRESS_STALE", "当天计划或学习记录已变化，请刷新后重试");
        if (request.completedPage()!=null && (snapshot.continuation()==null || snapshot.continuation().pageRange()==null))
            throw new BusinessException("PAGE_PROGRESS_UNAVAILABLE","此任务没有可按页记录的连续教材阅读范围，请使用原进度入口");
        if (snapshot.continuation()!=null) {
            if (request.actualAmount()!=null)
                throw new BusinessException("CONTINUATION_QUANTITY","学习接续只填写完成百分比，不虚构讲数或题数");
            BigDecimal target=request.completedPage()==null ? request.completionPercent()
                    : snapshot.continuation().pageRange().percent(request.completedPage());
            String note=request.completedPage()==null ? request.note() : snapshot.continuation().pageRange().note(request.completedPage(),request.note());
            BigDecimal delta=target.subtract(snapshot.completionPercent());
            if (delta.signum()<0) throw new BusinessException("PROGRESS_DECREASE","累计完成比例不能降低；请修改或删除原学习记录");
            if (continuedLearning.total(request.taskId()).add(delta).compareTo(BigDecimal.valueOf(100))>0)
                throw new BusinessException("CONTINUATION_FUTURE_PROGRESS","该内容已有后续日期进度，请先修改或删除后续记录再补记");
            if (delta.signum()==0 && (request.durationMinutes()==null || request.durationMinutes()==0))
                throw new BusinessException("EMPTY_PROGRESS","请增加完成比例");
            return records.createEntry(new StudyRecordCreateRequest(request.taskId(),null,null,request.date(),null,
                    request.durationMinutes(),null,note,request.clientToken()),false,delta.signum()>0 ? delta:null, signature);
        }
        if (snapshot.activity()!=null) {
            if ("CHECK_ONLY".equals(snapshot.activity().mode()))
                throw new BusinessException("CONFIRMATION_ENTRY","此安排只需勾选完成，不填写数量或用时");
            if (request.completionPercent().signum()!=0 && request.completionPercent().compareTo(BigDecimal.valueOf(100))!=0)
                throw new BusinessException("ACTIVITY_COMPLETION","时间型安排请选择继续记录或结束本次安排；不填写虚构百分比");
            if (!counted(snapshot.activity()) && snapshot.completionPercent().intValue()==100)
                throw new ConflictException("ACTIVITY_ALREADY_COMPLETED","本次安排已结束，请在学习记录中补记或修改");
            if (snapshot.academicCarry() != null && request.completionPercent().intValue() == 100
                    && academicCarry.hasLaterCompletion(request.taskId(), request.date()))
                throw new ConflictException("ACTIVITY_ALREADY_COMPLETED", "这项任务已有后续日期的完成记录，请在学习记录中核对");
            return records.createEntry(new StudyRecordCreateRequest(request.taskId(),null,null,request.date(),request.actualAmount(),request.durationMinutes(),
                    null,request.note(),request.clientToken()),request.completionPercent().compareTo(BigDecimal.valueOf(100))==0, null, signature);
        }
        if (request.actualAmount()!=null) throw new BusinessException("QUANTITY_PROGRESS","数量型任务请使用原有完成比例或学习记录入口");
        if (snapshot.sequence()!=null && request.completionPercent().signum()!=0 && request.completionPercent().compareTo(BigDecimal.valueOf(100))!=0)
            throw new BusinessException("SEQUENCE_WHOLE_ITEM","接续任务只在整题完成后推进；尝试请选择未完成");
        if (snapshot.sequence()!=null && "SELECT_BY_NUMBER".equals(snapshot.sequence().mode()))
            return records.createEntry(new StudyRecordCreateRequest(request.taskId(),null,null,request.date(),
                    request.completionPercent().compareTo(BigDecimal.valueOf(100))==0 ? BigDecimal.ONE:null,request.durationMinutes(),null,null,
                    request.clientToken(),null,request.problemNumber()), false, null, signature);
        var target = snapshot.plannedAmount().multiply(request.completionPercent())
                .movePointLeft(2).setScale(6, RoundingMode.HALF_UP);
        var delta = target.subtract(snapshot.completedAmount());
        if (delta.signum() < 0)
            throw new BusinessException("PROGRESS_DECREASE", "累计完成比例不能降低；请在学习记录中修改或删除原记录");
        if (delta.signum() == 0 && snapshot.sequence()==null && (request.durationMinutes()==null || request.durationMinutes() == 0))
            throw new BusinessException("EMPTY_PROGRESS", "请增加完成比例");
        return records.createEntry(new StudyRecordCreateRequest(request.taskId(), null, null, request.date(),
                delta.signum() == 0 ? null : delta, request.durationMinutes(), null, null, request.clientToken(),
                snapshot.sequence()==null || snapshot.sequence().dayItem()==null ? null : snapshot.sequence().dayItem().id(),request.problemNumber()), false, null, signature);
    }

    // Only payload fields bind the token. A retry may legitimately carry a refreshed day revision.
    private static String progressSignature(DayProgressRequest request) {
        var range = request.timeRange();
        Object[] fields = {request.taskId(), request.date().toString(), decimal(request.completionPercent()),
                request.durationMinutes(), decimal(request.actualAmount()), request.note(),
                request.problemNumber(), request.completedPage(), range == null ? null : range.revision(),
                range == null ? null : range.endedAt().toString()};
        return TextDigest.sha256(SIGNATURE_JSON.writeValueAsString(fields));
    }

    private static String decimal(BigDecimal value) {
        return value == null ? null : value.stripTrailingZeros().toPlainString();
    }

    /** The task lock serializes batches, single records, edits and deletes. All inserts roll back together. */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public List<StudyRecordView> recordCompletedProblems(CompletedProblemNumbersRequest request) {
        var numbers=request.problemNumbers();
        if (numbers==null || numbers.isEmpty() || numbers.size()>200
                || numbers.stream().anyMatch(n->n==null || n<1)
                || numbers.stream().distinct().count()!=numbers.size())
            throw new BusinessException("PROBLEM_NUMBERS_INVALID","请填写不重复的正整数题号，每次最多提交200题");
        if (request.clientToken()==null || request.clientToken().isBlank() || request.clientToken().length()>64)
            throw new BusinessException("TOKEN_REQUIRED","请刷新后重新提交");
        taskService.requireExistingForUpdate(request.taskId());
        var state=sequences.state(request.taskId(),request.date());
        if (state==null || !"SELECT_BY_NUMBER".equals(state.mode()))
            throw new BusinessException("PROBLEM_NUMBER_MODE","此入口仅用于自行填写题号的任务");
        var entries=java.util.stream.IntStream.range(0,numbers.size()).mapToObj(index ->
                new StudyRecordCreateRequest(request.taskId(),null,null,request.date(),BigDecimal.ONE,
                        null,null,null,problemBatchToken(request.clientToken(),index),null,numbers.get(index))).toList();
        var existing=entries.stream().map(e->studyRecordMapper.findByClientToken(e.clientToken())).toList();
        if (existing.stream().anyMatch(Objects::nonNull)) {
            // Atomic batches have contiguous tokens. Checking the next token rejects shortened retries;
            // requiring every requested token rejects extended retries. Payload checks reject reordered/edited retries.
            if (existing.stream().anyMatch(Objects::isNull)
                    || studyRecordMapper.findByClientToken(problemBatchToken(request.clientToken(),numbers.size()))!=null)
                throw new ConflictException("TOKEN_REUSED","该提交令牌已被不同题号列表使用，请刷新后重试");
            for (int i=0;i<entries.size();i++) records.verifyCreateRetry(existing.get(i), entries.get(i), "problem-batch");
            return existing.stream().map(r -> records.get(r.getId())).toList();
        }
        var snapshot=dayTask(request.date(),request.taskId())
                .orElseThrow(()->new NotFoundException("当天学习安排不存在"));
        if (!snapshot.revision().equals(request.revision()))
            throw new ConflictException("DAY_PROGRESS_STALE","当天计划或学习记录已变化，请刷新后重试");
        return entries.stream().map(e -> records.createEntry(e, false, null, "problem-batch")).toList();
    }

    private String problemBatchToken(String token, int index) {
        return TextDigest.sha256("problem-batch:" + token + ":" + index);
    }
}
