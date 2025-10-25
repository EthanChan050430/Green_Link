/**
 * GreenLink 青链 - 注册页逻辑
 */

import { ingestServerUser } from '../data/api.js';
import {
    MEMBERSHIP_ROLES,
    PROJECT_VISIBILITY,
    ORGANIZATION_OPTIONS
} from '../config/constants.js';
import { generateId, showToast } from '../utils/helpers.js';

const DEFAULT_ORGANIZATION = ORGANIZATION_OPTIONS[0] || '未填写组织';

export function initRegisterPage() {
    const form = document.getElementById('register-form');
    const messageEl = document.getElementById('register-message');
    if (!form) return;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();

        const name = form.name.value.trim();
        const email = form.email.value.trim();
        const password = form.password.value;
        const field = form.field.value.trim();

        if (!name || !email || !password || !field) {
            if (messageEl) messageEl.textContent = '请完整填写所有必填项。';
            return;
        }

        if (password.length < 6) {
            if (messageEl) messageEl.textContent = '密码至少需要 6 位字符。';
            return;
        }

        // call backend API
        try {
            const res = await fetch('/api/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password, field })
            });
            const data = await res.json();
            if (!res.ok) {
                if (messageEl) messageEl.textContent = data.error || '注册失败';
                return;
            }
            // Update local client-side users list as well (keeps backward compatibility with localStorage-based checks)
            ingestServerUser({
                ...data.user,
                password,
                organization: DEFAULT_ORGANIZATION,
                profileVisibility: PROJECT_VISIBILITY.CAMPUS,
                preferredRoles: [MEMBERSHIP_ROLES.COLLABORATOR],
                availability: ''
            });

            showToast('注册成功，请登录体验完整功能。');
            window.location.href = 'login.html';
        } catch (err) {
            if (messageEl) messageEl.textContent = '注册时出错，请稍后重试。';
            console.error(err);
        }
    });
}
