// ====== 全局变量 ======
        const bgImageEl = document.getElementById('bgImage');
        const snowLayer = document.getElementById('snowLayer');
        let bgTimer = null;
        let lastPick = { type: null, index: null };
        let firstRun = true;
        let isSwitching = false;

        // 预定义背景图列表
        const pitImages = Array.from({ length: 11 }, (_, i) => `asset/images/backgroundhome/background${i + 1}.webp`);
        const BG_STORAGE_KEY = 'mitama-bg-index';

        const CROSSFADE_MS = 700;

        function saveBackgroundIndex(index) {
            try {
                sessionStorage.setItem(BG_STORAGE_KEY, String(index));
            } catch (error) {}
        }

        function getInitialBackgroundIndex() {
            const bootIndex = Number(window.__initialBgIndex);
            if (Number.isInteger(bootIndex) && bootIndex >= 0 && bootIndex < pitImages.length) return bootIndex;
            try {
                const saved = Number(sessionStorage.getItem(BG_STORAGE_KEY));
                if (Number.isInteger(saved) && saved >= 0 && saved < pitImages.length) return saved;
            } catch (error) {}
            return null;
        }



        const pageProgressWrap = document.getElementById('page-progress');
        const pageProgressBar = document.getElementById('page-progress-bar');
        let pageProgressTickInterval = null;

        let pageProgressValue = 0;

        function startPageProgress() {
            if (!pageProgressBar || !pageProgressWrap) return;
            if (pageProgressTickInterval) clearInterval(pageProgressTickInterval);
            pageProgressBar.classList.remove('done');
            pageProgressBar.style.transform = 'scaleX(0)';
            pageProgressValue = 0;
            void pageProgressBar.offsetWidth;
            pageProgressTickInterval = setInterval(() => {
                pageProgressValue += Math.random() * 8 + 2;
                if (pageProgressValue >= 95) pageProgressValue = 95;
                pageProgressBar.style.transform = `scaleX(${pageProgressValue / 100})`;
            }, 180);
        }

        function finishPageProgress() {
            if (!pageProgressBar || !pageProgressWrap) return;
            if (pageProgressTickInterval) {
                clearInterval(pageProgressTickInterval);
                pageProgressTickInterval = null;
            }
            pageProgressValue = 100;
            pageProgressBar.style.transform = 'scaleX(1)';
            pageProgressBar.classList.add('done');
        }

        function clearBackgroundTimers() {
            if (bgTimer) {
                clearTimeout(bgTimer);
                bgTimer = null;
            }
        }

        function showImage(src, instant = false) {
            clearBackgroundTimers();

            if (instant) {
                bgImageEl.style.backgroundImage = `url('${src}')`;
                return;
            }

            const img = new Image();
            img.src = src;
            img.onload = () => {
                const overlay = document.createElement('div');
                overlay.style.position = 'absolute';
                overlay.style.inset = '0';
                overlay.style.backgroundImage = `url('${src}')`;
                overlay.style.backgroundSize = 'cover';
                overlay.style.backgroundPosition = 'center';
                overlay.style.transition = `opacity ${CROSSFADE_MS}ms ease`;
                overlay.style.opacity = '0';
                overlay.style.zIndex = '3';
                overlay.style.pointerEvents = 'none';
                bgImageEl.appendChild(overlay);

                requestAnimationFrame(() => {
                    overlay.style.opacity = '1';
                });

                setTimeout(() => {
                    bgImageEl.style.backgroundImage = `url('${src}')`;
                    if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
                    isSwitching = false;
                }, CROSSFADE_MS + 20);
            };

            img.onerror = () => {
                console.error('Image preload failed:', src);
                isSwitching = false;
                setTimeout(() => {
                    firstRun = false;
                    nextBackground();
                }, 1000);
            };
        }



        function nextBackground(initial = false) {
            if (isSwitching) {
                console.log('Switching in progress, skipping nextBackground');
                return;
            }

            console.log('nextBackground called, firstRun:', firstRun);
            clearBackgroundTimers();

            if (pitImages.length > 0) {
                const initialIndex = initial ? getInitialBackgroundIndex() : null;
                let idx = initialIndex !== null ? initialIndex : Math.floor(Math.random() * pitImages.length);
                if (initialIndex === null && lastPick.type === 'pit' && lastPick.index === idx && pitImages.length > 1) {
                    idx = (idx + 1) % pitImages.length;
                }
                lastPick = { type: 'pit', index: idx };
                saveBackgroundIndex(idx);
                console.log('Showing image:', pitImages[idx]);
                
                // 图片加载也添加错误处理
                const img = new Image();
                img.onload = () => {
                    showImage(pitImages[idx], firstRun);
                    bgTimer = setTimeout(() => {
                        firstRun = false;
                        nextBackground();
                    }, 10000);
                };
                img.onerror = () => {
                    console.error('Image load failed:', pitImages[idx]);
                    // 图片加载失败时重试
                    setTimeout(() => {
                        firstRun = false;
                        nextBackground();
                    }, 1000);
                };
                img.src = pitImages[idx];
            } else {
                console.error('No background images available!');
                // 没有媒体时重试
                setTimeout(() => {
                    firstRun = false;
                    nextBackground();
                }, 5000);
            }
        }

        function initBackgroundRotation() {
            nextBackground(true);
        }

        // ====== 时间显示 ======
        function updateTime() {
            const now = new Date();
            const options = {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false
            };
            const timeEl = document.getElementById('current-time');
            if (timeEl) timeEl.textContent = now.toLocaleDateString('zh-CN', options);
        }

        // ====== 音乐播放器 ======
        function initMusicPlayer() {
            let playList = [];
            let currentIndex = 0;
            let audio = null;
            
            const playModes = ['repeat', 'order', 'random'];
            let currentMode = 0;

            const miniPlayerEl = document.getElementById('mini-player');
            const playerTitle = document.getElementById('player-title');
            const playerPlayBtn = document.getElementById('player-play-btn');
            const playerPrevBtn = document.getElementById('player-prev-btn');
            const playerNextBtn = document.getElementById('player-next-btn');
            const playerProgress = document.getElementById('player-progress');
            const playerProgressContainer = document.querySelector('.player-progress-container');
            const playerProgressMini = document.getElementById('player-progress-mini');
            const playerListBtn = document.getElementById('player-list-btn');
            const playerPlaylist = document.getElementById('player-playlist');
            const playlistItems = document.getElementById('playlist-items');
            const playerModeBtn = document.getElementById('player-mode-btn');
            const playerModeIcon = document.getElementById('player-mode-icon');
            const playerCover = document.getElementById('player-cover');
            const playerCoverImg = document.getElementById('player-cover-img');

            let coverRequestId = 0;

            function setProgress(percent) {
                const width = percent + '%';
                playerProgress.style.width = width;
                if (playerProgressMini) playerProgressMini.style.width = width;
            }

            function setPlayerCollapsed(collapsed) {
                miniPlayerEl.classList.toggle('is-collapsed', collapsed);
                playerCover.setAttribute('aria-expanded', String(!collapsed));
                playerCover.setAttribute('aria-label', collapsed ? '展开播放器' : '收起播放器');
                playerCover.title = collapsed ? '展开播放器' : '收起播放器';
                if (collapsed) playerPlaylist.classList.remove('show');
            }

            function blobToDataUrl(blob) {
                return new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = reject;
                    reader.readAsDataURL(blob);
                });
            }

            async function extractFlacCover(url) {
                const response = await fetch(url, { headers: { Range: 'bytes=0-131071' } });
                if (!response.ok) return null;
                const buffer = await response.arrayBuffer();
                const bytes = new Uint8Array(buffer);
                const view = new DataView(buffer);
                const text = (start, length) => {
                    let value = '';
                    for (let i = 0; i < length && start + i < bytes.length; i++) {
                        value += String.fromCharCode(bytes[start + i]);
                    }
                    return value;
                };
                if (text(0, 4) !== 'fLaC') return null;
                let offset = 4;
                while (offset + 4 <= bytes.length) {
                    const header = bytes[offset];
                    const blockType = header & 0x7f;
                    const isLast = (header & 0x80) !== 0;
                    const blockLength = (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3];
                    if (blockType === 6) {
                        let cursor = offset + 8;
                        if (cursor + 4 > bytes.length) return null;
                        const mimeLength = view.getUint32(cursor);
                        cursor += 4;
                        if (cursor + mimeLength + 4 > bytes.length) return null;
                        const mime = text(cursor, mimeLength);
                        cursor += mimeLength;
                        const descLength = view.getUint32(cursor);
                        cursor += 4 + descLength;
                        if (cursor + 20 > bytes.length) return null;
                        cursor += 16;
                        const pictureLength = view.getUint32(cursor);
                        cursor += 4;
                        let pictureBytes = bytes.subarray(cursor, cursor + pictureLength);
                        if (pictureBytes.length < pictureLength) {
                            const remaining = await fetch(url, { headers: { Range: `bytes=${cursor}-${cursor + pictureLength - 1}` } });
                            if (!remaining.ok) return null;
                            pictureBytes = new Uint8Array(await remaining.arrayBuffer());
                        }
                        if (!pictureBytes.length) return null;
                        return new Blob([pictureBytes], { type: mime.startsWith('image/') ? mime : 'image/jpeg' });
                    }
                    if (isLast) break;
                    offset += 4 + blockLength;
                }
                return null;
            }

            async function updateTrackCover(item, index) {
                const requestId = ++coverRequestId;
                playerCover.classList.remove('has-cover');
                playerCoverImg.removeAttribute('src');
                if (!item) return;
                const cacheKey = 'mitama_track_cover_' + (item.path.split('/').pop() || index);
                let coverUrl = null;
                try { coverUrl = sessionStorage.getItem(cacheKey); } catch (e) {}
                if (!coverUrl) {
                    try {
                        const blob = await extractFlacCover(item.path);
                        if (!blob) return;
                        coverUrl = await blobToDataUrl(blob);
                        try { sessionStorage.setItem(cacheKey, coverUrl); } catch (e) {}
                    } catch (e) {
                        return;
                    }
                }
                if (requestId !== coverRequestId) return;
                playerCoverImg.onload = () => {
                    if (requestId === coverRequestId) playerCover.classList.add('has-cover');
                };
                playerCoverImg.onerror = () => {
                    if (requestId === coverRequestId) playerCover.classList.remove('has-cover');
                };
                playerCoverImg.src = coverUrl;
                if (playerCoverImg.complete && playerCoverImg.naturalWidth) {
                    playerCover.classList.add('has-cover');
                }
            }

            function renderPlaylist() {
                playlistItems.innerHTML = '';
                playList.forEach((item, index) => {
                    const div = document.createElement('div');
                    div.className = 'playlist-item' + (index === currentIndex ? ' active' : '');
                    div.textContent = item.name;
                    div.addEventListener('click', () => {
                        currentIndex = index;
                        loadTrack(currentIndex);
                        playTrack();
                    });
                    playlistItems.appendChild(div);
                });
            }

            function loadTrack(index) {
                currentIndex = index;
                audio.src = playList[currentIndex].path;
                playerTitle.textContent = playList[currentIndex].name;
                setProgress(0);
                audio.load();
                renderPlaylist();
                updateTrackCover(playList[currentIndex], currentIndex);
            }

            function playTrack() {
                audio.play().catch(() => { });
                playerPlayBtn.classList.remove('fa-play');
                playerPlayBtn.classList.add('fa-pause');
            }

            function pauseTrack() {
                audio.pause();
                playerPlayBtn.classList.remove('fa-pause');
                playerPlayBtn.classList.add('fa-play');
            }

            function togglePlay() {
                if (audio.paused) {
                    playTrack();
                } else {
                    pauseTrack();
                }
            }

            function prevTrack() {
                currentIndex = (currentIndex - 1 + playList.length) % playList.length;
                loadTrack(currentIndex);
                playTrack();
            }

            function nextTrack() {
                currentIndex = (currentIndex + 1) % playList.length;
                loadTrack(currentIndex);
                playTrack();
            }

            function autoAdvance() {
                if (playModes[currentMode] === 'repeat') {
                    loadTrack(currentIndex);
                } else if (playModes[currentMode] === 'order') {
                    currentIndex = (currentIndex + 1) % playList.length;
                    loadTrack(currentIndex);
                } else if (playModes[currentMode] === 'random') {
                    let newIndex;
                    do {
                        newIndex = Math.floor(Math.random() * playList.length);
                    } while (newIndex === currentIndex && playList.length > 1);
                    currentIndex = newIndex;
                    loadTrack(currentIndex);
                }
                playTrack();
            }

            function updateModeIcon() {
                if (playModes[currentMode] === 'repeat') {
                    playerModeIcon.className = 'fas fa-repeat';
                } else if (playModes[currentMode] === 'order') {
                    playerModeIcon.className = 'fas fa-list';
                } else if (playModes[currentMode] === 'random') {
                    playerModeIcon.className = 'fas fa-random';
                }
            }

            let isDragging = false;
            let dragOffsetX = 0;
            let dragOffsetY = 0;
            let dragStartX = 0;
            let dragStartY = 0;
            let dragMoved = false;
            let suppressCoverClick = false;

            miniPlayerEl.addEventListener('mousedown', function(e) {
                if (e.button !== 0) return;
                if (e.target.closest('.player-controls') || e.target.closest('.player-progress-container') || e.target.closest('.player-collapsed-progress') || e.target.closest('.player-playlist')) return;
                isDragging = true;
                dragMoved = false;
                dragStartX = e.clientX;
                dragStartY = e.clientY;
                dragOffsetX = e.clientX - miniPlayerEl.getBoundingClientRect().left;
                dragOffsetY = e.clientY - miniPlayerEl.getBoundingClientRect().top;
                miniPlayerEl.classList.add('is-dragging');
                miniPlayerEl.style.cursor = 'grabbing';
            });

            document.addEventListener('mousemove', function(e) {
                if (!isDragging) return;
                if (!dragMoved) {
                    if (Math.hypot(e.clientX - dragStartX, e.clientY - dragStartY) < 5) return;
                    dragMoved = true;
                }
                e.preventDefault();
                const x = e.clientX - dragOffsetX;
                const y = e.clientY - dragOffsetY;
                const rect = miniPlayerEl.getBoundingClientRect();
                const maxX = window.innerWidth - rect.width;
                const maxY = window.innerHeight - rect.height;
                miniPlayerEl.style.left = Math.max(0, Math.min(x, maxX)) + 'px';
                miniPlayerEl.style.top = Math.max(0, Math.min(y, maxY)) + 'px';
                miniPlayerEl.style.right = 'auto';
                miniPlayerEl.style.bottom = 'auto';
            });

            document.addEventListener('mouseup', function() {
                if (!isDragging) return;
                isDragging = false;
                miniPlayerEl.classList.remove('is-dragging');
                miniPlayerEl.style.cursor = '';
                if (dragMoved) {
                    suppressCoverClick = true;
                    setTimeout(() => { suppressCoverClick = false; }, 0);
                }
                dragMoved = false;
            });

            miniPlayerEl.addEventListener('dragstart', function(e) {
                e.preventDefault();
            });

            window.addEventListener('resize', () => {
                if (miniPlayerEl.style.left && miniPlayerEl.style.left !== 'auto') {
                    const rect = miniPlayerEl.getBoundingClientRect();
                    const maxX = window.innerWidth - rect.width;
                    const maxY = window.innerHeight - rect.height;
                    const curLeft = parseFloat(miniPlayerEl.style.left);
                    const curTop = parseFloat(miniPlayerEl.style.top);
                    miniPlayerEl.style.left = Math.max(0, Math.min(curLeft, maxX)) + 'px';
                    miniPlayerEl.style.top = Math.max(0, Math.min(curTop, maxY)) + 'px';
                }
            });



            playerPlayBtn.addEventListener('click', togglePlay);
            playerPrevBtn.addEventListener('click', prevTrack);
            playerNextBtn.addEventListener('click', nextTrack);

            playerCover.addEventListener('click', (event) => {
                event.stopPropagation();
                if (suppressCoverClick) return;
                setPlayerCollapsed(!miniPlayerEl.classList.contains('is-collapsed'));
            });

            playerCover.addEventListener('keydown', (event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return;
                event.preventDefault();
                setPlayerCollapsed(!miniPlayerEl.classList.contains('is-collapsed'));
            });

            playerListBtn.addEventListener('click', () => {
                playerPlaylist.classList.toggle('show');
            });

            playerModeBtn.addEventListener('click', () => {
                currentMode = (currentMode + 1) % playModes.length;
                updateModeIcon();
            });

            let isSeeking = false;
            let seekTargetProgress = 0;

            function loadPlaylist() {
                fetch('asset/music/list.json')
                    .then(response => response.json())
                    .then(data => {
                        playList = data;
                        if (playList.length > 0) {
                            currentIndex = 0;
                            audio = new Audio(playList[currentIndex].path);
                            audio.loop = false;
                            updateModeIcon();
                            renderPlaylist();
                            playerTitle.textContent = playList[currentIndex].name;
                            setupAudioEvents();
                            updateTrackCover(playList[currentIndex], currentIndex);
                        }
                    })
                    .catch(error => {
                        console.error('Failed to load playlist:', error);
                    });
            }

            function setupAudioEvents() {
                if (!audio) return;

                audio.addEventListener('timeupdate', () => {
                    if (isSeeking) return;
                    if (audio.duration) {
                        const progress = (audio.currentTime / audio.duration) * 100;
                        setProgress(progress);
                    }
                });

                audio.addEventListener('ended', () => {
                    autoAdvance();
                });

                playerProgressContainer.addEventListener('mousedown', (e) => {
                    if (!audio || !audio.duration) return;
                    isSeeking = true;
                    const rect = playerProgressContainer.getBoundingClientRect();
                    const clickX = e.clientX - rect.left;
                    const width = rect.width;
                    const progress = Math.max(0, Math.min(100, (clickX / width) * 100));
                    seekTargetProgress = progress;
                    setProgress(progress);
                });

                document.addEventListener('mouseup', (e) => {
                    if (isSeeking) {
                        isSeeking = false;
                        if (audio && audio.duration) {
                            const seekTime = (seekTargetProgress / 100) * audio.duration;
                            audio.currentTime = seekTime;
                        }
                    }
                    
                });

                document.addEventListener('mousemove', (e) => {
                    if (!isSeeking || !audio || !audio.duration) return;
                    const rect = playerProgressContainer.getBoundingClientRect();
                    const moveX = e.clientX - rect.left;
                    const width = rect.width;
                    const progress = Math.max(0, Math.min(100, (moveX / width) * 100));
                    seekTargetProgress = progress;
                    setProgress(progress);
                });
            }

            loadPlaylist();
        }

        // ====== 雪花特效 ======
        function spawnFlake() {
            const flake = document.createElement('div');
            flake.className = 'flake';
            flake.textContent = '❄';
            const size = 10 + Math.random() * 22;
            flake.style.fontSize = size + 'px';
            const leftStart = (-10 + Math.random() * 110);
            flake.style.left = leftStart + 'vw';
            const duration = 6 + Math.random() * 6;
            flake.style.animationDuration = duration + 's';
            const delay = Math.random() * 2;
            flake.style.animationDelay = delay + 's';
            flake.style.opacity = 0.9 - Math.random() * 0.6;
            snowLayer.appendChild(flake);
            
            setTimeout(() => { 
                if (flake.parentNode) flake.remove(); 
            }, (duration + delay) * 1000 + 500);
        }

        function startSnow() {
            setInterval(() => {
                const count = 1 + Math.floor(Math.random() * 3);
                for (let i = 0; i < count; i++) { 
                    spawnFlake(); 
                }
            }, 400);
        }

        function initFooterStats() {
            const setStat = (id, value) => {
                const el = document.getElementById(id);
                if (el && Number.isFinite(value)) el.textContent = value.toLocaleString('en-US');
            };
            const cacheKey = 'mitama-footer-stats';
            let cache = {};
            try { cache = JSON.parse(sessionStorage.getItem(cacheKey)) || {}; } catch {}
            const fresh = key => cache[key] && Date.now() - cache[key].t < 300000 ? cache[key].value : null;
            const save = (key, value) => {
                cache[key] = { t: Date.now(), value };
                try { sessionStorage.setItem(cacheKey, JSON.stringify(cache)); } catch {}
            };
            const applyModrinth = stats => {
                setStat('modrinth-downloads', stats.downloads);
                setStat('modrinth-projects', stats.projects);
                setStat('modrinth-followers', stats.followers);
            };
            const applyGithub = stats => {
                setStat('github-repos', stats.repos);
                setStat('github-stars', stats.stars);
                setStat('github-followers', stats.followers);
            };

            const modrinthCache = fresh('modrinth');
            if (modrinthCache) applyModrinth(modrinthCache);
            else fetch('https://api.modrinth.com/v2/user/mitama/projects')
                .then(res => res.ok ? res.json() : Promise.reject())
                .then(projects => {
                    if (!Array.isArray(projects)) return;
                    const value = {
                        downloads: projects.reduce((sum, p) => sum + (p.downloads || 0), 0),
                        projects: projects.length,
                        followers: projects.reduce((sum, p) => sum + (p.followers || 0), 0)
                    };
                    save('modrinth', value);
                    applyModrinth(value);
                })
                .catch(() => {});

            const githubCache = fresh('github');
            if (githubCache) applyGithub(githubCache);
            else Promise.all([
                fetch('https://api.github.com/users/Ovear-Mitama').then(res => res.ok ? res.json() : Promise.reject()),
                fetch('https://api.github.com/users/Ovear-Mitama/repos?per_page=100&type=owner').then(res => res.ok ? res.json() : Promise.reject())
            ]).then(([user, repos]) => {
                if (!Array.isArray(repos)) return;
                const value = {
                    repos: user.public_repos,
                    stars: repos.reduce((sum, r) => sum + (r.stargazers_count || 0), 0),
                    followers: user.followers
                };
                save('github', value);
                applyGithub(value);
            }).catch(() => {});
        }

        function initRouter() {
            const appView = document.getElementById('app-view');
            if (!appView) return Promise.resolve();
            const homeTitle = "mitama's Nest";
            const projectsTitle = "我的项目 · mitama's Nest";
            const routeFor = pathname => {
                if (/\/projects\.html$/i.test(pathname)) return 'projects';
                if (pathname.endsWith('/') || /\/index\.html$/i.test(pathname)) return 'home';
                return null;
            };
            let currentRoute = routeFor(location.pathname) || 'home';
            let projectsHtml = currentRoute === 'projects' ? appView.innerHTML : null;
            let projectsViewPromise = null;
            let navigationId = 0;

            const setActiveNav = route => {
                document.querySelectorAll('.site-nav a').forEach(link => {
                    const target = routeFor(new URL(link.href, location.href).pathname);
                    if (target === route) link.setAttribute('aria-current', 'page');
                    else link.removeAttribute('aria-current');
                });
            };

            const getProjectsHtml = () => {
                if (projectsHtml !== null) return Promise.resolve(projectsHtml);
                if (!projectsViewPromise) {
                    projectsViewPromise = fetch('projects.html', { headers: { Accept: 'text/html' } })
                        .then(res => {
                            if (!res.ok) throw new Error('HTTP ' + res.status);
                            return res.text();
                        })
                        .then(text => {
                            const doc = new DOMParser().parseFromString(text, 'text/html');
                            const view = doc.getElementById('app-view');
                            if (!view) throw new Error('Missing app view');
                            projectsHtml = view.innerHTML;
                            return projectsHtml;
                        })
                        .catch(error => {
                            projectsViewPromise = null;
                            throw error;
                        });
                }
                return projectsViewPromise;
            };

            const applyRoute = async (route, url, push) => {
                const id = ++navigationId;
                startPageProgress();
                if (currentRoute === 'projects' && window.MitamaProjects) window.MitamaProjects.destroy();
                let html = '';
                if (route === 'projects') {
                    try {
                        html = await getProjectsHtml();
                    } catch (error) {
                        console.error('Page load failed:', error);
                        window.location.href = url.href;
                        return;
                    }
                }
                if (id !== navigationId) return;
                currentRoute = route;
                appView.innerHTML = html;
                document.documentElement.classList.toggle('page-scroll', route === 'projects');
                document.body.classList.toggle('page-scroll', route === 'projects');
                document.title = route === 'projects' ? projectsTitle : homeTitle;
                setActiveNav(route);
                if (push) history.pushState({ route }, '', url.href);
                window.scrollTo(0, 0);
                if (route === 'projects' && window.MitamaProjects) {
                    await window.MitamaProjects.init();
                }
                if (id !== navigationId) return;
                finishPageProgress();
            };

            setActiveNav(currentRoute);
            let initialReady = Promise.resolve();
            if (currentRoute === 'projects' && window.MitamaProjects) {
                initialReady = window.MitamaProjects.init();
            }

            document.addEventListener('click', event => {
                if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                const link = event.target.closest('a[href]');
                if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
                const url = new URL(link.href, location.href);
                if (url.origin !== location.origin) return;
                const route = routeFor(url.pathname);
                if (!route) return;
                event.preventDefault();
                if (route === currentRoute) {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    return;
                }
                applyRoute(route, url, true);
            });

            window.addEventListener('popstate', () => {
                const url = new URL(location.href);
                const route = routeFor(url.pathname) || 'home';
                if (route !== currentRoute) applyRoute(route, url, false);
            });

            return initialReady;
        }

        // ====== 初始化 ======
        document.addEventListener('DOMContentLoaded', () => {
            const tm = document.getElementById('time-music');
            if (tm) tm.classList.add('show');

            const mp = document.getElementById('mini-player');
            if (mp) mp.classList.add('show');

            initBackgroundRotation();
            startSnow();
            initMusicPlayer();
            initFooterStats();
            startPageProgress();
            const routeReady = initRouter();
            const windowLoaded = document.readyState === 'complete'
                ? Promise.resolve()
                : new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
            Promise.all([routeReady, windowLoaded]).then(finishPageProgress);

            setInterval(updateTime, 1000);
            updateTime();
        });
