(() => {
    const API_URL = 'https://api.modrinth.com/v2/user/mitama/projects';
    const typeLabels = {
        mod: '模组',
        modpack: '整合包',
        resourcepack: '资源包',
        shader: '光影',
        plugin: '插件',
        datapack: '数据包',
        project: '项目'
    };
    const typeOrder = ['mod', 'modpack', 'resourcepack', 'shader', 'plugin', 'datapack'];
    const categoryLabels = {
        adventure: '冒险',
        utility: '实用',
        equipment: '装备',
        'game-mechanics': '游戏机制',
        decoration: '装饰',
        mobs: '生物',
        worldgen: '世界生成',
        library: '开发库',
        optimization: '优化',
        multiplayer: '多人',
        technology: '科技',
        magic: '魔法',
        storage: '存储',
        management: '管理',
        transportation: '交通',
        'food': '食物',
        'minigame': '小游戏',
        'cursed': '趣味',
        'economy': '经济'
    };
    const loaderLabels = {
        fabric: 'Fabric',
        forge: 'Forge',
        neoforge: 'NeoForge',
        quilt: 'Quilt',
        liteloader: 'LiteLoader',
        modloader: 'ModLoader',
        rift: 'Rift',
        coremod: 'CoreMod',
        paper: 'Paper',
        papermc: 'Paper',
        purpur: 'Purpur',
        folia: 'Folia',
        velocity: 'Velocity',
        bungeecord: 'BungeeCord',
        waterfall: 'Waterfall',
        sponge: 'Sponge',
        bukkit: 'Bukkit',
        spigot: 'Spigot'
    };
    const CACHE_KEY = 'mitama-projects-cache';
    const CACHE_TTL = 5 * 60 * 1000;
    const sorters = {
        downloads: (a, b) => (b.downloads || 0) - (a.downloads || 0),
        followers: (a, b) => (b.followers || 0) - (a.followers || 0),
        updated: (a, b) => Date.parse(b.updated || 0) - Date.parse(a.updated || 0),
        name: (a, b) => (a.title || '').localeCompare(b.title || '', 'en', { sensitivity: 'base' })
    };
    let activeController = null;

    function init() {
        const grid = document.getElementById('project-grid');
        const stateEl = document.getElementById('project-state');
        const toolbar = document.getElementById('project-toolbar');
        const filtersEl = document.getElementById('project-filters');
        const searchEl = document.getElementById('project-search');
        const sortEl = document.getElementById('project-sort');
        if (!grid || !stateEl || !toolbar || !filtersEl || !searchEl || !sortEl) return Promise.resolve();

        const projects = [];
        let activeType = 'all';
        let query = '';
        let sortBy = 'downloads';

    const el = (tag, className, text) => {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const formatNumber = value => Number(value || 0).toLocaleString('en-US');
    const loaderName = loader => loaderLabels[loader] || String(loader).replace(/[-_]/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
    const projectUrl = p => {
        const type = typeOrder.includes(p.project_type) ? p.project_type : 'project';
        return `https://modrinth.com/${type}/${encodeURIComponent(p.slug || p.id)}`;
    };
    const setStat = (id, value) => {
        const node = document.getElementById(id);
        if (node) node.textContent = value;
    };

    function createIcon(project) {
        const wrap = el('span', 'project-icon-wrap');
        const fallback = el('span', 'project-icon-fallback', (project.title || '?').trim().charAt(0).toUpperCase());
        wrap.appendChild(fallback);
        const url = project.icon_url || project.raw_icon_url;
        if (url) {
            const img = new Image();
            img.className = 'project-icon';
            img.alt = '';
            img.loading = 'lazy';
            img.decoding = 'async';
            img.addEventListener('load', () => wrap.classList.add('has-image'));
            img.addEventListener('error', () => img.remove());
            img.src = url;
            wrap.insertBefore(img, fallback);
        }
        return wrap;
    }

    function createCard(project) {
        const card = el('a', 'project-card');
        card.href = projectUrl(project);
        card.target = '_blank';
        card.rel = 'noopener noreferrer';

        card.appendChild(createIcon(project));

        const main = el('div', 'project-main');
        const head = el('div', 'project-head');
        head.appendChild(el('h2', 'project-title', project.title || project.slug || '未命名项目'));
        const meta = el('div', 'project-meta');
        meta.appendChild(el('span', 'project-type', typeLabels[project.project_type] || project.project_type || '项目'));
        if (project.updated) meta.appendChild(el('span', 'project-updated', `更新于 ${String(project.updated).slice(0, 10)}`));
        head.appendChild(meta);
        main.appendChild(head);

        main.appendChild(el('p', 'project-desc', project.description || '这个项目还没有简介。'));

        const chips = el('div', 'project-chips');
        const loaders = [...new Set((project.loaders || []).map(loader => String(loader).toLowerCase()).filter(Boolean))];
        if (loaders.length) {
            const loaderRow = el('div', 'project-loaders');
            loaderRow.setAttribute('aria-label', '支持的加载器');
            loaderRow.appendChild(el('span', 'project-loaders-label', '加载器'));
            loaders.forEach(loader => loaderRow.appendChild(el('span', 'project-loader', loaderName(loader))));
            chips.appendChild(loaderRow);
        }

        const categories = [...new Set([...(project.categories || []), ...(project.additional_categories || [])])];
        if (categories.length) {
            const tags = el('div', 'project-tags');
            categories.slice(0, 4).forEach(cat => tags.appendChild(el('span', 'project-tag', categoryLabels[cat] || String(cat).replace(/-/g, ' '))));
            if (categories.length > 4) tags.appendChild(el('span', 'project-tag project-tag-more', `+${categories.length - 4}`));
            chips.appendChild(tags);
        }
        if (chips.childNodes.length) main.appendChild(chips);
        card.appendChild(main);

        const stats = el('div', 'project-stats');
        const dl = el('span', 'project-stat');
        dl.appendChild(el('strong', '', formatNumber(project.downloads)));
        dl.appendChild(el('small', '', '下载量'));
        const followers = el('span', 'project-stat');
        followers.appendChild(el('strong', '', formatNumber(project.followers)));
        followers.appendChild(el('small', '', '关注'));
        stats.append(dl, followers);
        card.appendChild(stats);
        return card;
    }

    function renderFilters() {
        filtersEl.replaceChildren();
        const counts = new Map();
        projects.forEach(p => counts.set(p.project_type, (counts.get(p.project_type) || 0) + 1));
        const types = [...typeOrder.filter(t => counts.has(t)), ...[...counts.keys()].filter(t => !typeOrder.includes(t))];
        const options = [['all', '全部', projects.length], ...types.map(t => [t, typeLabels[t] || t, counts.get(t)])];
        options.forEach(([type, label, count]) => {
            const btn = el('button', 'filter-chip');
            btn.type = 'button';
            btn.dataset.type = type;
            btn.classList.toggle('is-active', type === activeType);
            btn.setAttribute('aria-pressed', String(type === activeType));
            btn.append(document.createTextNode(label), el('small', '', String(count)));
            btn.addEventListener('click', () => {
                activeType = type;
                renderFilters();
                renderGrid();
            });
            filtersEl.appendChild(btn);
        });
    }

    function renderGrid() {
        const keyword = query.toLowerCase();
        const list = projects.filter(p => {
            if (activeType !== 'all' && p.project_type !== activeType) return false;
            if (!keyword) return true;
            const haystack = [p.title, p.slug, p.description, p.project_type, typeLabels[p.project_type], ...(p.loaders || []), ...(p.loaders || []).map(loaderName), ...(p.categories || []), ...(p.additional_categories || [])].filter(Boolean).join(' ').toLowerCase();
            return haystack.includes(keyword);
        }).sort(sorters[sortBy] || sorters.downloads);

        grid.replaceChildren();
        if (!list.length) {
            grid.classList.add('is-hidden');
            stateEl.className = 'project-state';
            stateEl.textContent = projects.length ? '没有找到匹配的项目，试试换个关键词或筛选条件。' : '目前还没有公开项目。';
            return;
        }
        stateEl.className = 'project-state is-hidden';
        grid.classList.remove('is-hidden');
        const fragment = document.createDocumentFragment();
        list.forEach(p => fragment.appendChild(createCard(p)));
        grid.appendChild(fragment);
    }

    function readCache() {
        try {
            const cached = JSON.parse(sessionStorage.getItem(CACHE_KEY) || 'null');
            if (cached && Array.isArray(cached.items) && Date.now() - cached.t < CACHE_TTL) return cached.items;
        } catch (error) {}
        return null;
    }

    function writeCache(items) {
        try {
            sessionStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), items }));
        } catch (error) {}
    }

    function applyProjects(data) {
        projects.splice(0, projects.length, ...data);
        setStat('projects-total', String(projects.length));
        setStat('projects-downloads', formatNumber(projects.reduce((sum, p) => sum + (p.downloads || 0), 0)));
        setStat('projects-followers', formatNumber(projects.reduce((sum, p) => sum + (p.followers || 0), 0)));
        if (!projects.length) {
            renderGrid();
            return;
        }
        toolbar.classList.remove('is-hidden');
        renderFilters();
        renderGrid();
    }

    async function loadProjects(force = false) {
        const cached = force ? null : readCache();
        if (cached) {
            applyProjects(cached);
            return;
        }
        stateEl.className = 'project-state';
        stateEl.textContent = '正在从 Modrinth 加载项目…';
        grid.classList.add('is-hidden');
        toolbar.classList.add('is-hidden');
        const controller = new AbortController();
        activeController = controller;
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
            const res = await fetch(API_URL, { signal: controller.signal, headers: { Accept: 'application/json' } });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const data = await res.json();
            if (!Array.isArray(data)) throw new Error('Invalid response');
            writeCache(data);
            applyProjects(data);
        } catch (error) {
            if (!grid.isConnected) return;
            console.error('Modrinth projects load failed:', error);
            grid.classList.add('is-hidden');
            toolbar.classList.add('is-hidden');
            stateEl.className = 'project-state is-error';
            stateEl.replaceChildren();
            stateEl.appendChild(document.createTextNode('项目加载失败，请检查网络后重试。'));
            const retry = el('button', 'state-retry', '重新加载');
            retry.type = 'button';
            retry.addEventListener('click', () => loadProjects(true));
            stateEl.appendChild(retry);
        } finally {
            clearTimeout(timer);
            if (activeController === controller) activeController = null;
        }
    }

    const onSearch = () => {
        query = searchEl.value.trim();
        renderGrid();
    };
    const onSort = () => {
        sortBy = sortEl.value;
        renderGrid();
    };
    searchEl.addEventListener('input', onSearch);
    sortEl.addEventListener('change', onSort);

    const ready = loadProjects();
    return ready;
    }

    function destroy() {
        if (activeController) {
            activeController.abort();
            activeController = null;
        }
    }

    window.MitamaProjects = { init, destroy };
})();
