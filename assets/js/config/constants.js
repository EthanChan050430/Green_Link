/**
 * GreenLink 青链 - 常量与配置
 */

// ========================================
// Storage Keys
// ========================================

export const STORAGE_KEYS = {
    PROJECTS: 'greenlink_projects',
    MEMBERS: 'greenlink_members',
    USERS: 'greenlink_users',
    PROJECT_MEMBERSHIPS: 'greenlink_project_memberships',
    CURRENT_USER: 'greenlink_current_user'
};

// ========================================
// Project Statuses
// ========================================

export const PROJECT_STATUSES = {
    DRAFT: 'draft',
    ONGOING: 'ongoing',
    COMPLETED: 'completed',
    ARCHIVED: 'archived'
};

export const PROJECT_STATUS_LABELS = {
    [PROJECT_STATUSES.DRAFT]: '草稿',
    [PROJECT_STATUSES.ONGOING]: '进行中',
    [PROJECT_STATUSES.COMPLETED]: '已完成',
    [PROJECT_STATUSES.ARCHIVED]: '已归档'
};

// ========================================
// Project Visibility
// ========================================

export const PROJECT_VISIBILITY = {
    PRIVATE: 'private',
    CAMPUS: 'campus',
    PUBLIC: 'public'
};

export const PROJECT_VISIBILITY_LABELS = {
    [PROJECT_VISIBILITY.PRIVATE]: '仅团队',
    [PROJECT_VISIBILITY.CAMPUS]: '校内可见',
    [PROJECT_VISIBILITY.PUBLIC]: '公开'
};

// ========================================
// Membership Roles
// ========================================

export const MEMBERSHIP_ROLES = {
    OWNER: 'owner',
    CO_OWNER: 'co_owner',
    COLLABORATOR: 'collaborator',
    MENTOR: 'mentor'
};

export const MEMBERSHIP_ROLE_LABELS = {
    [MEMBERSHIP_ROLES.OWNER]: '负责人',
    [MEMBERSHIP_ROLES.CO_OWNER]: '核心成员',
    [MEMBERSHIP_ROLES.COLLABORATOR]: '协作者',
    [MEMBERSHIP_ROLES.MENTOR]: '导师'
};

// ========================================
// Membership Status
// ========================================

export const MEMBERSHIP_STATUS = {
    ACTIVE: 'active',
    INVITED: 'invited',
    PENDING: 'pending'
};

export const MEMBERSHIP_STATUS_LABELS = {
    [MEMBERSHIP_STATUS.ACTIVE]: '已加入',
    [MEMBERSHIP_STATUS.INVITED]: '已邀请',
    [MEMBERSHIP_STATUS.PENDING]: '待确认'
};

// ========================================
// Organization Options
// ========================================

export const ORGANIZATION_OPTIONS = [
    '澳门城市大学',
    '北京理工大学',
    '清华大学',
    '北京大学',
    '上海交通大学',
    '浙江大学',
    '华中科技大学',
    '其他'
];

export const MEMBER_GRADE_OPTIONS = [
    '大一',
    '大二',
    '大三',
    '大四',
    '研1',
    '研2',
    '研3',
    '博士生',
    '指导老师'
];

// ========================================
// Project Metadata Overrides
// ========================================

export const PROJECT_METADATA_OVERRIDES = {
    'proj-1': {
        status: PROJECT_STATUSES.ONGOING,
        visibility: PROJECT_VISIBILITY.CAMPUS,
        organization: '北京理工大学',
        focusAreas: ['宠物健康', 'AI 诊断'],
        visibilityNote: '校内试点阶段，仅向本校成员展示'
    },
    'proj-2': {
        status: PROJECT_STATUSES.ONGOING,
        visibility: PROJECT_VISIBILITY.CAMPUS,
        organization: '清华大学',
        focusAreas: ['VR 教学', '人机交互']
    },
    'proj-3': {
        status: PROJECT_STATUSES.DRAFT,
        visibility: PROJECT_VISIBILITY.CAMPUS,
        organization: '北京大学',
        focusAreas: ['校园服务', 'AR 导览'],
        visibilityNote: '正在收集内测反馈，暂不公开'
    },
    'proj-4': {
        status: PROJECT_STATUSES.COMPLETED,
        visibility: PROJECT_VISIBILITY.PUBLIC,
        organization: '上海交通大学',
        focusAreas: ['区块链', '数字凭证'],
        visibilityNote: '已完成试点，公开展示成果'
    },
    'proj-5': {
        status: PROJECT_STATUSES.ONGOING,
        visibility: PROJECT_VISIBILITY.PUBLIC,
        organization: '清华大学',
        focusAreas: ['文献推荐', '科研效率']
    },
    'proj-6': {
        status: PROJECT_STATUSES.ONGOING,
        visibility: PROJECT_VISIBILITY.CAMPUS,
        organization: '澳门城市大学',
        focusAreas: ['碳排放', '物联网']
    }
};

// ========================================
// Member Metadata Overrides
// ========================================

export const MEMBER_METADATA_OVERRIDES = {
    'demo-user': {
        organization: '澳门城市大学',
        profileVisibility: PROJECT_VISIBILITY.CAMPUS,
        preferredRoles: [MEMBERSHIP_ROLES.COLLABORATOR],
        availability: '体验账号，可模拟项目协作'
    }
};

// ========================================
// User Metadata Overrides
// ========================================

export const USER_METADATA_OVERRIDES = {
    'demo-user': {
        organization: '澳门城市大学',
        preferredRoles: [MEMBERSHIP_ROLES.COLLABORATOR],
        availability: '体验账号，可模拟项目协作'
    }
};

// ========================================
// Default Projects Data
// ========================================

export const DEFAULT_PROJECTS = [
    // Removed default projects to ensure UI only displays submitted projects from server
];

// ========================================
// Default Members Data
// ========================================

export const DEFAULT_MEMBERS = [
    
];

// ========================================
// Default Users Data
// ========================================

export const DEFAULT_USERS = [
    {
        id: 'demo-user',
        name: 'GreenLink Demo',
        email: 'demo@greenlink.com',
        password: 'GreenLink123',
        field: '产品设计 / 协作管理',
        bio: '示例账户，可用于快速体验"我的"页面的项目创建与简历编辑功能。',
        avatar: '',
        organization: '澳门城市大学',
    grade: '指导老师',
        profileVisibility: PROJECT_VISIBILITY.CAMPUS,
        preferredRoles: [MEMBERSHIP_ROLES.COLLABORATOR],
        availability: '可提供数据分析支持',
        honors: [],
        projects: []
    }
];
