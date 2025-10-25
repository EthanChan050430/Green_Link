/**
 * GreenLink 青链 - 管理员控制台逻辑
 */

import {
    getCurrentUser,
    isLoggedIn,
    getAllUsers,
    setAllUsers,
    getAllMembers,
    setAllMembers,
    getAllProjects,
    setAllProjects,
    deleteUser,
    deleteProject,
    syncMemberWithUser,
    ingestServerUser,
    updateProject
} from '../data/api.js';
import { showToast, formatDateLabel } from '../utils/helpers.js';

let userSearchTerm = '';
let userOnlyAdmin = false;
let projectSearchTerm = '';
let isSyncing = false;
let editingUserId = null;
let editingProjectId = null;

function escapeHtml(input) {
    if (input === null || input === undefined) return '';
    return String(input)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function updateLastRefresh(timestamp = new Date()) {
    const el = document.getElementById('admin-last-refresh');
    if (!el) return;
    try {
        const formatted = new Intl.DateTimeFormat('zh-CN', {
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
        }).format(timestamp);
        el.textContent = formatted;
    } catch (err) {
        el.textContent = timestamp.toISOString();
    }
}

function openModal(element) {
    if (!element) return;
    element.classList.add('show');
    document.body.style.overflow = 'hidden';
}

function closeModal(element) {
    if (!element) return;
    element.classList.remove('show');
    document.body.style.overflow = 'auto';
}

function parseHonorsInput(value = '') {
    if (!value) return [];
    return value
        .split(/\r?\n|,|，|;|；/)
        .map(item => item.trim())
        .filter(Boolean);
}

function honorsToText(honors) {
    return Array.isArray(honors) && honors.length ? honors.join('\n') : '';
}

function parseTagsInput(value = '') {
    if (!value) return [];
    const tokens = value
        .split(/,|，|;|；|\n/)
        .map(item => item.trim())
        .filter(Boolean);
    return Array.from(new Set(tokens));
}

function computeProjectParticipation() {
    const projects = getAllProjects();
    const projectMap = new Map();
    projects.forEach(project => {
        const ownerIds = Array.isArray(project.ownerIds) ? project.ownerIds : [];
        const members = Array.isArray(project.members) ? project.members : [];
        const primaryOwner = project.ownerId ? [project.ownerId] : [];
        const uniqueParticipants = new Set([...ownerIds, ...members, ...primaryOwner].filter(Boolean));
        uniqueParticipants.forEach(memberId => {
            if (!projectMap.has(memberId)) {
                projectMap.set(memberId, new Set());
            }
            projectMap.get(memberId).add(project.id);
        });
    });
    return projectMap;
}

function renderStats() {
    const totalUsersEl = document.getElementById('admin-total-users');
    const totalAdminsEl = document.getElementById('admin-total-admins');
    const totalProjectsEl = document.getElementById('admin-total-projects');
    const averageTeamSizeEl = document.getElementById('admin-average-team-size');

    const users = getAllUsers();
    const projects = getAllProjects();
    const projectMap = computeProjectParticipation();

    const adminCount = users.filter(user => Number(user.isAdmin) === 1).length;
    const totalTeamMembers = projects.reduce((acc, project) => {
        const participants = new Set([
            ...(Array.isArray(project.members) ? project.members : []),
            ...(Array.isArray(project.ownerIds) ? project.ownerIds : []),
            project.ownerId
        ].filter(Boolean));
        return acc + participants.size;
    }, 0);
    const avgTeamSize = projects.length ? (totalTeamMembers / projects.length) : 0;

    if (totalUsersEl) totalUsersEl.textContent = users.length.toString();
    if (totalAdminsEl) totalAdminsEl.textContent = adminCount.toString();
    if (totalProjectsEl) totalProjectsEl.textContent = projects.length.toString();
    if (averageTeamSizeEl) averageTeamSizeEl.textContent = avgTeamSize ? avgTeamSize.toFixed(1) : '0';

    return projectMap;
}

function renderUsers(projectMap) {
    const tableBody = document.querySelector('#admin-user-table tbody');
    if (!tableBody) return;

    const users = getAllUsers();
    const filtered = users
        .filter(user => {
            if (userOnlyAdmin && Number(user.isAdmin) !== 1) return false;
            if (!userSearchTerm) return true;
            const keyword = userSearchTerm.toLowerCase();
            const targets = [user.name, user.email, user.organization, user.field]
                .map(value => (value || '').toString().toLowerCase());
            return targets.some(text => text.includes(keyword));
        })
        .sort((a, b) => {
            const adminDelta = Number(b.isAdmin) - Number(a.isAdmin);
            if (adminDelta !== 0) return adminDelta;
            return (a.name || '').localeCompare(b.name || '');
        });

    if (!filtered.length) {
        tableBody.innerHTML = '<tr><td colspan="7" class="admin-table-empty">暂无符合条件的用户。</td></tr>';
        return;
    }

    const activeAdmin = getCurrentUser();

    tableBody.innerHTML = filtered.map(user => {
        const isAdmin = Number(user.isAdmin) === 1;
        const projectCount = projectMap.get(user.id)?.size || (Array.isArray(user.projects) ? user.projects.length : 0);
        const organization = user.organization || user.school || '未填写组织';
        const field = user.field || '未填写领域';
        const canToggle = activeAdmin && activeAdmin.id !== user.id;
        const toggleLabel = isAdmin ? '取消管理员' : '设为管理员';
        const toggleNext = isAdmin ? '0' : '1';
        const toggleDisabledAttr = canToggle ? '' : ' disabled';
        const deleteDisabledAttr = canToggle ? '' : ' disabled';
        const rowClass = isAdmin ? ' class="admin-user-row admin-user-row-admin"' : ' class="admin-user-row"';
        return `
            <tr${rowClass}>
                <td>
                    <div class="admin-user-cell">
                        <strong>${escapeHtml(user.name || '未填写姓名')}</strong>
                        ${user.grade ? `<span class="admin-user-meta">${escapeHtml(user.grade)}</span>` : ''}
                    </div>
                </td>
                <td>${escapeHtml(user.email || '未填写')}</td>
                <td>${escapeHtml(organization)}</td>
                <td>${escapeHtml(field)}</td>
                <td>${projectCount}</td>
                <td>
                    <span class="admin-status-badge ${isAdmin ? 'is-admin' : 'is-regular'}">
                        ${isAdmin ? '管理员' : '成员'}
                    </span>
                </td>
                <td class="admin-table-actions">
                    <a href="member.html?id=${encodeURIComponent(user.id)}" target="_blank" rel="noopener" class="admin-action-link">查看</a>
                    <button type="button" class="admin-action-button" data-action="edit-user" data-user-id="${escapeHtml(user.id)}">编辑</button>
                    <button type="button" class="admin-action-button" data-action="toggle-admin" data-user-id="${escapeHtml(user.id)}" data-next="${toggleNext}"${toggleDisabledAttr}>${toggleLabel}</button>
                    <button type="button" class="admin-action-button danger" data-action="delete-user" data-user-id="${escapeHtml(user.id)}"${deleteDisabledAttr}>删除</button>
                </td>
            </tr>
        `;
    }).join('');
}

function renderProjects() {
    const tableBody = document.querySelector('#admin-project-table tbody');
    if (!tableBody) return;

    const projects = getAllProjects();
    const members = getAllMembers();
    const memberMap = new Map(members.map(member => [member.id, member.name || member.email || member.id]));

    const filtered = projects
        .filter(project => {
            if (!projectSearchTerm) return true;
            const keyword = projectSearchTerm.toLowerCase();
            const targets = [project.title, project.organization]
                .map(value => (value || '').toString().toLowerCase());
            return targets.some(text => text.includes(keyword));
        })
        .sort((a, b) => {
            const dateA = a.updatedAt || '';
            const dateB = b.updatedAt || '';
            return dateB.localeCompare(dateA);
        });

    if (!filtered.length) {
        tableBody.innerHTML = '<tr><td colspan="7" class="admin-table-empty">暂无符合条件的项目。</td></tr>';
        return;
    }

    tableBody.innerHTML = filtered.map(project => {
        const ownerIds = Array.isArray(project.ownerIds) && project.ownerIds.length ? project.ownerIds : (project.ownerId ? [project.ownerId] : []);
        const ownerNames = ownerIds
            .map(id => escapeHtml(memberMap.get(id) || id))
            .join('、') || '未指定';
        const membersSet = new Set([
            ...(Array.isArray(project.members) ? project.members : []),
            ...ownerIds
        ].filter(Boolean));
        const progress = Number(project.progress);
        const progressLabel = Number.isFinite(progress) ? `${Math.round(progress)}%` : '-';
        const updated = project.updatedAt ? escapeHtml(formatDateLabel(project.updatedAt)) : '-';
        const organization = project.organization || '未填写组织';
        return `
            <tr class="admin-project-row">
                <td>${escapeHtml(project.title || '未命名项目')}</td>
                <td>${escapeHtml(organization)}</td>
                <td>${ownerNames}</td>
                <td>${membersSet.size}</td>
                <td>${progressLabel}</td>
                <td>${updated}</td>
                <td class="admin-table-actions">
                    <a href="project.html?id=${encodeURIComponent(project.id)}" target="_blank" rel="noopener" class="admin-action-link">查看</a>
                    <button type="button" class="admin-action-button" data-action="edit-project" data-project-id="${escapeHtml(project.id)}">编辑</button>
                    <button type="button" class="admin-action-button danger" data-action="delete-project" data-project-id="${escapeHtml(project.id)}">删除</button>
                </td>
            </tr>
        `;
    }).join('');
}

function renderAll() {
    const projectMap = renderStats();
    renderUsers(projectMap);
    renderProjects();
}

async function refreshUsersFromServer() {
    const response = await fetch('/api/users');
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) {
        const message = payload.error || '无法同步用户数据';
        throw new Error(message);
    }
    const normalized = setAllUsers(payload.users || []);
    const validIds = new Set(normalized.map(user => user.id));
    const filteredMembers = getAllMembers().filter(member => validIds.has(member.id));
    setAllMembers(filteredMembers);
    normalized.forEach(user => {
        try {
            syncMemberWithUser(user);
        } catch (err) {
            console.warn('syncMemberWithUser failed:', user.id, err);
        }
    });
    return normalized;
}

function mapProjectRecord(project = {}) {
    return {
        id: project.id,
        title: String(project.title || ''),
        summary: String(project.summary || ''),
        description: String(project.description || ''),
        category: String(project.category || ''),
        tags: Array.isArray(project.tags) ? project.tags : [],
        progress: Number(project.progress) || 0,
        cover: String(project.cover || ''),
        status: String(project.status || ''),
        visibility: String(project.visibility || ''),
        organization: String(project.organization || ''),
        ownerId: project.ownerIds && project.ownerIds.length ? project.ownerIds[0] : (project.ownerId || null),
        ownerIds: Array.isArray(project.ownerIds) ? project.ownerIds : (project.ownerId ? [project.ownerId] : []),
        members: Array.isArray(project.members) ? project.members : [],
        contact: String(project.contact || ''),
        timeline: Array.isArray(project.timeline) ? project.timeline : [],
        updatedAt: String(project.updatedAt || '')
    };
}

async function refreshProjectsFromServer() {
    const response = await fetch('/api/projects');
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) {
        const message = payload.error || '无法同步项目数据';
        throw new Error(message);
    }
    const mapped = Array.isArray(payload.projects) ? payload.projects.map(mapProjectRecord) : [];
    setAllProjects(mapped);
    return mapped;
}

async function runWithButtonState(button, task) {
    if (!button) {
        return task();
    }
    if (button.dataset.loading === 'true') return;
    button.dataset.loading = 'true';
    const originalText = button.textContent;
    button.textContent = '处理中...';
    button.disabled = true;
    try {
        return await task();
    } finally {
        button.disabled = false;
        button.textContent = originalText;
        button.dataset.loading = 'false';
    }
}

async function handleToggleAdmin(userId, nextFlag) {
    const activeAdmin = getCurrentUser();
    if (activeAdmin && activeAdmin.id === userId) {
        showToast('无法修改自己的管理员权限');
        return;
    }
    const response = await fetch(`/api/user/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ if_admin: nextFlag ? 1 : 0 })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.ok) {
        const message = payload.error || '操作失败，请稍后重试';
        throw new Error(message);
    }
    if (payload.user) {
        ingestServerUser(payload.user);
    }
    renderAll();
    showToast(nextFlag ? '已授予管理员权限' : '已取消管理员权限');

    try {
        await refreshUsersFromServer();
        updateLastRefresh();
        renderAll();
    } catch (err) {
        console.warn('Failed to refresh users after toggling admin:', err);
    }
}

async function handleDeleteUser(userId) {
    const activeAdmin = getCurrentUser();
    if (activeAdmin && activeAdmin.id === userId) {
        showToast('不能删除当前登录的管理员');
        return;
    }
    await deleteUser(userId);
    renderAll();
    showToast('用户已删除');
}

async function handleDeleteProject(projectId) {
    await deleteProject(projectId);
    renderAll();
    showToast('项目已删除');
}

function openUserModal(userId) {
    const modal = document.getElementById('admin-user-modal');
    const form = document.getElementById('admin-user-form');
    if (!modal || !form) return;
    const users = getAllUsers();
    const user = users.find(item => item.id === userId);
    if (!user) {
        showToast('未找到该用户');
        return;
    }
    editingUserId = userId;
    form.reset();
    form.elements['name'].value = user.name || '';
    form.elements['field'].value = user.field || '';
    form.elements['organization'].value = user.organization || '';
    form.elements['school'].value = user.school || '';
    form.elements['grade'].value = user.grade || '';
    form.elements['bio'].value = user.bio || '';
    form.elements['honors'].value = honorsToText(user.honors);
    openModal(modal);
}

function closeUserModal() {
    const modal = document.getElementById('admin-user-modal');
    const form = document.getElementById('admin-user-form');
    if (form) form.reset();
    editingUserId = null;
    closeModal(modal);
}

async function handleUserFormSubmit(form) {
    if (!editingUserId) {
        showToast('请选择要编辑的用户');
        return;
    }
    const submitBtn = form.querySelector('button[type="submit"]');
    const task = async () => {
        const formData = new FormData(form);
        const name = (formData.get('name') || '').toString().trim();
        const field = (formData.get('field') || '').toString().trim();
        const organization = (formData.get('organization') || '').toString().trim();
        const school = (formData.get('school') || '').toString().trim();
        const grade = (formData.get('grade') || '').toString().trim();
        const bio = (formData.get('bio') || '').toString().trim();
        const honors = parseHonorsInput((formData.get('honors') || '').toString());

        const payload = {
            name,
            field,
            organization: organization || school,
            school,
            grade,
            bio,
            honors
        };

        const response = await fetch(`/api/user/${encodeURIComponent(editingUserId)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.ok) {
            const message = result.error || '保存失败，请稍后重试';
            throw new Error(message);
        }

        if (result.user) {
            ingestServerUser(result.user);
        }

        renderAll();
        closeUserModal();
        showToast('成员信息已更新');

        try {
            await refreshUsersFromServer();
            updateLastRefresh();
            renderAll();
        } catch (err) {
            console.warn('Failed to refresh users after update:', err);
        }
    };

    try {
        await runWithButtonState(submitBtn, task);
    } catch (err) {
        console.error(err);
        showToast(err.message || '保存失败');
    }
}

function bindUserModal() {
    const modal = document.getElementById('admin-user-modal');
    const form = document.getElementById('admin-user-form');
    if (!modal || !form || modal.dataset.bound === 'true') return;
    modal.dataset.bound = 'true';

    const closeBtn = modal.querySelector('[data-close]');
    const cancelBtn = modal.querySelector('[data-cancel]');
    closeBtn?.addEventListener('click', closeUserModal);
    cancelBtn?.addEventListener('click', closeUserModal);
    modal.addEventListener('click', (event) => {
        if (event.target === modal) {
            closeUserModal();
        }
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        handleUserFormSubmit(form);
    });
}

function openProjectModal(projectId) {
    const modal = document.getElementById('admin-project-modal');
    const form = document.getElementById('admin-project-form');
    if (!modal || !form) return;
    const projects = getAllProjects();
    const project = projects.find(item => item.id === projectId);
    if (!project) {
        showToast('未找到该项目');
        return;
    }
    editingProjectId = projectId;
    form.reset();
    form.elements['title'].value = project.title || '';
    form.elements['summary'].value = project.summary || '';
    form.elements['description'].value = project.description || '';
    form.elements['organization'].value = project.organization || '';
    form.elements['progress'].value = Number.isFinite(Number(project.progress)) ? Number(project.progress) : '';
    form.elements['tags'].value = Array.isArray(project.tags) && project.tags.length ? project.tags.join(', ') : '';
    openModal(modal);
}

function closeProjectModal() {
    const modal = document.getElementById('admin-project-modal');
    const form = document.getElementById('admin-project-form');
    if (form) form.reset();
    editingProjectId = null;
    closeModal(modal);
}

async function handleProjectFormSubmit(form) {
    if (!editingProjectId) {
        showToast('请选择要编辑的项目');
        return;
    }
    const submitBtn = form.querySelector('button[type="submit"]');
    const task = async () => {
        const formData = new FormData(form);
        const title = (formData.get('title') || '').toString().trim();
        if (!title) {
            throw new Error('项目名称不能为空');
        }
        const summary = (formData.get('summary') || '').toString().trim();
        const description = (formData.get('description') || '').toString().trim();
        const organization = (formData.get('organization') || '').toString().trim();
        const progressRaw = Number((formData.get('progress') || '').toString());
        const progress = Number.isFinite(progressRaw) ? Math.min(100, Math.max(0, progressRaw)) : 0;
        const tags = parseTagsInput((formData.get('tags') || '').toString());

        const updates = {
            title,
            summary,
            description,
            organization,
            progress,
            tags
        };

        const updated = await updateProject(editingProjectId, updates);
        if (!updated) {
            throw new Error('项目更新失败');
        }

        renderAll();
        closeProjectModal();
        showToast('项目已更新');

        try {
            await refreshProjectsFromServer();
            updateLastRefresh();
            renderAll();
        } catch (err) {
            console.warn('Failed to refresh projects after update:', err);
        }
    };

    try {
        await runWithButtonState(submitBtn, task);
    } catch (err) {
        console.error(err);
        showToast(err.message || '保存失败');
    }
}

function bindProjectModal() {
    const modal = document.getElementById('admin-project-modal');
    const form = document.getElementById('admin-project-form');
    if (!modal || !form || modal.dataset.bound === 'true') return;
    modal.dataset.bound = 'true';

    const closeBtn = modal.querySelector('[data-close]');
    const cancelBtn = modal.querySelector('[data-cancel]');
    closeBtn?.addEventListener('click', closeProjectModal);
    cancelBtn?.addEventListener('click', closeProjectModal);
    modal.addEventListener('click', (event) => {
        if (event.target === modal) {
            closeProjectModal();
        }
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        handleProjectFormSubmit(form);
    });
}

function bindUserTableActions() {
    const table = document.getElementById('admin-user-table');
    if (!table) return;
    table.addEventListener('click', async (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const action = button.dataset.action;
        const userId = button.dataset.userId;
        if (!userId) return;
        try {
            if (action === 'edit-user') {
                openUserModal(userId);
            } else if (action === 'toggle-admin') {
                const next = button.dataset.next === '1';
                await handleToggleAdmin(userId, next);
            } else if (action === 'delete-user') {
                if (!confirm('确定要删除该用户吗？此操作不可撤销。')) return;
                await handleDeleteUser(userId);
            }
        } catch (err) {
            console.error(err);
            showToast(err.message || '操作失败');
        }
    });
}

function bindProjectTableActions() {
    const table = document.getElementById('admin-project-table');
    if (!table) return;
    table.addEventListener('click', async (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const action = button.dataset.action;
        const projectId = button.dataset.projectId;
        if (!projectId) return;
        try {
            if (action === 'edit-project') {
                openProjectModal(projectId);
            } else if (action === 'delete-project') {
                if (!confirm('确定要删除该项目吗？此操作不可撤销。')) return;
                await handleDeleteProject(projectId);
            }
        } catch (err) {
            console.error(err);
            showToast(err.message || '操作失败');
        }
    });
}

function bindFilters() {
    const userSearchInput = document.getElementById('admin-user-search');
    const userOnlyAdminCheckbox = document.getElementById('admin-user-only-admin');
    const projectSearchInput = document.getElementById('admin-project-search');

    userSearchInput?.addEventListener('input', (event) => {
        userSearchTerm = event.target.value.trim().toLowerCase();
        renderAll();
    });

    userOnlyAdminCheckbox?.addEventListener('change', (event) => {
        userOnlyAdmin = event.target.checked;
        renderAll();
    });

    projectSearchInput?.addEventListener('input', (event) => {
        projectSearchTerm = event.target.value.trim().toLowerCase();
        renderProjects();
    });
}

function bindSyncButtons() {
    const refreshUsersBtn = document.getElementById('admin-refresh-users');
    const refreshProjectsBtn = document.getElementById('admin-refresh-projects');
    const refreshAllBtn = document.getElementById('admin-refresh-all');

    refreshUsersBtn?.addEventListener('click', () => runWithButtonState(refreshUsersBtn, async () => {
        await refreshUsersFromServer();
        updateLastRefresh();
        renderAll();
        showToast('用户数据已同步');
    }).catch(err => {
        console.error(err);
        showToast(err.message || '同步失败');
    }));

    refreshProjectsBtn?.addEventListener('click', () => runWithButtonState(refreshProjectsBtn, async () => {
        await refreshProjectsFromServer();
        updateLastRefresh();
        renderAll();
        showToast('项目数据已同步');
    }).catch(err => {
        console.error(err);
        showToast(err.message || '同步失败');
    }));

    refreshAllBtn?.addEventListener('click', () => runWithButtonState(refreshAllBtn, async () => {
        if (isSyncing) return;
        isSyncing = true;
        try {
            await Promise.all([refreshUsersFromServer(), refreshProjectsFromServer()]);
            updateLastRefresh();
            renderAll();
            showToast('已刷新全部数据');
        } finally {
            isSyncing = false;
        }
    }).catch(err => {
        console.error(err);
        showToast(err.message || '同步失败');
        isSyncing = false;
    }));
}

export async function initAdminPage() {
    const currentUser = getCurrentUser();
    if (!isLoggedIn() || Number(currentUser?.isAdmin) !== 1) {
        showToast('需要管理员权限才能访问控制台');
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 800);
        return;
    }

    const operatorEl = document.getElementById('admin-operator-name');
    if (operatorEl) {
        operatorEl.textContent = currentUser.name || currentUser.email || currentUser.id;
    }

    bindFilters();
    bindUserTableActions();
    bindProjectTableActions();
    bindSyncButtons();
    bindUserModal();
    bindProjectModal();

    updateLastRefresh();
    renderAll();

    // 首次进入页面时主动同步一遍后端数据
    try {
        await Promise.all([refreshUsersFromServer(), refreshProjectsFromServer()]);
        updateLastRefresh();
        renderAll();
    } catch (err) {
        console.warn('Initial admin data sync failed:', err);
    }
}
