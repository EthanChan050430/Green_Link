/**
 * GreenLink 青链 - 卡片模板
 */

import { MEMBERSHIP_STATUS } from '../config/constants.js';
import { getMemberById, getProjectMemberships } from '../data/api.js';
import {
    createAvatarFallback,
    createStatusBadge,
    createVisibilityBadge,
    createRoleBadge
} from '../utils/helpers.js';

// ========================================
// 项目卡片模板
// ========================================

export function projectCardTemplate(project) {
    const tagsHTML = (project.tags || []).map(tag => `<span class="tag">${tag}</span>`).join('');
    const ownerName = getMemberById(project.ownerId)?.name || project.ownerName || '未设定';
    const teamSize = getProjectMemberships(project.id).filter(item => item.status !== MEMBERSHIP_STATUS.INVITED).length || (project.members || []).length || 1;

    return `
        <article class="project-card">
            <div class="project-card-cover" style="background:${project.cover};"></div>
            <div class="project-card-body">
                <h3>${project.title}</h3>
                <p class="project-summary">${project.summary}</p>
                <div class="project-tags">${tagsHTML}</div>
                <div class="project-meta">
                    <span>负责人：${ownerName}</span>
                    <span>团队人数：${teamSize}</span>
                </div>
                <div class="project-card-footer">
                    <button class="btn-secondary" data-project-detail="${project.id}">查看详情</button>
                </div>
            </div>
        </article>
    `;
}

// ========================================
// 成员卡片模板
// ========================================

export function memberCardTemplate(member) {
    const organization = member.school || member.organization || '未填写组织';
    const grade = member.grade || '未填写年级';

    return `
        <article class="member-card" data-member-id="${member.id}">
            ${member.avatar ? `<img src="${member.avatar}" alt="${member.name}">` : createAvatarFallback(member.name)}
            <h3>${member.name}</h3>
            <p class="member-field">${member.field}</p>
            <div class="member-meta">
                <span class="member-organization">${organization}</span>
                <span class="member-grade">${grade}</span>
            </div>
            <p class="member-bio">${member.bio || '这位成员暂未填写简介'}</p>
            <button class="btn-link" type="button">查看详情</button>
        </article>
    `;
}
