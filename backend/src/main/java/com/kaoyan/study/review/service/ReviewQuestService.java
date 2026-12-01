package com.kaoyan.study.review.service;

import com.kaoyan.study.plan.dto.QuestMove;
import com.kaoyan.study.review.mapper.ReviewQuestMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class ReviewQuestService {
    private final ReviewQuestMapper mapper;
    public ReviewQuestService(ReviewQuestMapper mapper) { this.mapper=mapper; }
    public List<QuestMove> mainReviews() { return mapper.mainReviews(); }
    public Map<Long,String> assignments() {
        return mapper.assignments().stream().collect(Collectors.toMap(ReviewQuestMapper.Assignment::id,ReviewQuestMapper.Assignment::quest));
    }
    @Transactional(propagation=Propagation.MANDATORY)
    public void lock() { mapper.lockReviews(); }
    @Transactional(propagation=Propagation.MANDATORY)
    public void moveToSide(List<QuestMove> items) { items.forEach(i -> mapper.moveToSide(i.id())); }
}
