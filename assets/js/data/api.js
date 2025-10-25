/**
 * GreenLink 青链 - 数据访问 API
 */

import {
    STORAGE_KEYS,
    PROJECT_METADATA_OVERRIDES,
    MEMBER_METADATA_OVERRIDES,
    USER_METADATA_OVERRIDES,
    PROJECT_STATUSES,
    PROJECT_VISIBILITY,
    MEMBERSHIP_ROLES,
    MEMBERSHIP_STATUS
} from '../config/constants.js';
import { readStorage, writeStorage, removeStorage, bootstrapStorage } from './storage.js';

function normalizeUserRecord(user = {}) {
    const normalized = { ...user };

    const adminRaw = normalized.if_admin ?? normalized.isAdmin ?? normalized.admin ?? normalized.is_admin ?? 0;
    const adminNumber = Number(adminRaw);
    normalized.isAdmin = Number.isNaN(adminNumber) ? 0 : (adminNumber !== 0 ? 1 : 0);
    normalized.if_admin = normalized.isAdmin;

    normalized.organization = normalized.organization || normalized.school || '未填写组织';
    if (!normalized.school && normalized.organization && normalized.organization !== '未填写组织') {
        normalized.school = normalized.organization;
    }

    normalized.grade = normalized.grade || '';
    normalized.projects = Array.isArray(normalized.projects) ? normalized.projects : [];
    normalized.honors = Array.isArray(normalized.honors) ? normalized.honors : [];
    normalized.preferredRoles = normalized.preferredRoles || null;
    normalized.availability = normalized.availability || '';
    normalized.bio = normalized.bio || '';
    normalized.avatar = normalized.avatar || '';
    normalized.field = normalized.field || '';
    normalized.email = normalized.email || '';
    normalized.name = normalized.name || '';
    normalized.password = normalized.password || '';

    return normalized;
}

// ========================================
// Projects API
// ========================================

export function getAllProjects() {
    return readStorage(STORAGE_KEYS.PROJECTS, []);
}

export function setAllProjects(projects) {
    writeStorage(STORAGE_KEYS.PROJECTS, projects);
}

export function getProjectById(projectId) {
    return getAllProjects().find(project => project.id === projectId) || null;
}

export async function addProject(projectPayload) {
    // Create project on server and sync to local storage
    try {
        const res = await fetch('/api/projects', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(projectPayload)
        });
        const payload = await res.json();
        if (res.ok && payload.ok && payload.project) {
            if (!payload.project.ownerIds || !payload.project.ownerIds.length) {
                const fallbackOwnerIds = Array.isArray(projectPayload.ownerIds)
                    ? projectPayload.ownerIds
                    : (projectPayload.ownerId ? [projectPayload.ownerId] : []);
                payload.project.ownerIds = fallbackOwnerIds;
            }
            if (!payload.project.ownerId && payload.project.ownerIds?.length) {
                payload.project.ownerId = payload.project.ownerIds[0];
            }
            if (!payload.project.members?.length) {
                payload.project.members = Array.isArray(projectPayload.members) && projectPayload.members.length
                    ? projectPayload.members
                    : [...new Set([...(payload.project.ownerIds || []), projectPayload.ownerId].filter(Boolean))];
            }
            const projects = getAllProjects();
            projects.unshift(payload.project);
            setAllProjects(projects);
            // sync memberships if any
            if (payload.project.ownerIds && payload.project.ownerIds.length) {
                payload.project.ownerIds.forEach(ownerId => {
                    const membershipId = `mship-${payload.project.id}-${ownerId}`;
                    const existing = getMembershipById(membershipId);
                    const ownerMembership = {
                        id: membershipId,
                        projectId: payload.project.id,
                        memberId: ownerId,
                        role: MEMBERSHIP_ROLES.OWNER,
                        responsibility: '项目负责人',
                        joinedAt: new Date().toISOString().slice(0, 10),
                        status: MEMBERSHIP_STATUS.ACTIVE
                    };
                    if (!existing) upsertMembership(ownerMembership);
                });
            }
            syncMembershipLinks(payload.project.id);
            return payload.project;
        }
        throw new Error(payload.error || '创建项目失败');
    } catch (err) {
        console.error('addProject failed', err);
        throw err;
    }
}

export function updateProject(projectId, updates) {
    // Update on server then sync
    return fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
    }).then(res => res.json()).then(payload => {
        if (!payload.ok) throw new Error(payload.error || 'update failed');
        const projects = getAllProjects();
        const index = projects.findIndex(project => project.id === projectId);
        if (index >= 0) {
            projects[index] = { ...projects[index], ...payload.project };
            setAllProjects(projects);
        }
        return payload.project;
    });
}

export function deleteProject(projectId) {
    // Delete on server then sync local
    return fetch(`/api/projects/${encodeURIComponent(projectId)}`, { method: 'DELETE' })
        .then(res => res.json())
        .then(payload => {
            if (!payload.ok) throw new Error(payload.error || 'delete failed');
            const projects = getAllProjects();
            const filtered = projects.filter(p => p.id !== projectId);
            setAllProjects(filtered);

            // clean memberships locally
            const memberships = getProjectMemberships(projectId, { includeInvited: true });
            memberships.forEach(item => removeMembershipById(item.id));

            const affectedMemberIds = Array.from(new Set(memberships.map(item => item.memberId)));
            affectedMemberIds.forEach(memberId => {
                const member = getMemberById(memberId);
                if (!member) return;
                const updatedProjects = (member.projects || []).filter(id => id !== projectId);
                upsertMember({ ...member, projects: updatedProjects });
            });
            return true;
        });
}

// ========================================
// Members API
// ========================================

export function getAllMembers() {
    return readStorage(STORAGE_KEYS.MEMBERS, []);
}

export function setAllMembers(members) {
    writeStorage(STORAGE_KEYS.MEMBERS, members);
}

export function getMemberById(memberId) {
    return getAllMembers().find(member => member.id === memberId) || null;
}

export function upsertMember(memberPayload) {
    const members = getAllMembers();
    const index = members.findIndex(member => member.id === memberPayload.id);
    if (index >= 0) {
        members[index] = { ...members[index], ...memberPayload };
    } else {
        members.push(memberPayload);
    }
    setAllMembers(members);
}

// ========================================
// Memberships API
// ========================================

export function getAllMemberships() {
    return readStorage(STORAGE_KEYS.PROJECT_MEMBERSHIPS, []);
}

export function setAllMemberships(memberships) {
    writeStorage(STORAGE_KEYS.PROJECT_MEMBERSHIPS, memberships);
}

export function getMembershipById(membershipId) {
    return getAllMemberships().find(item => item.id === membershipId) || null;
}

export function getProjectMemberships(projectId, { includeInvited = false } = {}) {
    return getAllMemberships().filter(item =>
        item.projectId === projectId &&
        (includeInvited || item.status !== MEMBERSHIP_STATUS.INVITED)
    );
}

export function getMemberMemberships(memberId, { includeInvited = false } = {}) {
    return getAllMemberships().filter(item =>
        item.memberId === memberId &&
        (includeInvited || item.status !== MEMBERSHIP_STATUS.INVITED)
    );
}

export function upsertMembership(membershipPayload) {
    const memberships = getAllMemberships();
    const index = memberships.findIndex(item => item.id === membershipPayload.id);
    if (index >= 0) {
        memberships[index] = { ...memberships[index], ...membershipPayload };
    } else {
        memberships.push(membershipPayload);
    }
    setAllMemberships(memberships);
    if (membershipPayload.projectId) {
        syncMembershipLinks(membershipPayload.projectId);
    }
    return membershipPayload;
}

export function removeMembershipById(membershipId) {
    const memberships = getAllMemberships();
    const target = memberships.find(item => item.id === membershipId);
    const filtered = memberships.filter(item => item.id !== membershipId);
    setAllMemberships(filtered);
    if (target?.projectId) {
        syncMembershipLinks(target.projectId);
    }
}

export function removeMembership(projectId, memberId) {
    const memberships = getAllMemberships();
    const filtered = memberships.filter(item =>
        !(item.projectId === projectId && item.memberId === memberId)
    );
    setAllMemberships(filtered);
    syncMembershipLinks(projectId);
}

export function syncMembershipLinks(projectId) {
    const project = getProjectById(projectId);
    if (!project) return;

    const previousMembers = new Set(project.members || []);
    const memberships = getProjectMemberships(projectId);
    const memberSet = new Set(memberships.map(item => item.memberId));
    const memberIds = Array.from(memberSet);
    const removedMemberIds = Array.from(previousMembers).filter(id => !memberSet.has(id));
    const users = getAllUsers();
    const userMap = new Map(users.map(user => [user.id, user]));

    updateProject(projectId, {
        members: memberIds,
        updatedAt: new Date().toISOString().slice(0, 10)
    });

    memberIds.forEach(memberId => {
        const member = getMemberById(memberId);
        if (member) {
            const memberProjects = new Set(member.projects || []);
            if (!memberProjects.has(projectId)) {
                memberProjects.add(projectId);
                upsertMember({ ...member, projects: Array.from(memberProjects) });
            }
        }

        const userRecord = userMap.get(memberId);
        if (userRecord) {
            const userProjects = Array.from(new Set([...(userRecord.projects || []), projectId]));
            updateUser(memberId, { projects: userProjects });
            userMap.set(memberId, { ...userRecord, projects: userProjects });
        }
    });

    removedMemberIds.forEach(memberId => {
        const member = getMemberById(memberId);
        if (member) {
            const updatedProjects = (member.projects || []).filter(id => id !== projectId);
            upsertMember({ ...member, projects: updatedProjects });
        }

        const userRecord = userMap.get(memberId);
        if (userRecord) {
            const updatedProjects = (userRecord.projects || []).filter(id => id !== projectId);
            updateUser(memberId, { projects: updatedProjects });
            userMap.set(memberId, { ...userRecord, projects: updatedProjects });
        }
    });
}

// ========================================
// Users API
// ========================================

export function getAllUsers() {
    return readStorage(STORAGE_KEYS.USERS, []);
}

export function setAllUsers(users) {
    const normalized = Array.isArray(users) ? users.map(normalizeUserRecord) : [];
    writeStorage(STORAGE_KEYS.USERS, normalized);
    return normalized;
}

export function getCurrentUserId() {
    return readStorage(STORAGE_KEYS.CURRENT_USER, null);
}

export function setCurrentUserId(userId) {
    if (userId) {
        writeStorage(STORAGE_KEYS.CURRENT_USER, userId);
    } else {
        removeStorage(STORAGE_KEYS.CURRENT_USER);
    }
}

export function getCurrentUser() {
    const currentId = getCurrentUserId();
    if (!currentId) return null;
    return getAllUsers().find(user => user.id === currentId) || null;
}

export function isLoggedIn() {
    return Boolean(getCurrentUser());
}

export function updateUser(userId, updates) {
    const users = getAllUsers();
    const index = users.findIndex(user => user.id === userId);
    if (index === -1) return null;
    const merged = normalizeUserRecord({ ...users[index], ...updates });
    users[index] = merged;
    setAllUsers(users);
    return merged;
}

export async function deleteUser(userId) {
    const res = await fetch(`/api/user/${encodeURIComponent(userId)}`, { method: 'DELETE' });
    const payload = await res.json().catch(() => ({ ok: false }));
    if (!res.ok || !payload.ok) {
        throw new Error(payload.error || '删除用户失败');
    }

    const remainingUsers = getAllUsers().filter(user => user.id !== userId);
    setAllUsers(remainingUsers);

    const remainingMembers = getAllMembers().filter(member => member.id !== userId);
    setAllMembers(remainingMembers);

    const remainingMemberships = getAllMemberships().filter(item => item.memberId !== userId);
    setAllMemberships(remainingMemberships);

    const updatedProjects = getAllProjects().map(project => {
        const hadMember = (project.members || []).includes(userId);
        const hadOwner = (project.ownerIds || []).includes(userId) || project.ownerId === userId;
        if (!hadMember && !hadOwner) return project;

        const nextMembers = (project.members || []).filter(id => id !== userId);
        const nextOwnerIds = (project.ownerIds || []).filter(id => id !== userId);
        const nextOwnerId = nextOwnerIds.length ? nextOwnerIds[0] : (project.ownerId === userId ? null : project.ownerId);
        return {
            ...project,
            members: nextMembers,
            ownerIds: nextOwnerIds,
            ownerId: nextOwnerId
        };
    });
    setAllProjects(updatedProjects);

    return true;
}

export function syncMemberWithUser(user) {
    if (!user) return;

    const memberships = getMemberMemberships(user.id);
    const membershipProjects = Array.from(new Set(memberships.map(item => item.projectId)));
    const override = MEMBER_METADATA_OVERRIDES[user.id] || {};

    const memberPayload = {
        id: user.id,
        name: user.name,
        field: user.field,
        email: user.email,
        bio: user.bio || '',
        avatar: user.avatar || '',
        honors: user.honors || [],
        projects: Array.from(new Set([...(user.projects || []), ...membershipProjects])),
        interests: user.interests || [],
        organization: user.organization || user.school || override.organization || '未填写组织',
        grade: user.grade || override.grade || '',
        profileVisibility: user.profileVisibility || override.profileVisibility || PROJECT_VISIBILITY.CAMPUS,
        preferredRoles: user.preferredRoles || override.preferredRoles || null,
        availability: user.availability || override.availability || ''
    };

    const existing = getMemberById(user.id);
    if (existing) {
        memberPayload.projects = existing.projects && existing.projects.length ? existing.projects : memberPayload.projects;
        memberPayload.interests = existing.interests || memberPayload.interests;
        memberPayload.honors = existing.honors?.length ? existing.honors : memberPayload.honors;
        if (!memberPayload.bio && existing.bio) {
            memberPayload.bio = existing.bio;
        }
        memberPayload.avatar = existing.avatar || memberPayload.avatar;
        const shouldKeepOrg = existing.organization && existing.organization !== '未填写组织';
        memberPayload.organization = shouldKeepOrg ? existing.organization : memberPayload.organization;
        memberPayload.grade = existing.grade || memberPayload.grade;
        memberPayload.profileVisibility = existing.profileVisibility || memberPayload.profileVisibility;
        memberPayload.preferredRoles = existing.preferredRoles || memberPayload.preferredRoles;
        memberPayload.availability = existing.availability || memberPayload.availability;
        memberPayload.collaborationTags = existing.collaborationTags || override.collaborationTags || [];
    } else if (override.collaborationTags) {
        memberPayload.collaborationTags = override.collaborationTags;
    }

    if (!memberPayload.organization) {
        memberPayload.organization = '未填写组织';
    }

    upsertMember(memberPayload);
}

export function ingestServerUser(userPayload) {
    if (!userPayload) return null;
    const normalized = normalizeUserRecord(userPayload);
    const users = getAllUsers();
    const index = users.findIndex(item => item.id === normalized.id);
    if (index >= 0) {
        users[index] = { ...users[index], ...normalized };
    } else {
        users.push(normalized);
    }
    setAllUsers(users);
    syncMemberWithUser(normalized);
    return normalized;
}

// ========================================
// 数据升级与迁移
// ========================================

export function ensureDataUpgraded() {
    const projects = getAllProjects();
    const members = getAllMembers();
    const users = getAllUsers();
    let memberships = readStorage(STORAGE_KEYS.PROJECT_MEMBERSHIPS, []);

    const ensureArray = (value) => Array.isArray(value) ? value : [];
    const unique = (arr) => Array.from(new Set(arr));
    const arraysEqual = (a, b) => {
        if (!Array.isArray(a) || !Array.isArray(b)) return false;
        if (a.length !== b.length) return false;
        const sortedA = [...a].sort();
        const sortedB = [...b].sort();
        return sortedA.every((val, index) => val === sortedB[index]);
    };
    const assignIfMissing = (target, key, value) => {
        if (value === undefined || value === null) return false;
        const current = target[key];
        if (current === undefined || current === null || current === '') {
            target[key] = value;
            return true;
        }
        return false;
    };

    // 确保 memberships 存在
    if (!Array.isArray(memberships) || !memberships.length) {
        memberships = buildDefaultMembershipsFromProjects(projects);
        writeStorage(STORAGE_KEYS.PROJECT_MEMBERSHIPS, memberships);
    }

    const membershipByProject = memberships.reduce((acc, membership) => {
        if (!membership || !membership.projectId) return acc;
        if (!acc[membership.projectId]) acc[membership.projectId] = [];
        acc[membership.projectId].push(membership);
        return acc;
    }, {});

    const membershipByMember = memberships.reduce((acc, membership) => {
        if (!membership || !membership.memberId) return acc;
        if (!acc[membership.memberId]) acc[membership.memberId] = [];
        acc[membership.memberId].push(membership);
        return acc;
    }, {});

    // 升级项目数据
    let projectsUpdated = false;
    const upgradedProjects = projects.map(project => {
        const override = PROJECT_METADATA_OVERRIDES[project.id] || {};
        const nextProject = { ...project };

        if (assignIfMissing(nextProject, 'status', override.status || PROJECT_STATUSES.DRAFT)) projectsUpdated = true;
        if (assignIfMissing(nextProject, 'visibility', override.visibility || PROJECT_VISIBILITY.CAMPUS)) projectsUpdated = true;

        const ownerMember = members.find(member => member.id === project.ownerId);
        const ownerUser = users.find(user => user.id === project.ownerId);
        const fallbackOrg = override.organization || ownerMember?.organization || ownerUser?.organization || '未填写组织';
        if (assignIfMissing(nextProject, 'organization', fallbackOrg)) projectsUpdated = true;

        if (override.focusAreas && !nextProject.focusAreas) {
            nextProject.focusAreas = override.focusAreas;
            projectsUpdated = true;
        }
        if (override.visibilityNote && !nextProject.visibilityNote) {
            nextProject.visibilityNote = override.visibilityNote;
            projectsUpdated = true;
        }

        const activeMembers = ensureArray(membershipByProject[project.id])
            .filter(item => item.status !== MEMBERSHIP_STATUS.INVITED)
            .map(item => item.memberId);
        const deduped = unique(activeMembers);
        if (deduped.length && !arraysEqual(deduped, unique(project.members || []))) {
            nextProject.members = deduped;
            projectsUpdated = true;
        }

        return nextProject;
    });
    if (projectsUpdated) {
        setAllProjects(upgradedProjects);
    }

    // 升级成员数据
    let membersUpdated = false;
    const upgradedMembers = members.map(member => {
        const override = MEMBER_METADATA_OVERRIDES[member.id] || MEMBER_METADATA_OVERRIDES['demo-user'];
        const nextMember = { ...member };

        if (assignIfMissing(nextMember, 'organization', override?.organization || '未填写组织')) membersUpdated = true;
    if (assignIfMissing(nextMember, 'grade', '')) membersUpdated = true;
        if (assignIfMissing(nextMember, 'profileVisibility', override?.profileVisibility || PROJECT_VISIBILITY.CAMPUS)) membersUpdated = true;
        if (!nextMember.preferredRoles && override?.preferredRoles) {
            nextMember.preferredRoles = override.preferredRoles;
            membersUpdated = true;
        }
        if (!nextMember.availability && override?.availability) {
            nextMember.availability = override.availability;
            membersUpdated = true;
        }
        if (!nextMember.collaborationTags && override?.collaborationTags) {
            nextMember.collaborationTags = override.collaborationTags;
            membersUpdated = true;
        }

        const relatedProjects = ensureArray(membershipByMember[member.id])
            .filter(item => item.status !== MEMBERSHIP_STATUS.INVITED)
            .map(item => item.projectId);
        const uniqueProjects = unique(relatedProjects);
        if (uniqueProjects.length && !arraysEqual(uniqueProjects, unique(member.projects || []))) {
            nextMember.projects = uniqueProjects;
            membersUpdated = true;
        }

        return nextMember;
    });
    if (membersUpdated) {
        setAllMembers(upgradedMembers);
    }

    // 升级用户数据
    let usersUpdated = false;
    const upgradedUsers = users.map(user => {
        const override = USER_METADATA_OVERRIDES[user.id] || MEMBER_METADATA_OVERRIDES[user.id] || {};
        const nextUser = { ...user };

        if (assignIfMissing(nextUser, 'organization', override.organization || '未填写组织')) usersUpdated = true;
    if (assignIfMissing(nextUser, 'grade', '')) usersUpdated = true;
        if (!nextUser.profileVisibility && override.profileVisibility) {
            nextUser.profileVisibility = override.profileVisibility;
            usersUpdated = true;
        }
        if (!nextUser.preferredRoles && override.preferredRoles) {
            nextUser.preferredRoles = override.preferredRoles;
            usersUpdated = true;
        }
        if (!nextUser.availability && override.availability) {
            nextUser.availability = override.availability;
            usersUpdated = true;
        }

        const relatedProjects = ensureArray(membershipByMember[user.id])
            .filter(item => item.status !== MEMBERSHIP_STATUS.INVITED)
            .map(item => item.projectId);
        const uniqueProjects = unique(relatedProjects);
        if (uniqueProjects.length && !arraysEqual(uniqueProjects, unique(user.projects || []))) {
            nextUser.projects = uniqueProjects;
            usersUpdated = true;
        }

        return nextUser;
    });
    if (usersUpdated) {
        setAllUsers(upgradedUsers);
    }
}

function buildDefaultMembershipsFromProjects(projects = []) {
    const today = new Date().toISOString().slice(0, 10);
    return projects.flatMap(project => {
        const uniqueMembers = Array.from(new Set([project.ownerId, ...(project.members || [])]));
        return uniqueMembers.map(memberId => {
            const role = memberId === project.ownerId ? MEMBERSHIP_ROLES.OWNER : MEMBERSHIP_ROLES.COLLABORATOR;
            return {
                id: `mship-${project.id}-${memberId}`,
                projectId: project.id,
                memberId,
                role,
                responsibility: role === MEMBERSHIP_ROLES.OWNER ? '项目负责人' : '项目协作者',
                joinedAt: project.timeline?.[0]?.date || project.updatedAt || today,
                status: MEMBERSHIP_STATUS.ACTIVE
            };
        });
    });
}

// ========================================
// 初始化入口
// ========================================

export function initializeData() {
    bootstrapStorage();
    // Attempt to fetch authoritative users from backend and overwrite local USERS storage
    // This keeps frontend in sync with server-side persisted users (user.xlsx).
    try {
        const fetchUsers = fetch('/api/users')
            .then(res => res.json())
            .then(payload => {
                if (payload && payload.ok && Array.isArray(payload.users) && payload.users.length) {
                    const normalized = setAllUsers(payload.users);
                    normalized.forEach(u => {
                        try { syncMemberWithUser(u); } catch (e) { console.warn('syncMemberWithUser failed for', u.id, e); }
                    });
                }
                return true;
            })
            .catch(err => {
                console.warn('Failed to fetch users from backend, falling back to local defaults', err);
                return false;
            });

        const fetchProjects = fetch('/api/projects')
            .then(res => res.json())
            .then(payload => {
                if (payload && payload.ok && Array.isArray(payload.projects)) {
                    // map server project rows to frontend project shape
                    const mapped = payload.projects.map(p => ({
                        id: p.id,
                        title: String(p.title || ''),
                        summary: String(p.summary || ''),
                        description: String(p.description || ''),
                        category: String(p.category || ''),
                        tags: p.tags || [],
                        progress: Number(p.progress) || 0,
                        cover: String(p.cover || ''),
                        status: String(p.status || ''),
                        visibility: String(p.visibility || ''),
                        organization: String(p.organization || ''),
                        ownerId: (p.ownerIds && p.ownerIds[0]) || null,
                        ownerIds: p.ownerIds || [],
                        members: p.members || [],
                        contact: String(p.contact || ''),
                        timeline: p.timeline || [],
                        updatedAt: String(p.updatedAt || '')
                    }));
                    writeStorage(STORAGE_KEYS.PROJECTS, mapped);
                }
                return true;
            })
            .catch(err => {
                console.warn('Failed to fetch projects from backend', err);
                return false;
            });

        return Promise.all([fetchUsers, fetchProjects]).then(() => {
            ensureDataUpgraded();
            return true;
        }).catch(() => {
            ensureDataUpgraded();
            return false;
        });
    } catch (e) {
        ensureDataUpgraded();
        return Promise.resolve(false);
    }
}
