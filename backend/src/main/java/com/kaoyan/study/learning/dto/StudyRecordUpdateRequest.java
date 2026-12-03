package com.kaoyan.study.learning.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * 修改学习记录。必须携带 version，避免覆盖其他设备上的修改。
 *
 * <p>与提交一致：可以不填完成量（只记时长），此时科目与单位可为空。
 */
public record StudyRecordUpdateRequest(
        Long taskId,

        Long subjectId,

        Long unitId,

        @NotNull(message = "请选择学习日期")
        LocalDate recordDate,

        @DecimalMin(value = "0.000001", message = "完成量必须大于 0")
        @Digits(integer = 8, fraction = 6, message = "完成量最多支持 8 位整数和 6 位小数")
        BigDecimal amount,

        @Min(value = 0, message = "用时不能为负数")
        Integer durationMinutes,

        @Size(max = 500, message = "学习内容过长")
        String content,

        @Size(max = 1000, message = "复盘过长")
        String note,

        @NotNull(message = "缺少数据版本，无法安全修改")
        Long version,
        Long sequenceItemId, @Min(1) Integer problemNumber, @jakarta.validation.Valid StudyTimeRange timeRange) {
    public StudyRecordUpdateRequest(Long taskId, Long subjectId, Long unitId, LocalDate recordDate,
            BigDecimal amount, Integer durationMinutes, String content, String note, Long version, Long sequenceItemId, Integer problemNumber) {
        this(taskId, subjectId, unitId, recordDate, amount, durationMinutes, content, note, version, sequenceItemId, problemNumber, null);
    }
    public StudyRecordUpdateRequest(Long taskId, Long subjectId, Long unitId, LocalDate recordDate,
            BigDecimal amount, Integer durationMinutes, String content, String note, Long version, Long sequenceItemId) {
        this(taskId,subjectId,unitId,recordDate,amount,durationMinutes,content,note,version,sequenceItemId,null);
    }
    public StudyRecordUpdateRequest(Long taskId, Long subjectId, Long unitId, LocalDate recordDate,
            BigDecimal amount, Integer durationMinutes, String content, String note, Long version) {
        this(taskId,subjectId,unitId,recordDate,amount,durationMinutes,content,note,version,null);
    }
}
