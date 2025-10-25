/**
 * 绿链智灵 - 对话页面逻辑
 */

import { getAllProjects, getCurrentUser } from '../data/api.js';

let conversation = [];
let projectsCache = [];
let streamingAssistantMessage = null;

const TEXT_DECODER = new TextDecoder();

function setStatus(message) {
    const statusEl = document.getElementById('zhiling-status');
    if (!statusEl) return;
    if (message) {
        statusEl.textContent = message;
        statusEl.classList.add('thinking');
    } else {
        statusEl.textContent = '';
        statusEl.classList.remove('thinking');
    }
}

function formatText(content) {
    if (!content) return '';

    // 转义HTML字符
    content = content
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    // 标题 (支持1-6级)
    content = content.replace(/^###### (.*$)/gm, '<h6>$1</h6>');
    content = content.replace(/^##### (.*$)/gm, '<h5>$1</h5>');
    content = content.replace(/^#### (.*$)/gm, '<h4>$1</h4>');
    content = content.replace(/^### (.*$)/gm, '<h3>$1</h3>');
    content = content.replace(/^## (.*$)/gm, '<h2>$1</h2>');
    content = content.replace(/^# (.*$)/gm, '<h1>$1</h1>');

    // 粗体和斜体
    content = content.replace(/\*\*\*(.*?)\*\*\*/g, '<strong><em>$1</em></strong>');
    content = content.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
    content = content.replace(/\*(.*?)\*/g, '<em>$1</em>');
    content = content.replace(/_(.*?)_/g, '<em>$1</em>');

    // 删除线
    content = content.replace(/~~(.*?)~~/g, '<del>$1</del>');

    // 行内代码
    content = content.replace(/`([^`\n]+)`/g, '<code>$1</code>');

    // 代码块 (支持语言标识)
    content = content.replace(/```(\w+)?\n?([\s\S]*?)```/g, (match, lang, code) => {
        const language = lang ? ` class="language-${lang}"` : '';
        return `<pre><code${language}>${code.trim()}</code></pre>`;
    });

    // 链接 [text](url)
    content = content.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

    // 自动链接
    content = content.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');

    // 无序列表
    content = content.replace(/^\* (.*$)/gm, '<li>$1</li>');
    content = content.replace(/^- (.*$)/gm, '<li>$1</li>');
    content = content.replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>');

    // 有序列表
    content = content.replace(/^\d+\. (.*$)/gm, '<li>$1</li>');
    content = content.replace(/(<li>.*<\/li>\n?)+/g, (match) => {
        if (match.includes('<ul>')) return match;
        return '<ol>' + match + '</ol>';
    });

    // 引用块
    content = content.replace(/^> (.*$)/gm, '<blockquote>$1</blockquote>');
    content = content.replace(/(<blockquote>.*<\/blockquote>\n?)+/g, '<blockquote>$&</blockquote>');

    // 表格 (简化版)
    content = content.replace(/^\|(.+)\|$/gm, (match) => {
        const cells = match.slice(1, -1).split('|').map(cell => `<td>${cell.trim()}</td>`).join('');
        return `<tr>${cells}</tr>`;
    });
    content = content.replace(/(<tr>.*<\/tr>\n?)+/g, '<table><tbody>$&</tbody></table>');

    // 分割线
    content = content.replace(/^---+$/gm, '<hr>');

    // 换行处理
    content = content.replace(/\n\n/g, '</p><p>');
    content = content.replace(/\n/g, '<br>');

    // 清理空的段落
    content = content.replace(/<p><\/p>/g, '');
    content = content.replace(/^(<br>)+/, '');
    content = content.replace(/(<br>)+$/, '');

    // 如果内容以段落标签开头，确保正确闭合
    if (!content.startsWith('<')) {
        content = '<p>' + content + '</p>';
    }

    return content;
}

function appendMessage(role, content, { isStreaming = false } = {}) {
    const container = document.getElementById('zhiling-messages');
    if (!container) return null;

    const wrapper = document.createElement('div');
    wrapper.className = `zhiling-message zhiling-message-${role}`;

    const avatar = document.createElement('div');
    avatar.className = 'zhiling-avatar';
    if (role === 'user') {
        // 用户头像使用图片
        const img = document.createElement('img');
        img.src = '../../images/me.jpg';
        img.alt = '用户';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.borderRadius = '50%';
        img.style.objectFit = 'cover';
        avatar.appendChild(img);
    } else {
        // 智灵头像使用图片
        const img = document.createElement('img');
        img.src = '../../images/assistant.png';
        img.alt = '智灵';
        img.style.width = '100%';
        img.style.height = '100%';
        img.style.borderRadius = '50%';
        img.style.objectFit = 'cover';
        avatar.appendChild(img);
    }

    const bubble = document.createElement('div');
    bubble.className = 'zhiling-bubble';

    if (isStreaming) {
        // 创建一个占位 p > span，用于逐字符追加纯文本（避免每次 innerHTML 重新解析）
        const p = document.createElement('p');
        const span = document.createElement('span');
        span.className = 'streaming-content';
        // 使用 textContent 追加，避免 html 注入
        span.textContent = '';
        p.appendChild(span);
        bubble.appendChild(p);
    } else {
        bubble.innerHTML = content ? `<p>${formatText(content)}</p>` : '<p></p>';
    }

    wrapper.appendChild(avatar);
    wrapper.appendChild(bubble);
    container.appendChild(wrapper);
    container.scrollTop = container.scrollHeight;

    if (isStreaming) {
        const span = bubble.querySelector('.streaming-content');
        streamingAssistantMessage = { wrapper, bubble, content: '', node: span };
    }

    return { wrapper, bubble };
}

function updateStreamingContent(delta) {
    if (!streamingAssistantMessage) return;
    streamingAssistantMessage.content += delta;
    // 逐字符追加到文本节点，避免每次 innerHTML 解析造成的延迟
    if (streamingAssistantMessage.node) {
        // 将 delta 当作纯文本追加（delta 可能是多个字符）
        streamingAssistantMessage.node.textContent += delta;
    } else {
        // Fallback: 用原方式更新
        streamingAssistantMessage.bubble.innerHTML = `<p>${formatText(streamingAssistantMessage.content)}</p>`;
    }
    const container = document.getElementById('zhiling-messages');
    if (container) {
        container.scrollTop = container.scrollHeight;
    }
}

function closeStreamingMessage(finalContent) {
    if (!streamingAssistantMessage) return;
    streamingAssistantMessage.content = finalContent;
    // 最终将内容渲染为支持 Markdown 的 HTML
    streamingAssistantMessage.bubble.innerHTML = `<p>${formatText(finalContent)}</p>`;
    streamingAssistantMessage = null;
}

function populateProjects(selectEl) {
    projectsCache = getAllProjects();
    if (!Array.isArray(projectsCache)) {
        projectsCache = [];
    }
    projectsCache.forEach(project => {
        const option = document.createElement('option');
        option.value = project.id;
        option.textContent = project.title || project.id;
        selectEl.appendChild(option);
    });
}

function updateProjectSummary(projectId) {
    // 不再需要更新sidebar的summary
    return;
}

function resetForm(formEl, inputEl) {
    if (inputEl) {
        inputEl.value = '';
        inputEl.focus();
    }
}

function toggleStreamingState(isStreaming) {
    const sendStopBtn = document.getElementById('zhiling-send-stop');
    const inputEl = document.getElementById('zhiling-input');
    if (sendStopBtn) {
        sendStopBtn.innerHTML = isStreaming ? '⏹️' : '<img src="images/send.png" style="width: 15px;">';
        // 当正在生成时增加一个 data-state 属性，方便样式或 aria 管理
        if (isStreaming) {
            sendStopBtn.setAttribute('data-streaming', '1');
        } else {
            sendStopBtn.removeAttribute('data-streaming');
        }
        sendStopBtn.disabled = false;
    }
    if (inputEl) inputEl.disabled = isStreaming;
}

function appendSearchReferences(searchResults) {
    const container = document.getElementById('zhiling-messages');
    if (!container || !searchResults || !searchResults.length) return;

    const referencesDiv = document.createElement('div');
    referencesDiv.className = 'zhiling-references';

    const title = document.createElement('div');
    title.className = 'references-title';
    title.textContent = '参考来源：';
    referencesDiv.appendChild(title);

    const list = document.createElement('ul');
    list.className = 'references-list';

    searchResults.forEach((result, index) => {
        if (index >= 3) return; // 只显示前3个

        const item = document.createElement('li');
        item.className = 'reference-item';

        const link = document.createElement('a');
        link.href = result.url || result.link || '#';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.textContent = result.title || result.name || `来源 ${index + 1}`;

        item.appendChild(link);
        list.appendChild(item);
    });

    referencesDiv.appendChild(list);
    container.appendChild(referencesDiv);
    container.scrollTop = container.scrollHeight;
}

async function streamAssistantReply(requestPayload) {
    toggleStreamingState(true);
    setStatus('智灵正在思考...');
    appendMessage('assistant', '', { isStreaming: true });

    try {
        const response = await fetch('/api/zhiling/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(requestPayload)
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({ error: '网络错误' }));
            throw new Error(errorData.error || `网络错误（${response.status}）`);
        }

        const data = await response.json();

        if (!data.ok) {
            throw new Error(data.error || '请求失败');
        }

        // 直接设置完整内容并渲染
        const content = data.content || '';
        closeStreamingMessage(content);

        // 如果开启了联网搜索且有搜索结果，在回复下方显示引用
        if (requestPayload.useSearch && data.searchResults && data.searchResults.length > 0) {
            appendSearchReferences(data.searchResults);
        }

        conversation.push({ role: 'assistant', content });

    } catch (error) {
        console.error('Zhiling request failed', error);
        const fallbackMessage = error.message || '生成失败，请稍后再试。';
        if (streamingAssistantMessage) {
            closeStreamingMessage(fallbackMessage);
        } else {
            appendMessage('assistant', fallbackMessage);
        }
    } finally {
        toggleStreamingState(false);
        setStatus(''); // 清除状态消息
    }
}

function getCurrentUserPrefill() {
    const user = getCurrentUser();
    if (!user) return '';
    return user.name ? `${user.name} ` : '';
}

export function initAssistantPage() {
    const formEl = document.getElementById('zhiling-form');
    const inputEl = document.getElementById('zhiling-input');
    const selectEl = document.getElementById('zhiling-project-select');
    const searchToggle = document.getElementById('zhiling-search-toggle');
    const sendStopBtn = document.getElementById('zhiling-send-stop');

    if (!formEl || !inputEl || !selectEl) return;

    populateProjects(selectEl);
    // 添加智灵问候语
    appendMessage('assistant', '你好！我是绿链智灵，很高兴为你提供科研项目协作建议。请问有什么可以帮助你的吗？');

    selectEl.addEventListener('change', (event) => {
        // 项目选择改变时不需要更新summary
    });

    // 将发送行为抽成函数，方便按钮在两种状态间共用
    async function sendMessage() {
        const text = inputEl.value.trim();
        if (!text) {
            return;
        }
        const projectId = selectEl.value;
        const useSearch = searchToggle?.checked ?? false;

        appendMessage('user', text);
        conversation.push({ role: 'user', content: text });

        const requestPayload = {
            messages: conversation,
            useSearch,
            focusProjectId: projectId || null,
            searchQuery: '',
            userContext: getCurrentUserPrefill()
        };

        resetForm(formEl, inputEl);
        await streamAssistantReply(requestPayload);
    }

    // 拦截表单提交以防用户按 Enter 导致默认提交
    formEl.addEventListener('submit', (ev) => {
        ev.preventDefault();
        // 委托到 sendMessage
        sendMessage();
    });

    if (sendStopBtn) {
        sendStopBtn.addEventListener('click', () => {
            // 直接触发发送（不再需要检查abortController）
            sendMessage();
        });
    }
}
