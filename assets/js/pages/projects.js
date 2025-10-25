/**
 * GreenLink 青链 - 项目列表页逻辑
 */

import { getAllProjects, getCurrentUser, isLoggedIn } from '../data/api.js';
import { getVisibleProjectsForUser, showToast } from '../utils/helpers.js';
import { projectCardTemplate } from '../components/cards.js';

// ========================================
// 项目列表页初始化
// ========================================

export function initProjectsPage() {
    const user = getCurrentUser();
    let searchKeyword = '';
    let activeCategory = '全部';
    let includeCrossOrg = false;
    let isCategoriesCollapsed = true;

    const categoriesContainer = document.getElementById('projects-categories');
    const crossOrgToggle = document.getElementById('projects-cross-org');
    const searchInput = document.getElementById('projects-search');
    const toggleCategoriesBtn = document.getElementById('toggle-categories');
    const clearFiltersBtn = document.getElementById('clear-filters');

    const applyFilters = () => {
        const visibleProjects = getVisibleProjectsForUser(getAllProjects(), user, { includeCrossOrg });
        const filteredProjects = filterProjects(visibleProjects, {
            query: searchKeyword,
            category: activeCategory
        });
        renderProjectsList(filteredProjects);
    };

    renderProjectFilters(getAllProjects(), activeCategory);
    applyFilters();

    searchInput?.addEventListener('input', event => {
        searchKeyword = event.target.value;
        applyFilters();
    });

    categoriesContainer?.addEventListener('click', event => {
        const button = event.target.closest('button[data-category]');
        if (!button) return;
        activeCategory = button.getAttribute('data-category');
        renderProjectFilters(getAllProjects(), activeCategory);
        applyFilters();
    });

    if (toggleCategoriesBtn) {
        toggleCategoriesBtn.addEventListener('click', () => {
            isCategoriesCollapsed = !isCategoriesCollapsed;
            toggleCategoriesBtn.textContent = `标签筛选 ${isCategoriesCollapsed ? '▼' : '▲'}`;
            categoriesContainer.classList.toggle('collapsed', isCategoriesCollapsed);
        });
    }

    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener('click', () => {
            searchKeyword = '';
            activeCategory = '全部';
            includeCrossOrg = false;
            if (searchInput) searchInput.value = '';
            if (crossOrgToggle) crossOrgToggle.checked = false;
            renderProjectFilters(getAllProjects(), activeCategory);
            applyFilters();
        });
    }

    if (crossOrgToggle) {
        if (!user) {
            crossOrgToggle.disabled = true;
            crossOrgToggle.title = '登录后可浏览跨组织项目';
        }
        crossOrgToggle.addEventListener('change', () => {
            includeCrossOrg = Boolean(crossOrgToggle.checked);
            applyFilters();
        });
    }

    const createBtn = document.getElementById('projects-create-btn');
    if (createBtn) {
        if (isLoggedIn()) {
            createBtn.addEventListener('click', () => {
                window.location.href = 'dashboard.html#created-projects';
            });
        } else {
            createBtn.addEventListener('click', () => {
                showToast('请先登录后再创建项目');
                window.location.href = 'login.html';
            });
        }
    }
}

// ========================================
// 项目筛选
// ========================================

function filterProjects(projects, queryOrOptions = '', category = '全部') {
    const defaults = { query: '', category: '全部' };
    const filters = (typeof queryOrOptions === 'object' && queryOrOptions !== null)
        ? { ...defaults, ...queryOrOptions }
        : { query: queryOrOptions, category };

    const normalizedQuery = (filters.query || '').trim().toLowerCase();
    return projects.filter(project => {
        const safeTitle = (project.title || '').toLowerCase();
        const safeSummary = (project.summary || '').toLowerCase();
        const safeTags = (project.tags || []).map(tag => (tag || '').toLowerCase());
        const matchQuery = !normalizedQuery ||
            safeTitle.includes(normalizedQuery) ||
            safeSummary.includes(normalizedQuery) ||
            safeTags.some(tag => tag.includes(normalizedQuery));
        const matchCategory = filters.category === '全部' || project.category === filters.category;
        return matchQuery && matchCategory;
    });
}

// ========================================
// 渲染项目列表
// ========================================

function renderProjectsList(projects, page = 1, pageSize = 6) {
    const container = document.getElementById('projects-list');
    const pagination = document.getElementById('projects-pagination');
    if (!container || !pagination) return;

    if (!projects.length) {
        container.innerHTML = '<p class="empty">没有找到匹配的项目。</p>';
        pagination.innerHTML = '';
        return;
    }

    const totalPages = Math.ceil(projects.length / pageSize);
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * pageSize;
    const slice = projects.slice(start, start + pageSize);
    container.innerHTML = slice.map(project => projectCardTemplate(project)).join('');

    pagination.innerHTML = `
        <div class="pagination">
            <button class="btn-link" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>上一页</button>
            <span>第 ${currentPage} / ${totalPages} 页</span>
            <button class="btn-link" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>下一页</button>
        </div>
    `;

    container.querySelectorAll('[data-project-detail]').forEach(button => {
        button.addEventListener('click', (e) => {
            e.stopPropagation();
            const projectId = button.getAttribute('data-project-detail');
            window.location.href = `project.html?id=${encodeURIComponent(projectId)}`;
        });
    });

    // 绑定项目卡片点击事件
    container.querySelectorAll('.project-card').forEach((card, index) => {
        const project = slice[index];
        card.addEventListener('click', () => {
            window.location.href = `project.html?id=${encodeURIComponent(project.id)}`;
        });
    });

    pagination.querySelectorAll('button[data-page]').forEach(button => {
        button.addEventListener('click', () => {
            const target = Number(button.getAttribute('data-page'));
            if (!Number.isNaN(target) && target >= 1 && target <= totalPages) {
                renderProjectsList(projects, target, pageSize);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    });
}

// ========================================
// 渲染分类筛选器
// ========================================

function renderProjectFilters(projects, activeCategory = '全部') {
    const categoriesContainer = document.getElementById('projects-categories');
    if (!categoriesContainer) return;
    const uniqueCategories = ['全部', ...new Set(projects.map(project => project.category).filter(Boolean))];
    categoriesContainer.innerHTML = uniqueCategories.map(category => `
        <button class="filter-chip ${category === activeCategory ? 'active' : ''}" data-category="${category}">${category}</button>
    `).join('');
}

// ========================================
// 渲染状态筛选器
// ========================================

// Removed renderProjectStatusFilter as status filter is deleted
