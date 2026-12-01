package com.kaoyan.study.plan.service;

import com.kaoyan.study.common.exception.ConflictException;
import com.kaoyan.study.plan.dto.*;
import com.kaoyan.study.plan.mapper.WorkspaceMapper;
import com.kaoyan.study.review.service.ReviewQuestService;
import org.junit.jupiter.api.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import java.time.*;
import java.util.List;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class QuestImportServiceTest {
    @AfterEach void clear() { SecurityContextHolder.clearContext(); }
    @Test void expiredAndOtherAccountPreviewsCannotMoveAnyData() {
        var imports=mock(PlanImportService.class);var workspace=mock(WorkspaceMapper.class);
        var tasks=mock(TaskQuestService.class);var reviews=mock(ReviewQuestService.class);var clock=mock(Clock.class);
        var time=Instant.parse("2026-12-01T00:00:00Z");when(clock.instant()).thenReturn(time);
        when(imports.preview("document")).thenReturn(new PlanImportPreview("import-token",1,null,1,1,1,List.of()));
        when(tasks.mainTasks()).thenReturn(List.of(new QuestMove(1L,"教材",0L)));
        when(reviews.mainReviews()).thenReturn(List.of());
        var service=new QuestImportService(imports,workspace,tasks,reviews,clock);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("first",""));
        var p=service.preview("document");
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("second",""));
        assertThatThrownBy(()->service.confirm(new PlanImportRequest("document",p.previewToken()))).isInstanceOf(ConflictException.class);
        SecurityContextHolder.getContext().setAuthentication(new UsernamePasswordAuthenticationToken("first",""));
        when(clock.instant()).thenReturn(time.plusSeconds(1800));
        assertThatThrownBy(()->service.confirm(new PlanImportRequest("document",p.previewToken()))).isInstanceOf(ConflictException.class);
        verify(tasks,never()).moveToSide(any());verify(reviews,never()).moveToSide(any());verify(imports,never()).importPlan(any());
    }
}
