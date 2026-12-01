package com.kaoyan.study.plan.mapper;

import com.kaoyan.study.plan.dto.QuestMove;
import org.apache.ibatis.annotations.*;
import java.util.List;

@Mapper
public interface TaskQuestMapper {
    @Select("""
        SELECT t.id, t.title, t.version FROM task t
        LEFT JOIN task_quest q ON q.task_id=t.id
        LEFT JOIN task_activity a ON a.task_id=t.id
        LEFT JOIN task_sequence s ON s.task_id=t.id
        LEFT JOIN task_continuation c ON c.task_id=t.id
        WHERE COALESCE(q.quest, CASE WHEN c.task_id IS NULL AND
            (s.task_id IS NOT NULL OR a.mode IN ('COUNT_STUDY','COUNT_REVIEW','CHECK_ONLY'))
            THEN 'DAILY' ELSE 'MAIN' END)='MAIN'
        ORDER BY t.id
        """)
    List<QuestMove> mainTasks();

    @Select("SELECT id FROM task ORDER BY id FOR UPDATE")
    List<Long> lockTasks();

    @Insert("INSERT INTO task_quest(task_id,quest) VALUES(#{id},#{quest}) ON DUPLICATE KEY UPDATE quest=#{quest}")
    int assign(@Param("id") Long id, @Param("quest") String quest);

    @Select("SELECT task_id AS id, quest FROM task_quest ORDER BY task_id")
    List<Assignment> assignments();

    record Assignment(Long id, String quest) {}
}
