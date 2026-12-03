package com.kaoyan.study.learning.dto;
import java.math.BigDecimal;
import java.time.LocalDate;
public record DayLearningTaskView(Long id, Long subjectId, String title, BigDecimal plannedAmount,
    BigDecimal completedAmount, BigDecimal completionPercent, Integer estimatedMinutes,
    BigDecimal remainingMinutes, String revision, com.kaoyan.study.learning.service.SequenceLearningService.State sequence,
    com.kaoyan.study.plan.service.TaskActivityService.Activity activity, String unitName,
    com.kaoyan.study.learning.service.ContinuationLearningService.Context continuation, AcademicCarry academicCarry) {
    public record AcademicCarry(LocalDate referenceDate, String lastNote, boolean started) {}

    public DayLearningTaskView(Long id, Long subjectId, String title, BigDecimal plannedAmount,
        BigDecimal completedAmount, BigDecimal completionPercent, Integer estimatedMinutes, BigDecimal remainingMinutes,
        String revision, com.kaoyan.study.learning.service.SequenceLearningService.State sequence,
        com.kaoyan.study.plan.service.TaskActivityService.Activity activity, String unitName,
        com.kaoyan.study.learning.service.ContinuationLearningService.Context continuation) {
        this(id,subjectId,title,plannedAmount,completedAmount,completionPercent,estimatedMinutes,remainingMinutes,revision,sequence,activity,unitName,continuation,null);
    }
    public DayLearningTaskView(Long id,Long subjectId,String title,BigDecimal plannedAmount,
        BigDecimal completedAmount,BigDecimal completionPercent,Integer estimatedMinutes,BigDecimal remainingMinutes,
        String revision,com.kaoyan.study.learning.service.SequenceLearningService.State sequence,
        com.kaoyan.study.plan.service.TaskActivityService.Activity activity,String unitName) {
        this(id,subjectId,title,plannedAmount,completedAmount,completionPercent,estimatedMinutes,remainingMinutes,revision,sequence,activity,unitName,null);
    }
}
