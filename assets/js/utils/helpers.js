/**
 * GreenLink 青链 - 工具函数
 */

import {
    PROJECT_STATUS_LABELS,
    PROJECT_VISIBILITY_LABELS,
    MEMBERSHIP_ROLE_LABELS,
    PROJECT_VISIBILITY,
    MEMBERSHIP_STATUS
} from '../config/constants.js';
import { getProjectMemberships } from '../data/api.js';

// ========================================
// 日期格式化
// ========================================

export function formatDateLabel(input) {
    if (!input) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
    if (/^\d{4}-\d{2}$/.test(input)) return input;
    if (/^\d{4}$/.test(input)) return input;
    try {
        const date = new Date(input);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch (err) {
        return input;
    }
}

// ========================================
// URL 解析
// ========================================

export function parseQueryParams() {
    const params = {};
    const queryString = window.location.search;
    if (!queryString) return params;
    const pairs = new URLSearchParams(queryString);
    pairs.forEach((value, key) => {
        params[key] = value;
    });
    return params;
}

// ========================================
// Avatar 生成
// ========================================

export function createAvatarFallback(name = '') {
    const initial = name.trim().charAt(0) || '?';
    return `
        <div class="avatar-fallback">
            <span>${initial}</span>
        </div>
    `;
}

// ========================================
// 剪贴板操作
// ========================================

export function copyToClipboard(text, toastMessage = '已复制到剪贴板') {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => {
            showToast(toastMessage);
        }).catch(() => {
            legacyCopy(text, toastMessage);
        });
    } else {
        legacyCopy(text, toastMessage);
    }
}

function legacyCopy(text, toastMessage) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
        document.execCommand('copy');
        showToast(toastMessage);
    } catch (err) {
        alert(`请手动复制: ${text}`);
    }
    document.body.removeChild(textarea);
}

// ========================================
// ID 生成
// ========================================

export function generateId(prefix) {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

// ========================================
// 标签生成
// ========================================

export function getStatusLabel(status) {
    return PROJECT_STATUS_LABELS[status] || PROJECT_STATUS_LABELS['ongoing'];
}

export function getVisibilityLabel(visibility) {
    return PROJECT_VISIBILITY_LABELS[visibility] || PROJECT_VISIBILITY_LABELS['public'];
}

export function getRoleLabel(role) {
    return MEMBERSHIP_ROLE_LABELS[role] || MEMBERSHIP_ROLE_LABELS['collaborator'];
}

export function createStatusBadge(status) {
    if (!status) return '';
    const label = getStatusLabel(status);
    return `<span class="status-badge status-${status}">${label}</span>`;
}

export function createVisibilityBadge(visibility) {
    if (!visibility) return '';
    const label = getVisibilityLabel(visibility);
    return `<span class="visibility-badge visibility-${visibility}">${label}</span>`;
}

export function createRoleBadge(role) {
    if (!role) return '';
    return `<span class="role-badge role-${role}">${getRoleLabel(role)}</span>`;
}

// ========================================
// 项目可见性判断
// ========================================

export function isProjectVisibleToUser(project, user, { includeCrossOrg = false } = {}) {
    if (!project) return false;
    if (project.visibility === PROJECT_VISIBILITY.PUBLIC || !project.visibility) return true;

    const memberships = getProjectMemberships(project.id, { includeInvited: true });
    const isMember = user ? memberships.some(item => item.memberId === user.id) : false;
    if (isMember || project.ownerId === user?.id) return true;

    if (!user) return false;

    if (project.visibility === PROJECT_VISIBILITY.PRIVATE) {
        return false;
    }

    if (project.visibility === 'campus') {
        if (includeCrossOrg) return true;
        if (!project.organization || !user.organization) return false;
        return project.organization === user.organization;
    }

    return false;
}

export function getVisibleProjectsForUser(projects, user, options = {}) {
    return projects.filter(project => isProjectVisibleToUser(project, user, options));
}

// ========================================
// Toast 提示
// ========================================

export function showToast(message) {
    let toast = document.getElementById('gl-toast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'gl-toast';
        toast.className = 'toast';
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 2000);
}
