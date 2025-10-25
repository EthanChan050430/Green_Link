/**
 * GreenLink 青链 - 成员列表页逻辑
 */

import { getAllMembers } from '../data/api.js';
import { MEMBER_GRADE_OPTIONS } from '../config/constants.js';
import { memberCardTemplate } from '../components/cards.js';

// ========================================
// 成员列表页初始化
// ========================================

export function initMembersPage() {
    let searchKeyword = '';
    let gradeFilter = '全部';
    let schoolFilter = '全部';

    const gradeSelect = document.getElementById('members-grade-filter');
    const schoolSelect = document.getElementById('members-school-filter');
    const searchInput = document.getElementById('members-search');

    const populateFilterOptions = () => {
        const members = getAllMembers();
        if (gradeSelect) {
            const existingGrades = new Set(members.map(member => member.grade).filter(Boolean));
            const options = ['全部', ...MEMBER_GRADE_OPTIONS, ...existingGrades];
            const uniqueOptions = Array.from(new Set(options.filter(Boolean)));
            gradeSelect.innerHTML = uniqueOptions.map(option => {
                const label = option === '全部' ? '全部年级 / 身份' : option;
                return `<option value="${option}">${label}</option>`;
            }).join('');
            gradeSelect.value = gradeFilter;
        }
        if (schoolSelect) {
            const existingSchools = new Set(members.map(member => member.school || member.organization).filter(Boolean));
            const options = ['全部', ...existingSchools];
            const uniqueOptions = Array.from(new Set(options.filter(Boolean)));
            schoolSelect.innerHTML = uniqueOptions.map(option => {
                const label = option === '全部' ? '全部学校 / 单位' : option;
                return `<option value="${option}">${label}</option>`;
            }).join('');
            schoolSelect.value = schoolFilter;
        }
    };

    const applyFilters = () => {
        const members = getAllMembers();
        const filtered = members.filter(member => {
            const normalizedName = (member.name || '').toLowerCase();
            const normalizedField = (member.field || '').toLowerCase();
            const normalizedBio = (member.bio || '').toLowerCase();
            const matchKeyword = !searchKeyword ||
                normalizedName.includes(searchKeyword) ||
                normalizedField.includes(searchKeyword) ||
                normalizedBio.includes(searchKeyword);
            const memberGrade = member.grade || '';
            const matchGrade = gradeFilter === '全部' || memberGrade === gradeFilter;
            const memberSchool = member.school || member.organization || '';
            const matchSchool = schoolFilter === '全部' || memberSchool === schoolFilter;
            return matchKeyword && matchGrade && matchSchool;
        });
        renderMembersList(filtered);
    };

    populateFilterOptions();
    applyFilters();

    searchInput?.addEventListener('input', event => {
        searchKeyword = event.target.value.trim().toLowerCase();
        applyFilters();
    });

    gradeSelect?.addEventListener('change', event => {
        gradeFilter = event.target.value;
        applyFilters();
    });

    schoolSelect?.addEventListener('change', event => {
        schoolFilter = event.target.value;
        applyFilters();
    });
}

// ========================================
// 渲染成员列表
// ========================================

function renderMembersList(members, page = 1, pageSize = 8) {
    const container = document.getElementById('members-list');
    const pagination = document.getElementById('members-pagination');
    if (!container || !pagination) return;

    if (!members.length) {
        container.innerHTML = '<p class="empty">暂无符合条件的成员。</p>';
        pagination.innerHTML = '';
        return;
    }

    const totalPages = Math.ceil(members.length / pageSize);
    const currentPage = Math.min(page, totalPages);
    const start = (currentPage - 1) * pageSize;
    const slice = members.slice(start, start + pageSize);

    container.innerHTML = slice.map(member => memberCardTemplate(member)).join('');

    // Render pagination controls
    pagination.innerHTML = totalPages > 1 ? `
        <div class="pagination">
            <button class="btn-link" data-page="${currentPage - 1}" ${currentPage === 1 ? 'disabled' : ''}>上一页</button>
            <span>第 ${currentPage} / ${totalPages} 页</span>
            <button class="btn-link" data-page="${currentPage + 1}" ${currentPage === totalPages ? 'disabled' : ''}>下一页</button>
        </div>
    ` : '';

    // Bind click events to member cards
    container.querySelectorAll('[data-member-id]').forEach(card => {
        card.addEventListener('click', () => {
            const memberId = card.getAttribute('data-member-id');
            window.location.href = `member.html?id=${encodeURIComponent(memberId)}`;
        });
    });

    // Bind pagination button events
    pagination.querySelectorAll('button[data-page]').forEach(button => {
        button.addEventListener('click', () => {
            const target = Number(button.getAttribute('data-page'));
            if (!Number.isNaN(target) && target >= 1 && target <= totalPages) {
                renderMembersList(members, target, pageSize);
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });
    });
}
