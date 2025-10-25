/**
 * GreenLink 青链 - 本地存储管理
 */

import { STORAGE_KEYS, DEFAULT_PROJECTS, DEFAULT_MEMBERS, DEFAULT_USERS } from '../config/constants.js';

// ========================================
// 基础 localStorage 操作
// ========================================

export function readStorage(key, fallback = null) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
        console.warn('读取本地存储失败:', key, err);
        return fallback;
    }
}

export function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
        console.warn('写入本地存储失败:', key, err);
    }
}

export function removeStorage(key) {
    try {
        localStorage.removeItem(key);
    } catch (err) {
        console.warn('删除本地存储失败:', key, err);
    }
}

// ========================================
// 数据初始化
// ========================================

export function bootstrapStorage() {
    // 初始化项目数据
    if (!readStorage(STORAGE_KEYS.PROJECTS)) {
        writeStorage(STORAGE_KEYS.PROJECTS, DEFAULT_PROJECTS);
    }

    // 初始化成员数据（不写入前端内置默认用户，避免显示假账号）
    if (!readStorage(STORAGE_KEYS.MEMBERS)) {
        writeStorage(STORAGE_KEYS.MEMBERS, []);
    }

    // 初始化用户数据（保持空数组，前端应依赖后端 /api/users 进行填充）
    if (!readStorage(STORAGE_KEYS.USERS)) {
        writeStorage(STORAGE_KEYS.USERS, []);
    }

    // 初始化成员关系数据
    if (!readStorage(STORAGE_KEYS.PROJECT_MEMBERSHIPS)) {
        const defaultMemberships = buildDefaultMemberships(DEFAULT_PROJECTS);
        writeStorage(STORAGE_KEYS.PROJECT_MEMBERSHIPS, defaultMemberships);
    }
}

// ========================================
// 构建默认成员关系
// ========================================

function buildDefaultMemberships(projects = []) {
    const today = new Date().toISOString().slice(0, 10);
    return projects.flatMap(project => {
        const uniqueMembers = Array.from(new Set([project.ownerId, ...(project.members || [])]));
        return uniqueMembers.map(memberId => {
            const role = memberId === project.ownerId ? 'owner' : 'collaborator';
            return {
                id: `mship-${project.id}-${memberId}`,
                projectId: project.id,
                memberId,
                role,
                responsibility: role === 'owner' ? '项目负责人' : '项目协作者',
                joinedAt: project.timeline?.[0]?.date || project.updatedAt || today,
                status: 'active'
            };
        });
    });
}
