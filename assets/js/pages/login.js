/**
 * GreenLink 青链 - 登录页逻辑
 */

import { setCurrentUserId, isLoggedIn, ingestServerUser } from '../data/api.js';
import { showToast } from '../utils/helpers.js';
import { renderHeader } from '../components/header.js';

export function initLoginPage() {
    const form = document.getElementById('login-form');
    const messageEl = document.getElementById('login-message');
    if (!form) return;

    if (isLoggedIn()) {
        showToast('您已登录，正在跳转...');
        window.location.href = 'dashboard.html';
        return;
    }

    // If redirected from registration with registered_id, fetch the user and seed localStorage
    try {
        const params = new URLSearchParams(window.location.search);
        const regId = params.get('registered_id');
        if (regId) {
            fetch(`/api/user/${regId}`)
                .then(r => r.json())
                .then(data => {
                    if (data?.ok && data.user) {
                        const normalized = ingestServerUser(data.user);
                        const emailInput = document.getElementById('login-email');
                        if (emailInput && normalized?.email) {
                            emailInput.value = normalized.email;
                        }
                    }
                })
                .catch(() => {});
        }
    } catch (e) {
        console.warn('seed local user failed', e);
    }

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const email = form.email.value.trim().toLowerCase();
        const password = form.password.value;

        try {
            const res = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });
            const data = await res.json();
            if (!res.ok) {
                if (messageEl) messageEl.textContent = data.error || '登录失败';
                return;
            }
            ingestServerUser(data.user);
            // store current user id in local storage to keep existing front-end flow
            setCurrentUserId(data.user.id);
            renderHeader();
            showToast('登录成功，欢迎回来！');
            window.location.href = 'dashboard.html';
        } catch (err) {
            console.error(err);
            if (messageEl) messageEl.textContent = '登录时出错，请稍后重试。';
        }
    });
}
