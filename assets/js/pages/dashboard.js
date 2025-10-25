/**
 * GreenLink 青链 - Dashboard（我的项目）页面逻辑
 */

import {
    isLoggedIn,
    getCurrentUser,
    getAllProjects,
    getProjectById,
    updateProject,
    addProject,
    deleteProject,
    updateUser,
    syncMemberWithUser,
    getAllMembers,
    getMemberById,
    getProjectMemberships,
    upsertMembership,
    removeMembership
} from '../data/api.js';
import {
    PROJECT_STATUSES,
    PROJECT_VISIBILITY,
    MEMBERSHIP_ROLES,
    MEMBERSHIP_STATUS
} from '../config/constants.js';
import {
    showToast,
    formatDateLabel,
    generateId,
    createAvatarFallback
} from '../utils/helpers.js';

const DEFAULT_ORGANIZATION = '未填写组织';

export function initDashboardPage() {
    if (!isLoggedIn()) {
        showToast('请先登录再访问项目管理中心。');
        window.location.href = 'login.html';
        return;
    }

    const user = getCurrentUser();
    renderMyProjectsGrid(user);
    bindCreateProjectButton(user);
}

function renderMyProjectsGrid(user) {
    const grid = document.getElementById('my-projects-grid');
    if (!grid) return;

    const myProjects = getAllProjects().filter(project => project.ownerId === user.id);
    if (!myProjects.length) {
        grid.innerHTML = `
            <div class="empty-state">
                <p>你还没有创建任何项目</p>
                <p style="margin-top: 0.5rem;">点击下方按钮开始创建你的第一个项目吧！</p>
            </div>
        `;
        return;
    }

    grid.innerHTML = myProjects.map(project => {
        const teamSize = getProjectMemberships(project.id).filter(item => item.status !== MEMBERSHIP_STATUS.INVITED).length || 1;
        return `
            <article class="project-card" style="position: relative;">
                <button class="project-delete-btn" data-project-id="${project.id}" title="删除项目">
                    ×
                </button>
                <div class="project-card-cover" style="background:${project.cover};"></div>
                <div class="project-card-body">
                    <h3>${project.title}</h3>
                    <p class="project-summary">${project.summary}</p>
                    <div class="project-tags">
                        ${(project.tags || []).map(tag => `<span class="tag">${tag}</span>`).join('')}
                    </div>
                    <div class="project-meta">
                        <span>负责人：${user.name}</span>
                        <span>团队人数：${teamSize}</span>
                        <span>进度：${project.progress}%</span>
                    </div>
                    <div style="margin-top: 1rem;">
                        <label style="display: block; margin-bottom: 0.5rem; font-weight: 600; font-size: 0.9rem;">调整进度</label>
                        <input type="range" min="0" max="100" value="${project.progress}"
                               class="project-progress-slider" data-project-id="${project.id}"
                               style="width: 100%;">
                        <div class="progress-bar">
                            <div class="progress-fill" style="width:${project.progress}%"></div>
                        </div>
                    </div>
                    <div style="display: flex; gap: 0.8rem; margin-top: 1rem;">
                        <button class="btn-secondary" style="flex: 1;" data-edit-project="${project.id}">
                            ✏️ 编辑项目
                        </button>
                    </div>
                    <div style="display: flex; gap: 0.8rem; margin-top: 0.5rem;">
                        <button class="btn-secondary" style="flex: 1;" data-edit-timeline="${project.id}">
                            📅 时间线
                        </button>
                        <button class="btn-secondary" style="flex: 1;" data-manage-members="${project.id}">
                            👥 成员
                        </button>
                    </div>
                    <button class="btn btn-secondary" style="margin-top: 0.8rem; width: 100%;"
                            data-view-project="${project.id}">
                        查看详情
                    </button>
                </div>
            </article>
        `;
    }).join('');

    // 绑定进度条事件
    grid.querySelectorAll('.project-progress-slider').forEach(slider => {
        slider.addEventListener('input', (event) => {
            const target = event.target;
            const projectId = target.getAttribute('data-project-id');
            const value = Number(target.value);
            const card = target.closest('.project-card');
            const progressFill = card.querySelector('.progress-fill');
            const progressText = card.querySelector('.project-meta span:last-child');

            progressFill.style.width = `${value}%`;
            progressText.textContent = `进度：${value}%`;
        });

        slider.addEventListener('change', (event) => {
            const projectId = event.target.getAttribute('data-project-id');
            const value = Number(event.target.value);
            updateProject(projectId, {
                progress: Math.min(Math.max(value, 0), 100),
                updatedAt: new Date().toISOString().slice(0, 10)
            });
            showToast('项目进度已更新');
        });
    });

    // 删除项目
    grid.querySelectorAll('.project-delete-btn').forEach(btn => {
        btn.addEventListener('click', (event) => {
            event.stopPropagation();
            const projectId = btn.getAttribute('data-project-id');
            const project = getProjectById(projectId);
            if (!project) return;

            if (confirm(`确定要删除项目「${project.title}」吗？此操作不可恢复。`)) {
                handleProjectDeletion(projectId, user);
            }
        });
    });

    // 编辑项目基本信息
    grid.querySelectorAll('[data-edit-project]').forEach(btn => {
        btn.addEventListener('click', () => {
            const projectId = btn.getAttribute('data-edit-project');
            openProjectInfoEditModal(projectId, user);
        });
    });

    // 编辑时间线
    grid.querySelectorAll('[data-edit-timeline]').forEach(btn => {
        btn.addEventListener('click', () => {
            const projectId = btn.getAttribute('data-edit-timeline');
            openTimelineEditModal(projectId, user);
        });
    });

    // 管理成员
    grid.querySelectorAll('[data-manage-members]').forEach(btn => {
        btn.addEventListener('click', () => {
            const projectId = btn.getAttribute('data-manage-members');
            openMembersManageModal(projectId, user);
        });
    });

    // 查看详情
    grid.querySelectorAll('[data-view-project]').forEach(btn => {
        btn.addEventListener('click', () => {
            const projectId = btn.getAttribute('data-view-project');
            window.location.href = `project.html?id=${encodeURIComponent(projectId)}`;
        });
    });
}

function openProjectInfoEditModal(projectId, user) {
    const project = getProjectById(projectId);
    if (!project) return;

    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'project-info-edit-modal';

    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="this.closest('.modal').remove()">&times;</span>
            <div class="modal-header">
                <h3>编辑项目信息</h3>
            </div>
            <form id="modal-project-info-form" class="form-grid">
                <div class="form-group">
                    <label for="modal-project-title">
                        项目名称 <span class="field-required">*</span>
                    </label>
                    <input id="modal-project-title" name="title" type="text" value="${project.title || ''}" required>
                </div>
                <div class="form-group">
                    <label for="modal-project-summary">
                        项目摘要 <span class="field-required">*</span>
                        <span id="edit-summary-char-count" style="float: right; color: #999; font-size: 0.85rem;">${(project.summary || '').length}/50</span>
                    </label>
                    <textarea id="modal-project-summary" name="summary" placeholder="简短介绍项目亮点，将展示在项目卡片上" required minlength="50" style="min-height: 80px;">${project.summary || ''}</textarea>
                    <small class="field-hint">建议 50-100 字，帮助浏览者快速了解项目</small>
                </div>
                <div class="form-group">
                    <label for="modal-project-description">
                        项目详情 <span class="field-required">*</span>
                        <span id="edit-description-char-count" style="float: right; color: #999; font-size: 0.85rem;">${(project.description || '').length}/100</span>
                    </label>
                    <textarea id="modal-project-description" name="description" placeholder="详细阐述项目背景、目标、方案与预期成果" required minlength="100" style="min-height: 140px;">${project.description || ''}</textarea>
                    <small class="field-hint">建议 100 字以上，便于潜在协作者了解项目全貌</small>
                </div>
                <div class="form-group">
                    <label for="modal-project-category">
                        所属领域 <span class="field-required">*</span>
                    </label>
                    <input id="modal-project-category" name="category" type="text" value="${project.category || ''}" placeholder="例如：AI / 教育 / 环保 / VR" required>
                </div>
                <div class="form-group">
                    <label for="modal-project-tags">标签（用逗号分隔）</label>
                    <input id="modal-project-tags" name="tags" type="text" value="${(project.tags || []).join(', ')}" placeholder="例如：AI, 数据可视化, 校园">
                </div>
                <button class="btn" type="submit">保存更新</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    const summaryInput = modal.querySelector('#modal-project-summary');
    const descriptionInput = modal.querySelector('#modal-project-description');
    const summaryCount = modal.querySelector('#edit-summary-char-count');
    const descriptionCount = modal.querySelector('#edit-description-char-count');

    if (summaryInput && summaryCount) {
        summaryInput.addEventListener('input', () => {
            const length = summaryInput.value.length;
            summaryCount.textContent = `${length}/50`;
            summaryCount.style.color = length >= 50 ? '#10b981' : (length > 0 ? '#f59e0b' : '#999');
        }, { once: false });
    }

    if (descriptionInput && descriptionCount) {
        descriptionInput.addEventListener('input', () => {
            const length = descriptionInput.value.length;
            descriptionCount.textContent = `${length}/100`;
            descriptionCount.style.color = length >= 100 ? '#10b981' : (length > 0 ? '#f59e0b' : '#999');
        }, { once: false });
    }

    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.remove();
    });

    const form = modal.querySelector('#modal-project-info-form');
    form.addEventListener('submit', (event) => {
        event.preventDefault();

        const title = form.title.value.trim();
        const summary = form.summary.value.trim();
        const description = form.description.value.trim();
        const category = form.category.value.trim();
        const tagsInput = form.tags.value.trim();
        const tags = tagsInput ? tagsInput.split(',').map(tag => tag.trim()).filter(Boolean) : [category];

        if (!title || !summary || !description || !category) {
            showToast('请填写完整的项目信息');
            return;
        }

        if (summary.length < 50) {
            showToast('项目摘要至少需要 50 个字。');
            return;
        }

        if (description.length < 100) {
            showToast('项目详情至少需要 100 个字。');
            return;
        }

        updateProject(project.id, {
            title,
            summary,
            description,
            category,
            tags,
            updatedAt: new Date().toISOString().slice(0, 10)
        });

        showToast('项目信息已更新');
        modal.remove();
        renderMyProjectsGrid(user);
    }, { once: true });
}

function openTimelineEditModal(projectId, user) {
    let project = getProjectById(projectId);
    if (!project) return;

    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'timeline-edit-modal';

    const renderTimelineList = () => {
        const timeline = project.timeline || [];
        if (!timeline.length) {
            return '<p class="empty" style="padding: 2rem;">暂无时间线记录，点击下方按钮添加第一条。</p>';
        }
        return timeline.map((item, index) => `
            <div class="timeline-item" style="display: flex; justify-content: space-between; align-items: flex-start; gap: 1rem; padding: 1rem 1.2rem; border-radius: var(--radius-md); background: rgba(30, 144, 255, 0.08); margin-bottom: 0.8rem;">
                <div style="flex: 1;">
                    <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 0.4rem;">
                        <strong style="color: var(--color-primary);">${formatDateLabel(item.date)}</strong>
                        <span style="color: #666;">|</span>
                        <span style="color: var(--color-text);">${item.label}</span>
                    </div>
                </div>
                <button class="btn-link" data-timeline-remove="${index}" style="color: #ef4444; flex-shrink: 0;">移除</button>
            </div>
        `).join('');
    };

    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="this.closest('.modal').remove()">&times;</span>
            <div class="modal-header">
                <h3>编辑时间线 - ${project.title}</h3>
            </div>
            <div id="modal-timeline-list">
                ${renderTimelineList()}
            </div>
            <hr style="margin: 1.5rem 0; border: none; border-top: 1px solid #f0f0f0;">
            <h4 style="margin-bottom: 1rem;">添加新记录</h4>
            <form id="modal-timeline-form" class="form-grid">
                <div class="form-group">
                    <label for="modal-timeline-date">
                        日期 <span class="field-required">*</span>
                    </label>
                    <input id="modal-timeline-date" name="date" type="date" required>
                </div>
                <div class="form-group">
                    <label for="modal-timeline-label">
                        事件描述 <span class="field-required">*</span>
                        <span id="timeline-char-count" style="float: right; color: #999; font-size: 0.85rem;">0/30</span>
                    </label>
                    <input id="modal-timeline-label" name="label" type="text" placeholder="例如：项目立项 / 完成阶段评审..." maxlength="30" required>
                    <small class="field-hint">建议 20-30 个字，准确描述里程碑</small>
                </div>
                <button class="btn-secondary" type="submit">➕ 添加记录</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    const labelInput = modal.querySelector('#modal-timeline-label');
    const charCount = modal.querySelector('#timeline-char-count');
    labelInput?.addEventListener('input', () => {
        charCount.textContent = `${labelInput.value.length}/30`;
    });

    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.remove();
    });

    const timelineList = modal.querySelector('#modal-timeline-list');
    timelineList.addEventListener('click', (event) => {
        const removeBtn = event.target.closest('[data-timeline-remove]');
        if (!removeBtn) return;

        const index = Number(removeBtn.getAttribute('data-timeline-remove'));
        const currentTimeline = project.timeline || [];
        const updatedTimeline = currentTimeline.filter((_, idx) => idx !== index);
        updateProject(project.id, {
            timeline: updatedTimeline,
            updatedAt: new Date().toISOString().slice(0, 10)
        });
        project = getProjectById(project.id);
        timelineList.innerHTML = renderTimelineList();
        showToast('时间线记录已移除');
        renderMyProjectsGrid(user);
    });

    const form = modal.querySelector('#modal-timeline-form');
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const date = form.date.value;
        const label = form.label.value.trim();

        if (!date || !label) {
            showToast('请填写完整的时间线信息');
            return;
        }

        const nextTimeline = [...(project.timeline || []), {
            date,
            label
        }];
        updateProject(project.id, {
            timeline: nextTimeline,
            updatedAt: new Date().toISOString().slice(0, 10)
        });
        project = getProjectById(project.id);
        form.reset();
        timelineList.innerHTML = renderTimelineList();
        showToast('时间线记录已添加');
        renderMyProjectsGrid(user);
    });
}

function openMembersManageModal(projectId, user) {
    const memberships = () => getProjectMemberships(projectId).filter(item => item.status !== MEMBERSHIP_STATUS.INVITED);
    let project = getProjectById(projectId);
    if (!project) return;

    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'members-manage-modal';

    const renderMembersList = () => {
        const activeMemberships = memberships();
        if (!activeMemberships.length) {
            return '<p class="empty" style="padding: 2rem;">当前团队暂无成员。</p>';
        }
        return activeMemberships.map(item => {
            const member = getMemberById(item.memberId);
            if (!member) return '';
            const isOwner = item.memberId === project.ownerId;
            return `
                <div class="member-item" style="display: flex; align-items: center; gap: 1rem; padding: 1rem 1.2rem; border-radius: var(--radius-md); background: rgba(30, 144, 255, 0.08); margin-bottom: 0.8rem;">
                    ${member.avatar ? `<img src="${member.avatar}" alt="${member.name}" style="width: 48px; height: 48px; border-radius: 50%; object-fit: cover;">` : createAvatarFallback(member.name)}
                    <div style="flex: 1;">
                        <strong style="display: block;">${member.name}</strong>
                        <span style="color: #666; font-size: 0.9rem;">${member.field || '未填写方向'}</span>
                        <span style="color: var(--color-primary); font-size: 0.85rem; margin-left: 0.5rem;">${isOwner ? '（负责人）' : ''}</span>
                    </div>
                    ${!isOwner ? `<button class="btn-link" data-member-remove="${member.id}" style="color: #ef4444;">移除</button>` : ''}
                </div>
            `;
        }).join('');
    };

    const renderAvailableMembers = () => {
        const allMembers = getAllMembers();
        const currentIds = memberships().map(item => item.memberId);
        const available = allMembers.filter(member => !currentIds.includes(member.id));

        if (!available.length) {
            return '<option value="">暂无可添加的成员</option>';
        }

        return '<option value="">选择成员...</option>' + available.map(member =>
            `<option value="${member.id}">${member.name} - ${member.field || '未填写方向'}</option>`
        ).join('');
    };

    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="this.closest('.modal').remove()">&times;</span>
            <div class="modal-header">
                <h3>管理团队成员 - ${project.title}</h3>
            </div>
            <div id="modal-members-list">
                ${renderMembersList()}
            </div>
            <hr style="margin: 1.5rem 0; border: none; border-top: 1px solid #f0f0f0;">
            <h4 style="margin-bottom: 1rem;">添加新成员</h4>
            <form id="modal-member-add-form" class="form-grid">
                <div class="form-group">
                    <label for="modal-member-select">
                        选择成员 <span class="field-required">*</span>
                    </label>
                    <select id="modal-member-select" name="memberId" required>
                        ${renderAvailableMembers()}
                    </select>
                    <small class="field-hint">只能添加已注册的成员到账户团队。</small>
                </div>
                <button class="btn-secondary" type="submit">➕ 添加成员</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    modal.addEventListener('click', (event) => {
        if (event.target === modal) modal.remove();
    });

    const membersList = modal.querySelector('#modal-members-list');
    membersList.addEventListener('click', (event) => {
        const removeBtn = event.target.closest('[data-member-remove]');
        if (!removeBtn) return;
        const memberId = removeBtn.getAttribute('data-member-remove');
        if (memberId === project.ownerId) return;

        if (confirm('确定要将该成员移出项目吗？')) {
            removeMembership(project.id, memberId);
            project = getProjectById(project.id);
            membersList.innerHTML = renderMembersList();
            modal.querySelector('#modal-member-select').innerHTML = renderAvailableMembers();
            showToast('成员已移除');
            renderMyProjectsGrid(user);
        }
    });

    const form = modal.querySelector('#modal-member-add-form');
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const memberId = form.memberId.value.trim();
        if (!memberId) {
            showToast('请选择要添加的成员');
            return;
        }

        const member = getMemberById(memberId);
        if (!member) {
            showToast('成员不存在或尚未注册');
            return;
        }

        upsertMembership({
            id: `mship-${project.id}-${memberId}`,
            projectId: project.id,
            memberId,
            role: MEMBERSHIP_ROLES.COLLABORATOR,
            responsibility: '项目协作者',
            joinedAt: new Date().toISOString().slice(0, 10),
            status: MEMBERSHIP_STATUS.ACTIVE
        });
        project = getProjectById(project.id);
        form.reset();
        membersList.innerHTML = renderMembersList();
        modal.querySelector('#modal-member-select').innerHTML = renderAvailableMembers();
        showToast(`已添加 ${member.name} 到团队`);
        renderMyProjectsGrid(user);
    });
}

function handleProjectDeletion(projectId, user) {
    deleteProject(projectId);
    const nextProjects = (user.projects || []).filter(id => id !== projectId);
    const updatedUser = updateUser(user.id, { projects: nextProjects });
    Object.assign(user, updatedUser);
    syncMemberWithUser(updatedUser);
    renderMyProjectsGrid(user);
    showToast('项目已删除');
}

function bindCreateProjectButton(user) {
    const createBtn = document.getElementById('create-project-btn');
    const modal = document.getElementById('create-project-modal');
    const closeBtn = modal?.querySelector('[data-close]');
    const form = modal?.querySelector('#project-create-form');
    if (!createBtn || !modal || !form) return;

    const summaryInput = form.querySelector('#project-summary');
    const descriptionInput = form.querySelector('#project-description');
    const summaryCount = modal.querySelector('#summary-char-count');
    const descriptionCount = modal.querySelector('#description-char-count');

    if (summaryInput && summaryCount && !summaryInput.dataset.bound) {
        summaryInput.dataset.bound = 'true';
        summaryInput.addEventListener('input', () => {
            const length = summaryInput.value.length;
            summaryCount.textContent = `${length}/50`;
            summaryCount.style.color = length >= 50 ? '#10b981' : (length > 0 ? '#f59e0b' : '#999');
        });
    }

    if (descriptionInput && descriptionCount && !descriptionInput.dataset.bound) {
        descriptionInput.dataset.bound = 'true';
        descriptionInput.addEventListener('input', () => {
            const length = descriptionInput.value.length;
            descriptionCount.textContent = `${length}/100`;
            descriptionCount.style.color = length >= 100 ? '#10b981' : (length > 0 ? '#f59e0b' : '#999');
        });
    }

    const openModal = () => {
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    };

    const closeModal = () => {
        modal.classList.remove('show');
        document.body.style.overflow = 'auto';
        form.reset();
        if (summaryCount) {
            summaryCount.textContent = '0/50';
            summaryCount.style.color = '#999';
        }
        if (descriptionCount) {
            descriptionCount.textContent = '0/100';
            descriptionCount.style.color = '#999';
        }
    };

    createBtn.addEventListener('click', openModal);
    closeBtn?.addEventListener('click', closeModal);
    modal.addEventListener('click', (event) => {
        if (event.target === modal) closeModal();
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();

        const title = form.title.value.trim();
        const summary = form.summary.value.trim();
        const description = form.description.value.trim();
        const category = form.category.value.trim() || '其他';
        const tags = form.tags.value.split(',').map(tag => tag.trim()).filter(Boolean);
        const progress = Number(form.progress.value) || 0;

        if (!title || !summary || !description) {
            showToast('请填写完整的项目信息');
            return;
        }

        if (summary.length < 50) {
            showToast('项目摘要至少需要 50 个字。');
            return;
        }

        if (description.length < 100) {
            showToast('项目详情至少需要 100 个字。');
            return;
        }

        const projectId = generateId('proj');
        const newProject = {
            id: projectId,
            title,
            summary,
            description,
            category,
            tags: tags.length ? tags : [category],
            progress: Math.min(Math.max(progress, 0), 100),
            cover: 'linear-gradient(135deg, #1E90FF 0%, #00d4ff 100%)',
            ownerId: user.id,
            contact: user.email,
            members: [user.id],
            organization: user.organization || DEFAULT_ORGANIZATION,
            status: PROJECT_STATUSES.DRAFT,
            visibility: user.profileVisibility === PROJECT_VISIBILITY.PUBLIC ? PROJECT_VISIBILITY.PUBLIC : PROJECT_VISIBILITY.CAMPUS,
            timeline: [
                { date: new Date().toISOString().slice(0, 10), label: '项目创建成功' }
            ],
            updatedAt: new Date().toISOString().slice(0, 10)
        };

        addProject(newProject);
        const updatedUser = updateUser(user.id, {
            projects: [...new Set([...(user.projects || []), projectId])]
        });
        Object.assign(user, updatedUser);
        syncMemberWithUser(updatedUser);

        closeModal();
        showToast('新项目已创建');
        renderMyProjectsGrid(user);
    });
}
