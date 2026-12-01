package com.kaoyan.study.plan.service;

import com.kaoyan.study.plan.dto.QuestMove;
import com.kaoyan.study.plan.mapper.TaskQuestMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class TaskQuestService {
    private final TaskQuestMapper mapper;
    public TaskQuestService(TaskQuestMapper mapper) { this.mapper=mapper; }
    public List<QuestMove> mainTasks() { return mapper.mainTasks(); }
    public Map<Long,String> assignments() {
        return mapper.assignments().stream().collect(Collectors.toMap(TaskQuestMapper.Assignment::id,TaskQuestMapper.Assignment::quest));
    }
    @Transactional(propagation=Propagation.MANDATORY)
    public void lock() { mapper.lockTasks(); }
    @Transactional(propagation=Propagation.MANDATORY)
    public void moveToSide(List<QuestMove> tasks) { tasks.forEach(t -> mapper.assign(t.id(),"SIDE")); }
    @Transactional(propagation=Propagation.MANDATORY)
    public void assignMain(List<Long> ids) { ids.forEach(id -> mapper.assign(id,"MAIN")); }
}
