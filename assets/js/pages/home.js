/**
 * GreenLink 青链 - 首页逻辑
 */

import { getAllProjects, getAllMembers, getCurrentUser } from '../data/api.js';
import { getVisibleProjectsForUser } from '../utils/helpers.js';
import { projectCardTemplate, memberCardTemplate } from '../components/cards.js';

// ========================================
// 首页初始化
// ========================================

export function initHomePage() {
    renderFeaturedProjects();
    renderFeaturedMembers();

    const ctaButton = document.getElementById('home-cta');
    ctaButton?.addEventListener('click', () => {
        window.location.href = 'projects.html';
    });
}

// ========================================
// 渲染特色项目
// ========================================

function renderFeaturedProjects() {
    const container = document.getElementById('home-projects');
    if (!container) return;

    const user = getCurrentUser();
    const projects = getVisibleProjectsForUser(getAllProjects(), user, { includeCrossOrg: true }).slice(0, 6);

    if (!projects.length) {
        container.innerHTML = '<p class="empty">暂无项目，快去创建第一个项目吧！</p>';
        return;
    }

    container.innerHTML = projects.map(project => projectCardTemplate(project)).join('');

    // 绑定查看详情按钮事件
    container.querySelectorAll('[data-project-detail]').forEach(button => {
        button.addEventListener('click', (e) => {
            e.stopPropagation();
            const projectId = button.getAttribute('data-project-detail');
            window.location.href = `project.html?id=${encodeURIComponent(projectId)}`;
        });
    });

    // 绑定项目卡片点击事件
    container.querySelectorAll('.project-card').forEach((card, index) => {
        const project = projects[index];
        card.addEventListener('click', () => {
            window.location.href = `project.html?id=${encodeURIComponent(project.id)}`;
        });
    });
}

// ========================================
// 渲染特色成员
// ========================================

function renderFeaturedMembers() {
    const container = document.getElementById('home-members');
    if (!container) return;

    const members = getAllMembers().slice(0, 6);

    if (!members.length) {
        container.innerHTML = '<p class="empty">暂无成员信息。</p>';
        return;
    }

    container.innerHTML = members.map(member => memberCardTemplate(member)).join('');

    // 绑定成员卡片点击事件
    container.querySelectorAll('[data-member-id]').forEach(card => {
        card.addEventListener('click', () => {
            const memberId = card.getAttribute('data-member-id');
            window.location.href = `member.html?id=${encodeURIComponent(memberId)}`;
        });
    });
}
