package com.kaoyan.study.learning.service;

import com.kaoyan.study.learning.dto.StudyTaskChanged;
import org.springframework.context.ApplicationEventPublisher;
import com.kaoyan.study.plan.service.TaskContinuationService;
import com.kaoyan.study.plan.service.TaskActivityService;
import com.kaoyan.study.common.exception.BusinessException;
import com.kaoyan.study.common.exception.ConflictException;
import com.kaoyan.study.common.exception.NotFoundException;
import com.kaoyan.study.learning.dto.StudyRecordCreateRequest;
import com.kaoyan.study.learning.dto.StudyRecordUpdateRequest;
import com.kaoyan.study.learning.dto.StudyRecordView;
import com.kaoyan.study.learning.entity.StudyRecord;
import com.kaoyan.study.learning.mapper.StudyRecordMapper;
import com.kaoyan.study.plan.entity.Task;
import com.kaoyan.study.plan.service.TaskService;
import static com.kaoyan.study.plan.service.TaskActivityService.counted;
import com.kaoyan.study.settings.service.StudyUnitService;
import com.kaoyan.study.settings.service.SubjectService;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * 学习记录用例。
 *
 * <p>完成量只来自这里，创建计划不会增加完成量。记录变更后统计由查询实时推导，
 * 因此修改、删除会自动反映到进度与图表。
 */
@Service
public class StudyRecordService {

    private final TimeDraftService timeDrafts;
    private final SequenceLearningService sequences;
    private final ContinuationLearningService continuedLearning;
    private final TaskContinuationService continuations;
    private final TaskActivityService activities;
    private final StudyRecordMapper studyRecordMapper;
    private final TaskService taskService;
    private final SubjectService subjectService;
    private final StudyUnitService studyUnitService;
    private final ApplicationEventPublisher events;

    public StudyRecordService(StudyRecordMapper studyRecordMapper,
                              TaskService taskService,
                              SubjectService subjectService,
                              StudyUnitService studyUnitService,
                              SequenceLearningService sequences,
                              TaskActivityService activities,
                              ContinuationLearningService continuedLearning,
                              TaskContinuationService continuations,
                              ApplicationEventPublisher events,
                              TimeDraftService timeDrafts) {
        this.timeDrafts = timeDrafts;
        this.events = events;
        this.continuedLearning = continuedLearning;
        this.continuations = continuations;
        this.activities = activities;
        this.sequences = sequences;
        this.studyRecordMapper = studyRecordMapper;
        this.taskService = taskService;
        this.subjectService = subjectService;
        this.studyUnitService = studyUnitService;
    }

    public List<StudyRecordView> list(LocalDate from, LocalDate to, Long taskId, Long subjectId) {
        return studyRecordMapper.findAll(from, to, taskId, subjectId);
    }

    public StudyRecordView get(Long id) {
        StudyRecordView view = studyRecordMapper.findView(id);
        if (view == null) {
            throw new NotFoundException("学习记录不存在");
        }
        return view;
    }

    /** 目录归类通过学习业务服务检查记录版本；不修改原记录。 */
    @Transactional(propagation = org.springframework.transaction.annotation.Propagation.MANDATORY)
    public StudyRecordView lockForClassification(Long id, Long version) {
        if (studyRecordMapper.lockRecord(id) == null) throw new NotFoundException("学习记录不存在");
        var record = get(id);
        if (version == null || !record.version().equals(version))
            throw new ConflictException("STUDY_RECORD_STALE", "记录已修改，请刷新后重新归类");
        return record;
    }

    /**
     * 提交学习记录。
     *
     * <p>带 {@code clientToken} 的重复提交直接返回已有记录，不会生成第二条：
     * 手机端重试或网络重发都不应该造成重复计数。
     */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public StudyRecordView create(StudyRecordCreateRequest request) {
        return createEntry(request, false, null, "record");
    }

    // DayLearningService calls this within the same transaction as its plan and version checks.
    StudyRecordView createEntry(StudyRecordCreateRequest request, boolean activityCompleted,
                                BigDecimal continuationDelta, String signature) {
        if (request.clientToken() != null && !request.clientToken().isBlank()) {
            StudyRecord existing = studyRecordMapper.findByClientToken(request.clientToken());
            if (existing != null) {
                verifyCreateRetry(existing, request, signature);
                return get(existing.getId());
            }
        }
        StudyRecord record = new StudyRecord();
        record.setRecordDate(request.recordDate());
        record.setAmount(request.amount());
        record.setDurationMinutes(request.durationMinutes());
        record.setContent(request.content());
        record.setNote(request.note());
        record.setClientToken(request.clientToken());
        record.setSubmissionSignature(request.clientToken() == null ? null : signature);
        record.setActivityCompleted(activityCompleted);
        record.setContinuationDelta(continuationDelta);
        applyTaskAndUnit(record, request.taskId(), request.subjectId(), request.unitId(),
                request.amount() != null);

        // Recheck after taking the task lock: an identical retry may have committed while waiting.
        if (request.clientToken()!=null) {
            var retry=studyRecordMapper.findByClientToken(request.clientToken());
            if (retry!=null) { verifyCreateRetry(retry, request, signature); return get(retry.getId()); }
        }
        if (continuations.streamId(request.taskId())!=null && continuedLearning.dayTask(request.recordDate(),request.taskId()).isEmpty())
            throw new ConflictException("CONTINUATION_NOT_AVAILABLE","该内容尚未进入当天安排，请刷新当前学习内容");
        sequences.bind(record,request.sequenceItemId(),request.problemNumber(),null);
        try {
            studyRecordMapper.insert(record);
        } catch (DuplicateKeyException ex) {
            // 并发重复提交：唯一键兜底，返回已存在的那一条
            StudyRecord existing = studyRecordMapper.findByClientToken(request.clientToken());
            if (existing != null) {
                verifyCreateRetry(existing, request, signature);
                return get(existing.getId());
            }
            if (continuations.streamId(record.getTaskId())!=null || counted(activities.get(record.getTaskId())) || sequences.state(record.getTaskId(),record.getRecordDate())!=null)
                throw new ConflictException("TOKEN_REUSED","该提交令牌已使用或已撤销，请刷新后重新提交");
            throw ex;
        }
        String context = request.taskId() != null ? "task-" + request.taskId() : "subject-" + request.subjectId();
        timeDrafts.consume(context, request.timeRange(), request.durationMinutes());
        events.publishEvent(new StudyTaskChanged(record.getTaskId()));
        return get(record.getId());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public StudyRecordView update(Long id, StudyRecordUpdateRequest request) {
        StudyRecord existing = studyRecordMapper.findById(id);
        if (existing == null) {
            throw new NotFoundException("学习记录不存在");
        }
        Stream.of(existing.getTaskId(), request.taskId()).filter(Objects::nonNull)
                .distinct().sorted().forEach(taskService::requireExistingForUpdate);
        existing = studyRecordMapper.findById(id);
        if (existing == null || !existing.getVersion().equals(request.version())) {
            throw new ConflictException("STUDY_RECORD_STALE", "该记录已在其他设备上修改，请刷新后重试");
        }
        continuations.lockForTasks(existing.getTaskId(),request.taskId());
        if (continuations.streamId(existing.getTaskId())!=null && (!Objects.equals(existing.getTaskId(),request.taskId()) || !existing.getRecordDate().equals(request.recordDate())))
            throw new BusinessException("CONTINUATION_IDENTITY","接续进度记录保留原内容与日期；需要更正请删除后重新记录");
        var originalActivity=existing.getTaskId()==null ? null:activities.get(existing.getTaskId());
        var targetActivity=request.taskId()==null ? null:activities.get(request.taskId());
        if (originalActivity!=null && "CHECK_ONLY".equals(originalActivity.mode())
                || targetActivity!=null && "CHECK_ONLY".equals(targetActivity.mode()))
            throw new BusinessException("CONFIRMATION_EDIT","完成确认请在今日勾选或取消，不能修改为数量或用时记录");
        if ((counted(originalActivity) || counted(targetActivity)) && !Objects.equals(existing.getTaskId(),request.taskId()))
            throw new BusinessException("COUNTED_IDENTITY","实际数量记录保留原任务；需要更正归属请删除后重新记录");
        var original=new StudyRecord();
        original.setTaskId(existing.getTaskId());
        original.setSequenceItemId(existing.getSequenceItemId());
        original.setAmount(existing.getAmount());
        if (!Objects.equals(existing.getTaskId(),request.taskId())) existing.setActivityCompleted(false);
        existing.setRecordDate(request.recordDate());
        existing.setAmount(request.amount());
        existing.setReviewAmount(null);
        existing.setDurationMinutes(request.durationMinutes());
        existing.setContent(request.content());
        existing.setNote(request.note());
        applyTaskAndUnit(existing, request.taskId(), request.subjectId(), request.unitId(),
                request.amount() != null);
        if (continuations.streamId(request.taskId())!=null && continuedLearning.dayTask(request.recordDate(),request.taskId()).isEmpty())
            throw new ConflictException("CONTINUATION_NOT_AVAILABLE","该内容尚未进入当天安排，不能将其他记录改挂到这里");
        sequences.bind(existing,request.sequenceItemId(),request.problemNumber(),original);
        if (studyRecordMapper.update(existing) == 0) {
            throw new ConflictException("STUDY_RECORD_STALE", "该记录已在其他设备上修改，请刷新后重试");
        }
        timeDrafts.consume("record-" + id, request.timeRange(), request.durationMinutes());
        events.publishEvent(new StudyTaskChanged(original.getTaskId()));
        if (!Objects.equals(original.getTaskId(),existing.getTaskId()))
            events.publishEvent(new StudyTaskChanged(existing.getTaskId()));
        return get(id);
    }

    /** 删除记录（软删除）。统计查询不再计入，进度随之重算。 */
    @Transactional(isolation = Isolation.READ_COMMITTED)
    public void delete(Long id, Long version) {
        StudyRecord existing = studyRecordMapper.findById(id);
        if (existing == null) {
            throw new NotFoundException("学习记录不存在");
        }
        if (existing.getTaskId() != null) taskService.requireExistingForUpdate(existing.getTaskId());
        existing = studyRecordMapper.findById(id);
        if (existing == null || !existing.getVersion().equals(version)) {
            throw new ConflictException("STUDY_RECORD_STALE", "该记录已在其他设备上修改，请刷新后重试");
        }
        continuations.lockForTasks(existing.getTaskId());
        if (studyRecordMapper.softDelete(id, version) == 0) {
            throw new ConflictException("STUDY_RECORD_STALE", "该记录已在其他设备上修改，请刷新后重试");
        }
        events.publishEvent(new StudyTaskChanged(existing.getTaskId()));
    }


    static void requireActiveRetry(StudyRecord existing) {
        if (existing.getDeletedAt() != null)
            throw new ConflictException("TOKEN_REUSED", "该提交已撤销，请刷新后重新提交");
    }

    /** Compare effective task ownership: omitted subject/unit inherit the task, decimals ignore scale. */
    void verifyCreateRetry(StudyRecord existing, StudyRecordCreateRequest request, String signature) {
        requireActiveRetry(existing);
        if (existing.getSubmissionSignature() != null && !signature.equals(existing.getSubmissionSignature()))
            throw new ConflictException("TOKEN_REUSED", "提交令牌已被不同内容使用，请刷新后重试");
        verifyCountRetry(existing, request.taskId(), request.recordDate(), request.amount());
        sequences.verifyNumberRetry(existing, request.taskId(), request.recordDate(), request.amount(), request.problemNumber());
        var savedAmount = existing.getReviewAmount() != null ? existing.getReviewAmount() : existing.getAmount();
        boolean sameAmount = savedAmount == null ? request.amount() == null
                : request.amount() != null && savedAmount.compareTo(request.amount()) == 0;
        if (!Objects.equals(existing.getTaskId(), request.taskId())
                || !Objects.equals(existing.getRecordDate(), request.recordDate())
                || !sameAmount
                || (request.taskId() == null || request.subjectId() != null) && !Objects.equals(existing.getSubjectId(), request.subjectId())
                || (request.taskId() == null || request.unitId() != null) && !Objects.equals(existing.getUnitId(), request.unitId())
                || !Objects.equals(existing.getDurationMinutes(), request.durationMinutes())
                || !Objects.equals(existing.getContent(), request.content())
                || !Objects.equals(existing.getNote(), request.note())
                || request.sequenceItemId() != null && !Objects.equals(existing.getSequenceItemId(), request.sequenceItemId()))
            throw new ConflictException("TOKEN_REUSED", "提交令牌已被不同内容使用，请刷新后重试");
    }

    void verifyCountRetry(StudyRecord existing,Long taskId,LocalDate date,BigDecimal amount) {
        if (!counted(activities.get(existing.getTaskId())) && !counted(activities.get(taskId))) return;
        var saved=existing.getReviewAmount()!=null ? existing.getReviewAmount():existing.getAmount();
        if (!Objects.equals(taskId,existing.getTaskId()) || !date.equals(existing.getRecordDate())
                || saved==null || amount==null || saved.compareTo(amount)!=0)
            throw new ConflictException("TOKEN_REUSED","提交令牌已被不同内容使用，请刷新后重试");
    }

    /**
     * 确定记录归属的科目与单位。
     *
     * <p>关联任务时以任务为准，避免出现“任务单位是讲、记录单位是页”的脏数据。
     * 计划外学习只有在填写了完成量时才必须给出科目与单位：没有完成量的记录只计入学习时长，
     * 不计入任何单位的进度，因此允许科目与单位为空。
     */
    private void applyTaskAndUnit(StudyRecord record, Long taskId, Long subjectId, Long unitId, boolean hasAmount) {
        if (taskId != null) {
            Task task = taskService.requireExistingForUpdate(taskId);
            continuations.lockForTasks(taskId);
            var activity=activities.get(taskId);
            if (counted(activity)) {
                if (record.getId()==null && (record.getClientToken()==null || record.getClientToken().isBlank()))
                    throw new BusinessException("TOKEN_REQUIRED","实际数量记录需要提交令牌，请刷新后重试");
                var amount=record.getAmount();
                if (amount==null || amount.signum()<=0 || amount.stripTrailingZeros().scale()>0 || amount.compareTo(new BigDecimal("99999999"))>0)
                    throw new BusinessException("ACTUAL_COUNT_REQUIRED","请填写本次实际数量（1—99999999 的整数），未学习无需提交");
                if (record.getSequenceItemId()!=null || record.getContinuationDelta()!=null)
                    throw new BusinessException("COUNTED_IDENTITY","实际数量记录不能关联接续题目或百分比");
                record.setActivityCompleted(true);
                if ("COUNT_REVIEW".equals(activity.mode())) {
                    record.setReviewAmount(amount);
                    record.setAmount(null);
                }
            }
            if (activity!=null && "CONTINUED_STUDY".equals(activity.mode()) && hasAmount)
                throw new BusinessException("CONTINUATION_QUANTITY","学习接续百分比独立于实际题量，不填写虚构完成量");
            if (activity!=null && "CHECK_ONLY".equals(activity.mode())
                    && (!record.isActivityCompleted() || hasAmount || record.getDurationMinutes()!=null))
                throw new BusinessException("CONFIRMATION_ENTRY","完成确认只能通过当日勾选保存，不能填写数量或时长");
            if (activity!=null && "RECAP".equals(activity.mode()) && hasAmount)
                throw new BusinessException("RECAP_QUANTITY","复盘与订正不增加首次完成量；新学内容请单独记录");
            if (unitId != null && !unitId.equals(task.getUnitId())) {
                throw new BusinessException("UNIT_MISMATCH", "记录的计量单位必须与任务的计量单位一致");
            }
            if (subjectId != null && !subjectId.equals(task.getSubjectId())) {
                throw new BusinessException("SUBJECT_MISMATCH", "记录的科目必须与任务的科目一致");
            }
            record.setTaskId(taskId);
            record.setSubjectId(task.getSubjectId());
            record.setUnitId(task.getUnitId());
            return;
        }
        record.setTaskId(null);
        if (!hasAmount) {
            // 内容记录允许没有数量；保留用户选择的归属，不编造计量单位。
            if (subjectId != null) subjectService.requireExisting(subjectId);
            if (unitId != null) studyUnitService.get(unitId);
            record.setSubjectId(subjectId);
            record.setUnitId(unitId);
            return;
        }
        if (subjectId == null || unitId == null) {
            throw new BusinessException("RECORD_TARGET_REQUIRED", "计划外学习的完成量需要同时选择科目与计量单位");
        }
        subjectService.requireExisting(subjectId);
        studyUnitService.get(unitId);
        record.setSubjectId(subjectId);
        record.setUnitId(unitId);
    }
}
