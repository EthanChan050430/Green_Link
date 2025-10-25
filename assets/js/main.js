/**
 * GreenLink 青链 - 应用入口
 * 职责：
 *  - 初始化本地数据
 *  - 渲染全局头部、页脚与通用组件
 *  - 根据 `body[data-page]` 调度对应页面逻辑
 *  - 暴露有限的全局方法便于 HTML 调用
 */

import {
    initializeData,
    getAllProjects,
    getProjectById,
    getAllMembers,
    getMemberById,
    getCurrentUser,
    isLoggedIn
} from './data/api.js';
import { copyToClipboard } from './utils/helpers.js';
import { renderHeader, bindNavbarScrollEffect } from './components/header.js';
import { renderFooter } from './components/footer.js';
import { initModals } from './components/modals.js';

// 页面逻辑模块
import { initHomePage } from './pages/home.js';
import { initProjectsPage } from './pages/projects.js';
import { initProjectDetailPage } from './pages/project-detail.js';
import { initMembersPage } from './pages/members.js';
import { initMemberDetailPage } from './pages/member-detail.js';
import { initLoginPage } from './pages/login.js';
import { initRegisterPage } from './pages/register.js';
import { initDashboardPage } from './pages/dashboard.js';
import { initAdminPage } from './pages/admin.js';
import { initAssistantPage } from './pages/assistant.js';

const PAGE_INITIALIZERS = {
    home: initHomePage,
    projects: initProjectsPage,
    project: initProjectDetailPage,
    members: initMembersPage,
    member: initMemberDetailPage,
    login: initLoginPage,
    register: initRegisterPage,
    dashboard: initDashboardPage,
    admin: initAdminPage,
    assistant: initAssistantPage
};

document.addEventListener('DOMContentLoaded', () => {
    (async () => {
        try {
            await initializeData();
        } catch (err) {
            console.warn('initializeData failed or timed out, continuing with local defaults', err);
        }

        renderHeader();
        renderFooter();
        bindNavbarScrollEffect();
        initModals();

        const pageKey = document.body.dataset.page;
        const initializer = PAGE_INITIALIZERS[pageKey];

        if (typeof initializer === 'function') {
            try {
                initializer();
            } catch (error) {
                console.error(`[GreenLink] Failed to initialise page "${pageKey}":`, error);
            }
        }
    })();
});

// 暴露少量方法供外部调用（如项目详情页中的按钮）
window.GreenLink = {
    copyToClipboard,
    getAllProjects,
    getProjectById,
    getAllMembers,
    getMemberById,
    getCurrentUser,
    isLoggedIn
};
