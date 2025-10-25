/**
 * GreenLink 青链 - 模态框组件
 */

import { getCurrentUser, updateUser, syncMemberWithUser } from '../data/api.js';
import { MEMBER_GRADE_OPTIONS } from '../config/constants.js';
import { generateId, showToast } from '../utils/helpers.js';
import { renderHeader } from './header.js';

// ========================================
// 初始化模态框事件监听
// ========================================

export function initModals() {
    // 监听打开个人信息编辑模态框的事件
    window.addEventListener('openProfileEditModal', () => {
        openProfileEditModal();
    });

    // 监听打开荣誉管理模态框的事件
    window.addEventListener('openHonorsManageModal', () => {
        openHonorsManageModal();
    });
}

// ========================================
// 个人信息编辑模态框
// ========================================

export function openProfileEditModal() {
    const user = getCurrentUser();
    if (!user) return;

    // 创建 Modal
    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'profile-edit-modal';
    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="this.closest('.modal').remove()">&times;</span>
            <div class="modal-header">
                <h3>编辑个人信息</h3>
            </div>
            <form id="modal-profile-form" class="form-grid">
                <div class="form-group">
                    <label for="modal-profile-name">
                        姓名 / 昵称 <span class="field-required">*</span>
                    </label>
                    <input id="modal-profile-name" name="name" type="text" value="${user.name || ''}" required>
                </div>
                <div class="form-group">
                    <label for="modal-profile-field">
                        研究方向 <span class="field-required">*</span>
                    </label>
                    <input id="modal-profile-field" name="field" type="text" value="${user.field || ''}" required>
                </div>
                <div class="form-group">
                    <label for="modal-profile-avatar">头像链接（可选）</label>
                    <input id="modal-profile-avatar" name="avatar" type="url" value="${user.avatar || ''}" placeholder="https://example.com/avatar.jpg">
                    <small class="field-hint">提供头像图片的完整URL地址</small>
                </div>
                <div class="form-group">
                    <label for="modal-profile-bio">个人简介</label>
                    <textarea id="modal-profile-bio" name="bio" placeholder="介绍您自己、研究兴趣或正在进行的项目…">${user.bio || ''}</textarea>
                    <small class="field-hint">这段简介会展示在您的成员主页上</small>
                </div>
                <div class="form-group">
                    <label for="modal-profile-school">学校 / 单位</label>
                    <input id="modal-profile-school" name="school" type="text" value="${user.school || user.organization || ''}" placeholder="例如：清华大学">
                    <small class="field-hint">填写你的学校名称，其他成员将看到它。</small>
                </div>
                <div class="form-group">
                    <label for="modal-profile-grade">年级 / 身份</label>
                    <select id="modal-profile-grade" name="grade">
                        <option value="">未填写</option>
                        ${MEMBER_GRADE_OPTIONS.map(option => `<option value="${option}" ${user.grade === option ? 'selected' : ''}>${option}</option>`).join('')}
                    </select>
                    <small class="field-hint">选择您的年级或教师身份，便于其他成员快速了解您。</small>
                </div>
                <button class="btn" type="submit">💾 保存</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    // 点击背景关闭
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    // 表单提交
    const form = modal.querySelector('#modal-profile-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = form.name.value.trim();
        const field = form.field.value.trim();
        const bio = form.bio.value.trim();
        const avatar = form.avatar.value.trim();
        const school = form.school.value.trim();
        const grade = form.grade.value;

        // send update to backend
        try {
            const res = await fetch(`/api/user/${user.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, field, bio, avatar, school, grade })
            });
            const data = await res.json();
            if (!res.ok) {
                showToast(data.error || '更新失败');
                return;
            }
            // update frontend local storage
            const updatedUser = updateUser(user.id, { name, field, bio, avatar, organization: school, school, grade });
            syncMemberWithUser(updatedUser);
            renderHeader();
            showToast('个人资料已更新');
            modal.remove();
        } catch (err) {
            console.error(err);
            showToast('保存时出错，请稍后重试');
        }
    });
}

// ========================================
// 荣誉管理模态框
// ========================================

export function openHonorsManageModal() {
    const user = getCurrentUser();
    if (!user) return;

    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'honors-manage-modal';

    const renderHonorsList = () => {
        const honors = user.honors || [];
        if (!honors.length) {
            return '<p class="empty" style="padding: 2rem;">尚未添加荣誉，点击下方按钮开始记录你的成果。</p>';
        }
        return honors.map(honor => `
            <div class="honor-item" style="margin-bottom: 1rem;">
                <div>
                    <strong>${honor.title}</strong>
                    <span style="color: var(--color-primary); margin-left: 1rem;">${honor.year}</span>
                    <p style="color: #555; margin-top: 0.5rem;">${honor.description || ''}</p>
                </div>
                <button class="btn-link" data-honor-remove="${honor.id}" style="color: #ef4444;">删除</button>
            </div>
        `).join('');
    };

    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="this.closest('.modal').remove()">&times;</span>
            <div class="modal-header">
                <h3>我的荣誉</h3>
            </div>
            <div id="modal-honors-list">
                ${renderHonorsList()}
            </div>
            <hr style="margin: 1.5rem 0; border: none; border-top: 1px solid #f0f0f0;">
            <h4 style="margin-bottom: 1rem;">添加新荣誉</h4>
            <form id="modal-honor-form" class="form-grid">
                <div class="form-group">
                    <label for="modal-honor-title">
                        荣誉名称 <span class="field-required">*</span>
                    </label>
                    <input id="modal-honor-title" name="title" type="text" placeholder="例如：全国大学生创新创业大赛一等奖" required>
                </div>
                <div class="form-group">
                    <label for="modal-honor-year">
                        年份 <span class="field-required">*</span>
                    </label>
                    <input id="modal-honor-year" name="year" type="text" placeholder="2025" required>
                </div>
                <div class="form-group">
                    <label for="modal-honor-description">简介</label>
                    <textarea id="modal-honor-description" name="description" placeholder="简要介绍该荣誉的背景、意义或您的贡献…"></textarea>
                </div>
                <button class="btn-secondary" type="submit">➕ 添加荣誉</button>
            </form>
        </div>
    `;

    document.body.appendChild(modal);

    // 点击背景关闭
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
    });

    // 删除荣誉
    const honorsList = modal.querySelector('#modal-honors-list');
    honorsList.addEventListener('click', async (e) => {
        const removeBtn = e.target.closest('[data-honor-remove]');
        if (!removeBtn) return;
        const honorId = removeBtn.getAttribute('data-honor-remove');
        const honors = user.honors || [];
        const updatedHonors = honors.filter(item => item.id !== honorId);
        try {
            const res = await fetch(`/api/user/${user.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ honors: updatedHonors })
            });
            const data = await res.json();
            if (!res.ok || !data.ok) {
                showToast(data.error || '删除荣誉失败');
                return;
            }
            const updatedUser = updateUser(user.id, { honors: updatedHonors });
            syncMemberWithUser(updatedUser);
            Object.assign(user, updatedUser);
            honorsList.innerHTML = renderHonorsList();
            showToast('已删除荣誉');
        } catch (err) {
            console.error(err);
            showToast('删除荣誉时出错，请稍后重试');
        }
    });

    // 添加荣誉
    const form = modal.querySelector('#modal-honor-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = form.title.value.trim();
        const year = form.year.value.trim();
        const description = form.description.value.trim();

        if (!title || !year) {
            showToast('请填写荣誉标题和年份');
            return;
        }

        const newHonor = {
            id: generateId('honor'),
            title,
            year,
            description
        };

        const honors = user.honors ? [...user.honors, newHonor] : [newHonor];
        try {
            const res = await fetch(`/api/user/${user.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ honors })
            });
            const data = await res.json();
            if (!res.ok || !data.ok) {
                showToast(data.error || '添加荣誉失败');
                return;
            }
            const updatedUser = updateUser(user.id, { honors });
            syncMemberWithUser(updatedUser);
            Object.assign(user, updatedUser);
            form.reset();
            honorsList.innerHTML = renderHonorsList();
            showToast('荣誉已添加');
        } catch (err) {
            console.error(err);
            showToast('添加荣誉时出错，请稍后重试');
        }
    });
}
