package com.kaoyan.study.learning.mapper;

import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.time.LocalDate;
import java.util.List;

/** Read-only projection over the original academic plans and learning records. */
@Mapper
public interface AcademicCarryMapper {
    record Segment(Long taskId, Long subjectId, String title, String unitName, String mode,
                   String description, Integer flexibleMinutes, LocalDate referenceDate,
                   Long planItemId, Long planVersion, Long taskVersion, Integer estimatedMinutes,
                   LocalDate completedOn, boolean recordedToday, long minutes, String lastNote, String history) {}

    List<Segment> segments(@Param("date") LocalDate date, @Param("taskId") Long taskId);

    @Select("""
            SELECT EXISTS (SELECT 1 FROM study_record WHERE task_id=#{taskId}
              AND record_date > #{date} AND deleted_at IS NULL AND activity_completed=TRUE)
            """)
    boolean hasLaterCompletion(@Param("taskId") Long taskId, @Param("date") LocalDate date);
}
