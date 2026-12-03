package com.kaoyan.study.plan.service;

import com.kaoyan.study.common.TextDigest;
import com.kaoyan.study.common.exception.ConflictException;
import com.kaoyan.study.plan.dto.*;
import com.kaoyan.study.plan.mapper.WorkspaceMapper;
import com.kaoyan.study.review.service.ReviewQuestService;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;
import java.time.Instant;
import java.time.Clock;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/** One confirmed transaction: reassign existing identities, then append the new main plan. */
@Service
public class QuestImportService {
    public record Preview(String previewToken, Instant expiresAt, PlanImportPreview plan,
                          List<QuestMove> movedTasks, List<QuestMove> movedReviews) {}
    private record Pending(String documentHash, Preview preview) {}
    // One pending preview per account. A restart or a newer preview requires re-previewing.
    private final Map<String,Pending> pending=new ConcurrentHashMap<>();
    private final PlanImportService imports;
    private final WorkspaceMapper workspace;
    private final TaskQuestService tasks;
    private final ReviewQuestService reviews;
    private final Clock clock;
    @org.springframework.beans.factory.annotation.Autowired
    public QuestImportService(PlanImportService imports,WorkspaceMapper workspace,TaskQuestService tasks,ReviewQuestService reviews) {
        this(imports,workspace,tasks,reviews,Clock.systemUTC());
    }
    QuestImportService(PlanImportService imports,WorkspaceMapper workspace,TaskQuestService tasks,ReviewQuestService reviews,Clock clock) {
        this.imports=imports;this.workspace=workspace;this.tasks=tasks;this.reviews=reviews;
        this.clock=clock;
    }
    private String username() { return SecurityContextHolder.getContext().getAuthentication().getName(); }

    @Transactional(readOnly=true)
    public Preview preview(String document) {
        var plan=imports.preview(document);
        var result=new Preview(UUID.randomUUID().toString(),clock.instant().plusSeconds(1800),plan,tasks.mainTasks(),reviews.mainReviews());
        pending.put(username(),new Pending(TextDigest.sha256(document),result));
        return result;
    }

    @Transactional(isolation=Isolation.READ_COMMITTED)
    public PlanImportPreview confirm(PlanImportRequest request) {
        workspace.lock();
        var saved=pending.get(username());
        if (saved==null || !saved.preview().previewToken().equals(request.previewToken())
                || !saved.preview().expiresAt().isAfter(clock.instant())
                || !saved.documentHash().equals(TextDigest.sha256(request.document()))) throw stale();
        tasks.lock();
        reviews.lock();
        var preview=saved.preview();
        if (!preview.movedTasks().equals(tasks.mainTasks()) || !preview.movedReviews().equals(reviews.mainReviews())) throw stale();
        // Review overrides are saved first, so even reviews without a linked task move intact.
        reviews.moveToSide(preview.movedReviews());
        tasks.moveToSide(preview.movedTasks());
        var result=imports.importPlan(new PlanImportRequest(request.document(),preview.plan().previewToken()));
        tasks.assignMain(result.taskIds());
        return result.preview();
    }
    private ConflictException stale() { return new ConflictException("QUEST_PREVIEW_STALE","主支线或方案已变化、预览已过期，请重新预览后确认"); }
}
