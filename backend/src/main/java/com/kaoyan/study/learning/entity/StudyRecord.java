package com.kaoyan.study.learning.entity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * 学习记录：实际完成量的唯一依据。
 *
 * <p>删除采用软删除，历史可追溯；所有统计只计入未删除记录，因此修改与删除后统计会自然重算。
 */
public class StudyRecord {

    private Long id;
    private Long taskId;
    private Long sequenceItemId;
    private BigDecimal continuationDelta;
    public BigDecimal getContinuationDelta() { return continuationDelta; }
    public void setContinuationDelta(BigDecimal value) { continuationDelta=value; }
    private boolean activityCompleted;
    public boolean isActivityCompleted() { return activityCompleted; }
    public void setActivityCompleted(boolean value) { activityCompleted=value; }
    public Long getSequenceItemId() { return sequenceItemId; }
    public void setSequenceItemId(Long value) { sequenceItemId=value; }
    private Long subjectId;
    private Long unitId;
    private LocalDate recordDate;
    private BigDecimal amount;
    private BigDecimal reviewAmount;
    public BigDecimal getReviewAmount() { return reviewAmount; }
    public void setReviewAmount(BigDecimal value) { reviewAmount = value; }
    private Integer durationMinutes;
    private String content;
    private String note;
    private String clientToken;
    private String submissionSignature;

    public String getSubmissionSignature() { return submissionSignature; }
    public void setSubmissionSignature(String signature) { this.submissionSignature = signature; }

    private Long version = 0L;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private LocalDateTime deletedAt;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getTaskId() {
        return taskId;
    }

    public void setTaskId(Long taskId) {
        this.taskId = taskId;
    }

    public Long getSubjectId() {
        return subjectId;
    }

    public void setSubjectId(Long subjectId) {
        this.subjectId = subjectId;
    }

    public Long getUnitId() {
        return unitId;
    }

    public void setUnitId(Long unitId) {
        this.unitId = unitId;
    }

    public LocalDate getRecordDate() {
        return recordDate;
    }

    public void setRecordDate(LocalDate recordDate) {
        this.recordDate = recordDate;
    }

    public BigDecimal getAmount() {
        return amount;
    }

    public void setAmount(BigDecimal amount) {
        this.amount = amount;
    }

    public Integer getDurationMinutes() {
        return durationMinutes;
    }

    public void setDurationMinutes(Integer durationMinutes) {
        this.durationMinutes = durationMinutes;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public String getClientToken() {
        return clientToken;
    }

    public void setClientToken(String clientToken) {
        this.clientToken = clientToken;
    }

    public Long getVersion() {
        return version;
    }

    public void setVersion(Long version) {
        this.version = version;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }

    public LocalDateTime getDeletedAt() {
        return deletedAt;
    }

    public void setDeletedAt(LocalDateTime deletedAt) {
        this.deletedAt = deletedAt;
    }
}
