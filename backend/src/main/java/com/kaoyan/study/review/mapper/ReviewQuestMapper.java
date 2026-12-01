package com.kaoyan.study.review.mapper;

import com.kaoyan.study.plan.dto.QuestMove;
import org.apache.ibatis.annotations.*;
import java.util.List;

@Mapper
public interface ReviewQuestMapper {
    // New reviews inherit their actual source task's assignment, never their title/subject.
    String SOURCES="""
        FROM review_item r
        LEFT JOIN study_record sr ON sr.id=r.source_record_id
        LEFT JOIN task_quest tq ON tq.task_id=COALESCE(r.task_id,sr.task_id)
        LEFT JOIN review_quest rq ON rq.review_item_id=r.id
        """;
    String QUEST="COALESCE(rq.quest, CASE WHEN tq.quest='SIDE' THEN 'SIDE' ELSE 'MAIN' END)";
    @Select("SELECT r.id,r.title,r.version " + SOURCES + " WHERE " + QUEST + "='MAIN' ORDER BY r.id")
    List<QuestMove> mainReviews();
    @Select("SELECT r.id," + QUEST + " AS quest " + SOURCES + " ORDER BY r.id")
    List<Assignment> assignments();
    @Select("SELECT id FROM review_item ORDER BY id FOR UPDATE")
    List<Long> lockReviews();
    @Insert("INSERT INTO review_quest(review_item_id,quest) VALUES(#{id},'SIDE') ON DUPLICATE KEY UPDATE quest='SIDE'")
    int moveToSide(Long id);
    record Assignment(Long id, String quest) {}
}
