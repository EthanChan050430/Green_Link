/**
 * GreenLink 青链 - 页脚组件
 */

// ========================================
// 渲染页脚
// ========================================

export function renderFooter() {
    const footer = document.getElementById('site-footer');
    if (!footer) return;

    footer.innerHTML = `
        <div class="footer-main">
            <div class="footer-grid">
                <div class="footer-column footer-about">
                    <h4 class="footer-logo">
                        <img src="images/logo_light.png" alt="青链 GreenLink Logo">
                    </h4>
                    <p>连接校园科研力量，加速创新成果转化。我们致力于为高校师生提供一个高效、开放的科研协作与展示平台。</p>
                </div>
                <div class="footer-column">
                    <h5>快速链接</h5>
                    <ul>
                        <li><a href="index.html">首页</a></li>
                        <li><a href="projects.html">项目库</a></li>
                        <li><a href="members.html">成员库</a></li>
                        <li><a href="about.html">关于我们</a></li>
                    </ul>
                </div>
                <div class="footer-column">
                    <h5>资源与支持</h5>
                    <ul>
                        <li><a href="#">帮助中心</a></li>
                        <li><a href="#">联系我们</a></li>
                        <li><a href="#">服务条款</a></li>
                        <li><a href="#">隐私政策</a></li>
                    </ul>
                </div>
                <div class="footer-column">
                    <h5>关注我们</h5>
                    <p>获取最新科研项目动态与平台资讯。</p>
                    <div class="social-links">
                        <a href="#" title="WeChat">💬</a>
                        <a href="#" title="GitHub">💻</a>
                        <a href="#" title="LinkedIn">🔗</a>
                    </div>
                </div>
            </div>
        </div>
        <div class="footer-bottom">
            <p>© 2025 青链 GreenLink · 保留所有权利 · 校园创新实验室孵化项目</p>
        </div>
    `;
}
