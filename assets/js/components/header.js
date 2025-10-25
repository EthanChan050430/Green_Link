/**
 * GreenLink 青链 - 头部导航组件
 */

import { getCurrentUser, isLoggedIn, setCurrentUserId } from '../data/api.js';
import { createAvatarFallback } from '../utils/helpers.js';

// ========================================
// 渲染导航栏
// ========================================

export function renderHeader() {
    const header = document.getElementById('site-header');
    if (!header) return;

    const currentPage = document.body.dataset.page || '';
    const user = getCurrentUser();

    const navItems = user?.isAdmin
        ? [
            { key: 'home', label: '首页', href: 'index.html' },
            { key: 'projects', label: '项目', href: 'projects.html' },
            { key: 'members', label: '成员', href: 'members.html' },
            { key: 'assistant', label: '智灵', href: 'assistant.html' },
            { key: 'admin', label: '控制台', href: 'admin.html' }
        ]
        : [
            { key: 'home', label: '首页', href: 'index.html' },
            { key: 'projects', label: '项目', href: 'projects.html' },
            { key: 'members', label: '成员', href: 'members.html' },
            { key: 'assistant', label: '智灵', href: 'assistant.html' },
            { key: 'about', label: '关于', href: 'about.html' }
        ];

    const navLinks = navItems.map(item => {
        const activeClass = currentPage === item.key ? 'active' : '';
        return `<li><a class="${activeClass}" href="${item.href}">${item.label}</a></li>`;
    }).join('');

    header.innerHTML = `
        <nav class="navbar">
            <a class="logo" href="index.html">
                <img src="images/logo.png" alt="青链 GreenLink" style="height: 50px; width: auto;">
            </a>
            <div class="nav-right">
                <ul class="nav-links">
                    ${navLinks}
                    <li id="nav-login-container"><a id="nav-login" class="${currentPage === 'login' ? 'active' : ''}" href="login.html">登录</a></li>
                </ul>
                <div class="nav-user" id="nav-user"></div>
            </div>
        </nav>
    `;

    const loginContainer = header.querySelector('#nav-login-container');
    const navUser = header.querySelector('#nav-user');

    if (isLoggedIn()) {
        if (loginContainer) loginContainer.style.display = 'none';
        if (navUser) {
            const adminMenuItem = user?.isAdmin
                ? `
                        <a href="admin.html" class="dropdown-menu-item">
                            <span class="dropdown-menu-item-icon">🛠️</span>
                            <span>控制台</span>
                        </a>`
                : '';
            const avatar = user.avatar ? `<img src="${user.avatar}" alt="${user.name}" class="nav-user-avatar">` : createAvatarFallback(user.name);
            navUser.innerHTML = `
                <div class="nav-user-dropdown">
                    <div class="nav-user-trigger">
                        ${avatar}
                        <span class="nav-user-name">${user.name}</span>
                        <span style="font-size: 0.7rem; color: #999;">▼</span>
                    </div>
                    <div class="nav-user-dropdown-menu">
                        <div class="dropdown-header">
                            <div class="dropdown-header-name">${user.name}</div>
                            <div class="dropdown-header-email">${user.email}</div>
                        </div>
                        <button type="button" class="dropdown-menu-item" id="nav-edit-profile">
                            <span class="dropdown-menu-item-icon">👤</span>
                            <span>编辑个人信息</span>
                        </button>
                        <button type="button" class="dropdown-menu-item" id="nav-manage-honors">
                            <span class="dropdown-menu-item-icon">🏆</span>
                            <span>我的荣誉</span>
                        </button>
                        <a href="dashboard.html" class="dropdown-menu-item">
                            <span class="dropdown-menu-item-icon">📁</span>
                            <span>项目管理</span>
                        </a>
                        ${adminMenuItem}
                        <div class="dropdown-divider"></div>
                        <button type="button" class="dropdown-menu-item danger" id="nav-logout-btn">
                            <span class="dropdown-menu-item-icon">🚪</span>
                            <span>退出登录</span>
                        </button>
                    </div>
                </div>
            `;

            // 绑定事件
            const editProfileBtn = navUser.querySelector('#nav-edit-profile');
            const manageHonorsBtn = navUser.querySelector('#nav-manage-honors');
            const logoutBtn = navUser.querySelector('#nav-logout-btn');

            if (editProfileBtn) {
                editProfileBtn.addEventListener('click', () => {
                    // 触发自定义事件，由 modals.js 处理
                    window.dispatchEvent(new CustomEvent('openProfileEditModal'));
                });
            }

            if (manageHonorsBtn) {
                manageHonorsBtn.addEventListener('click', () => {
                    // 触发自定义事件，由 modals.js 处理
                    window.dispatchEvent(new CustomEvent('openHonorsManageModal'));
                });
            }

            if (logoutBtn) {
                logoutBtn.addEventListener('click', () => logout());
            }
        }
    } else {
        if (loginContainer) loginContainer.style.display = 'inline-flex';
        if (navUser) navUser.innerHTML = '';
    }
}

// ========================================
// 导航栏滚动效果
// ========================================

export function bindNavbarScrollEffect() {
    const header = document.getElementById('site-header');
    if (!header) return;
    const navbar = header.querySelector('.navbar');
    if (!navbar) return;

    const toggleClass = () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    };

    toggleClass();
    window.addEventListener('scroll', toggleClass);
}

// ========================================
// 登出
// ========================================

export function logout() {
    setCurrentUserId(null);
    renderHeader();
    if (document.body.dataset.page === 'dashboard') {
        window.location.href = 'index.html';
    }
}
