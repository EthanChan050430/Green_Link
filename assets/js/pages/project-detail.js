/**
 * GreenLink 青链 - 项目详情页逻辑
 */

import { getProjectById, getMemberById, updateProject, getCurrentUser, isLoggedIn } from '../data/api.js';
import { parseQueryParams, formatDateLabel, copyToClipboard, createAvatarFallback, showToast } from '../utils/helpers.js';

// ========================================
// 项目详情页初始化
// ========================================

export function initProjectDetailPage() {
    const params = parseQueryParams();
    const projectId = params.id;
    if (!projectId) {
        window.location.href = 'projects.html';
        return;
    }
    const project = getProjectById(projectId);
    if (!project) {
        const container = document.getElementById('project-detail');
        if (container) {
            container.innerHTML = `
                <div class="empty-state">
                    <p>未找到该项目，可能已被删除。</p>
                    <a class="btn" href="projects.html">返回项目库</a>
                </div>
            `;
        }
        return;
    }
    renderProjectDetail(project);
}

// ========================================
// 渲染项目详情
// ========================================

function renderProjectDetail(project) {
    const titleEl = document.getElementById('project-title');
    const summaryEl = document.getElementById('project-summary');
    const descriptionEl = document.getElementById('project-description');
    const progressEl = document.getElementById('project-progress');
    const tagsEl = document.getElementById('project-tags');
    const timelineEl = document.getElementById('project-timeline');
    const membersEl = document.getElementById('project-members');
    const contactBtn = document.getElementById('project-contact-btn');
    const coverEl = document.getElementById('project-cover');

    if (!titleEl) return;

    titleEl.textContent = project.title;
    summaryEl.textContent = project.summary || '暂无项目简介。';
    if (descriptionEl) {
        descriptionEl.textContent = project.description || '暂无项目详情。';
    }
    progressEl.innerHTML = `
        <div class="progress-bar large">
            <div class="progress-fill" style="width:${project.progress}%"></div>
        </div>
        <span class="progress-label">${project.progress}% 完成</span>
    `;
    tagsEl.innerHTML = project.tags.map(tag => `<span class="tag">${tag}</span>`).join('');
    if (coverEl) {
        coverEl.style.background = project.cover;
    }

    const owner = getMemberById(project.ownerId);
    const ownerInfo = document.getElementById('project-owner');
    if (owner && ownerInfo) {
        ownerInfo.innerHTML = `
            <div class="owner-card">
                ${owner.avatar ? `<img src="${owner.avatar}" alt="${owner.name}" class="owner-avatar">` : createAvatarFallback(owner.name)}
                <div>
                    <strong>${owner.name}</strong>
                    <p>${owner.field}</p>
                </div>
            </div>
        `;
    }

    if (timelineEl) {
        timelineEl.innerHTML = project.timeline.map(item => `
            <li>
                <span class="timeline-date">${formatDateLabel(item.date)}</span>
                <span class="timeline-event">${item.label}</span>
            </li>
        `).join('');
    }

    if (membersEl) {
        const memberCards = project.members.map(memberId => {
            const member = getMemberById(memberId);
            if (!member) return '';
            return `
                <div class="member-mini-card" data-member-id="${member.id}">
                    ${member.avatar ? `<img src="${member.avatar}" alt="${member.name}">` : createAvatarFallback(member.name)}
                    <div>
                        <strong>${member.name}</strong>
                        <p>${member.field}</p>
                    </div>
                </div>
            `;
        }).join('');
        membersEl.innerHTML = memberCards || '<p class="empty">团队成员信息待完善。</p>';
        membersEl.querySelectorAll('[data-member-id]').forEach(card => {
            card.addEventListener('click', () => {
                const memberId = card.getAttribute('data-member-id');
                window.location.href = `member.html?id=${encodeURIComponent(memberId)}`;
            });
        });
    }

    contactBtn?.addEventListener('click', () => {
        copyToClipboard(project.contact, '已复制项目联系方式');
    });

    const editBtn = document.getElementById('project-edit-btn');
    if (editBtn) {
        if (isLoggedIn() && getCurrentUser()?.id === project.ownerId) {
            editBtn.style.display = 'inline-flex';
            editBtn.addEventListener('click', () => openProjectEditModal(project));
        } else {
            editBtn.style.display = 'none';
        }
    }
}

// ========================================
// 项目编辑模态框
// ========================================

function openProjectEditModal(project) {
    const modal = document.getElementById('project-edit-modal');
    if (!modal) return;
    const form = modal.querySelector('form');
    const progressInput = form.querySelector('input[name="progress"]');
    const summaryInput = form.querySelector('textarea[name="summary"]');
    const timelineInput = form.querySelector('textarea[name="timeline"]');

    progressInput.value = project.progress;
    summaryInput.value = project.description;
    timelineInput.value = project.timeline.map(item => `${formatDateLabel(item.date)}｜${item.label}`).join('\n');

    modal.classList.add('show');
    document.body.style.overflow = 'hidden';

    const closeModal = () => {
        modal.classList.remove('show');
        document.body.style.overflow = 'auto';
        form.reset();
    };

    modal.querySelector('[data-close]')?.addEventListener('click', closeModal, { once: true });
    modal.addEventListener('click', event => {
        if (event.target === modal) closeModal();
    }, { once: true });

    form.addEventListener('submit', event => {
        event.preventDefault();
        const newProgress = Number(progressInput.value);
        const newSummary = summaryInput.value.trim();
        const timelineLines = timelineInput.value.split('\n').map(line => line.trim()).filter(Boolean);
        const newTimeline = timelineLines.map(line => {
            const [date, label] = line.split('｜');
            return {
                date: date?.trim() || '',
                label: label?.trim() || ''
            };
        }).filter(item => item.label);

        updateProject(project.id, {
            progress: Math.min(Math.max(newProgress, 0), 100),
            description: newSummary || project.description,
            timeline: newTimeline.length ? newTimeline : project.timeline,
            updatedAt: new Date().toISOString().slice(0, 10)
        });
        showToast('项目已更新');
        closeModal();
        const refreshed = getProjectById(project.id);
        renderProjectDetail(refreshed);
    }, { once: true });
}
