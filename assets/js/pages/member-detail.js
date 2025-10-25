/**
 * GreenLink 青链 - 成员详情页逻辑
 */

import { getMemberById, getAllProjects } from '../data/api.js';
import { parseQueryParams, createAvatarFallback, copyToClipboard } from '../utils/helpers.js';

// ========================================
// 成员详情页初始化
// ========================================

export function initMemberDetailPage() {
    const params = parseQueryParams();
    const memberId = params.id;
    if (!memberId) {
        window.location.href = 'members.html';
        return;
    }
    const member = getMemberById(memberId);
    if (!member) {
        const container = document.getElementById('member-detail');
        if (container) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>暂未找到该成员的信息。</p>
                    <a class="btn" href="members.html">返回成员列表</a>
                </div>
            `;
        }
        return;
    }
    renderMemberDetail(member);
}

// ========================================
// 渲染成员详情
// ========================================

function renderMemberDetail(member) {
    const nameEl = document.getElementById('member-name');
    const fieldEl = document.getElementById('member-field');
    const bioEl = document.getElementById('member-bio');
    const honorsEl = document.getElementById('member-honors');
    const projectsEl = document.getElementById('member-projects');
    const avatarEl = document.getElementById('member-avatar');

    if (!nameEl) return;
    nameEl.textContent = member.name;
    fieldEl.textContent = member.field;
    // show school/organization under field if available
    if (member.school || member.organization) {
        const orgEl = document.createElement('div');
        orgEl.className = 'member-school';
        orgEl.textContent = member.school || member.organization;
        fieldEl.parentNode.appendChild(orgEl);
    }
    if (member.grade) {
        const gradeEl = document.createElement('div');
        gradeEl.className = 'member-grade';
        gradeEl.textContent = `年级 / 身份：${member.grade}`;
        fieldEl.parentNode.appendChild(gradeEl);
    }
    bioEl.textContent = member.bio || '这位成员暂未填写个人简介。';
    if (avatarEl) {
        avatarEl.innerHTML = member.avatar ? `<img src="${member.avatar}" alt="${member.name}">` : createAvatarFallback(member.name);
    }

    if (honorsEl) {
        if (!member.honors || !member.honors.length) {
            honorsEl.innerHTML = '<p class="empty">尚未填写荣誉与奖项。</p>';
        } else {
            honorsEl.innerHTML = member.honors.map(honor => `
                <li>
                    <strong>${honor.title}</strong>
                    <span>${honor.year}</span>
                    <p>${honor.description || ''}</p>
                </li>
            `).join('');
        }
    }

    if (projectsEl) {
        const projects = getAllProjects().filter(project => (project.members || []).includes(member.id) || project.ownerId === member.id);
        if (!projects.length) {
            projectsEl.innerHTML = '<p class="empty">尚未参与项目。</p>';
        } else {
            projectsEl.innerHTML = projects.map(project => `
                <div class="project-mini-card" data-project-id="${project.id}">
                    <div class="mini-cover" style="background:${project.cover};"></div>
                    <div>
                        <strong>${project.title}</strong>
                        <p>${project.summary}</p>
                    </div>
                </div>
            `).join('');
            projectsEl.querySelectorAll('[data-project-id]').forEach(card => {
                card.addEventListener('click', () => {
                    const projectId = card.getAttribute('data-project-id');
                    window.location.href = `project.html?id=${encodeURIComponent(projectId)}`;
                });
            });
        }
    }

    const contactBtn = document.getElementById('member-contact-btn');
    contactBtn?.addEventListener('click', () => {
        copyToClipboard(member.email, '已复制成员邮箱');
    });
}
