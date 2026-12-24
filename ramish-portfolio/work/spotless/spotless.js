(() => {
    const docEl = document.documentElement;
    const prefersMotion = docEl.classList.contains('motion') &&
        window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

    // 1. Reading progress fallback when CSS animation-timeline: scroll() is unsupported
    const progressEl = document.getElementById('reading-progress');
    if (progressEl && prefersMotion && !CSS.supports('animation-timeline', 'scroll()')) {
        let ticking = false;
        const updateProgress = () => {
            const scrollable = docEl.scrollHeight - window.innerHeight;
            const ratio = scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0;
            progressEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
            ticking = false;
        };
        updateProgress();
        window.addEventListener('scroll', () => {
            if (!ticking) {
                window.requestAnimationFrame(updateProgress);
                ticking = true;
            }
        }, { passive: true });
    }

    // 2. Scroll-linked line-by-line paragraph reveal (light muted -> dark full contrast)
    const editorialParagraphs = [...document.querySelectorAll('.editorial-reveal')];
    const supportsViewTimeline = CSS.supports('(animation-timeline: view()) and (animation-range: 0% 100%)');

    function groupParagraphIntoLines(p) {
        const rawText = p.dataset.rawText || p.textContent.trim().replace(/\s+/g, ' ');
        p.dataset.rawText = rawText;

        const words = rawText.split(' ');
        p.textContent = '';
        const wordSpans = words.map((word, idx) => {
            const span = document.createElement('span');
            span.textContent = idx < words.length - 1 ? `${word} ` : word;
            p.appendChild(span);
            return span;
        });

        const lines = [];
        let currentTop = null;
        let currentLineWords = [];

        wordSpans.forEach((span) => {
            const top = Math.round(span.getBoundingClientRect().top);
            if (currentTop === null || Math.abs(top - currentTop) <= 4) {
                currentTop = currentTop === null ? top : currentTop;
                currentLineWords.push(span.textContent);
            } else {
                lines.push(currentLineWords.join(''));
                currentTop = top;
                currentLineWords = [span.textContent];
            }
        });
        if (currentLineWords.length) {
            lines.push(currentLineWords.join(''));
        }

        p.textContent = '';
        const lineEls = lines.map((lineText) => {
            const lineSpan = document.createElement('span');
            lineSpan.className = 'editorial-line';
            lineSpan.textContent = lineText.trimEnd();
            p.appendChild(lineSpan);
            return lineSpan;
        });
        p.classList.add('is-lined');
        return lineEls;
    }

    if (prefersMotion && editorialParagraphs.length) {
        let allLines = [];

        const updateFallbackLineOpacity = () => {
            const vh = window.innerHeight || 800;
            const startY = vh * 0.86;
            const endY = vh * 0.54;
            const span = Math.max(1, startY - endY);

            for (const line of allLines) {
                const rect = line.getBoundingClientRect();
                const centerY = rect.top + rect.height * 0.5;
                const progress = Math.min(1, Math.max(0, (startY - centerY) / span));
                line.style.opacity = (0.38 + progress * 0.62).toFixed(3);
            }
        };

        const buildLines = () => {
            allLines = editorialParagraphs.flatMap((p) => groupParagraphIntoLines(p));
            if (!supportsViewTimeline) {
                updateFallbackLineOpacity();
            }
        };

        if (document.fonts?.ready) {
            document.fonts.ready.then(buildLines);
        } else {
            buildLines();
        }

        let resizeTimer = 0;
        let lastWidth = window.innerWidth;
        window.addEventListener('resize', () => {
            if (window.innerWidth === lastWidth) return;
            lastWidth = window.innerWidth;
            window.clearTimeout(resizeTimer);
            resizeTimer = window.setTimeout(buildLines, 140);
        });

        if (!supportsViewTimeline) {
            let lineTicking = false;
            window.addEventListener('scroll', () => {
                if (!lineTicking) {
                    window.requestAnimationFrame(() => {
                        updateFallbackLineOpacity();
                        lineTicking = false;
                    });
                    lineTicking = true;
                }
            }, { passive: true });
        }
    }

    // 3. Interactive Stacked Ad Creative Deck
    const deckCards = [...document.querySelectorAll('.ad-deck__card')];
    const deckDots = [...document.querySelectorAll('.ad-deck-dot')];
    const deckNum = document.getElementById('ad-deck-num');
    const deckPrev = document.getElementById('ad-deck-prev');
    const deckNext = document.getElementById('ad-deck-next');

    if (deckCards.length) {
        let activeIdx = 0;
        const tilts = [-3, 2.2, -2, 2.5, -1.5];

        const renderDeck = (nextIdx) => {
            activeIdx = (nextIdx + deckCards.length) % deckCards.length;
            deckCards.forEach((card, i) => {
                const offset = (i - activeIdx + deckCards.length) % deckCards.length;
                if (offset === 0) {
                    card.style.transform = 'translate3d(0, 0, 0) scale(1) rotate(0deg)';
                    card.style.opacity = '1';
                    card.style.filter = 'none';
                    card.style.zIndex = String(deckCards.length + 2);
                    card.style.pointerEvents = 'auto';
                    card.inert = false;
                    card.removeAttribute('aria-hidden');
                } else {
                    const depth = offset;
                    const y = Math.min(26, depth * 7);
                    const x = (depth % 2 === 1 ? 1 : -1) * Math.min(18, depth * 5);
                    const scale = Math.max(0.84, 1 - depth * 0.045);
                    const tilt = tilts[i % tilts.length];
                    card.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale}) rotate(${tilt}deg)`;
                    card.style.opacity = String(Math.max(0.5, 1 - depth * 0.14));
                    card.style.filter = `brightness(${Math.max(0.75, 1 - depth * 0.07)})`;
                    card.style.zIndex = String(deckCards.length - depth);
                    card.style.pointerEvents = 'none';
                    card.inert = true;
                    card.setAttribute('aria-hidden', 'true');
                }
            });

            if (deckNum) deckNum.textContent = String(activeIdx + 1);
            deckDots.forEach((dot, i) => {
                dot.classList.toggle('is-active', i === activeIdx);
                dot.setAttribute('aria-pressed', String(i === activeIdx));
            });
        };

        renderDeck(0);

        deckPrev?.addEventListener('click', () => renderDeck(activeIdx - 1));
        deckNext?.addEventListener('click', () => renderDeck(activeIdx + 1));
        deckDots.forEach((dot, i) => {
            dot.addEventListener('click', () => renderDeck(i));
        });
        deckCards.forEach((card) => {
            card.addEventListener('click', (event) => {
                if (event.target.closest('.ad-deck__inspect')) return;
                renderDeck(activeIdx + 1);
            });
        });
    }

    // 4. Horizontal Social Strategy Strip Controls
    const stripTrack = document.getElementById('strategy-track');
    const stripPrev = document.getElementById('strip-prev');
    const stripNext = document.getElementById('strip-next');

    if (stripTrack && stripPrev && stripNext) {
        const scrollStep = () => Math.max(260, stripTrack.clientWidth * 0.7);
        stripPrev.addEventListener('click', () => {
            stripTrack.scrollBy({ left: -scrollStep(), behavior: prefersMotion ? 'smooth' : 'auto' });
        });
        stripNext.addEventListener('click', () => {
            stripTrack.scrollBy({ left: scrollStep(), behavior: prefersMotion ? 'smooth' : 'auto' });
        });
    }

    // 5. Native <dialog> Lightbox
    const lightbox = document.getElementById('creative-lightbox');
    const lightboxImg = document.getElementById('lightbox-img');
    const lightboxTitle = document.getElementById('lightbox-title');
    const lightboxCaption = document.getElementById('lightbox-caption');
    const triggers = [...document.querySelectorAll('[data-creative-src]')];

    if (lightbox && lightboxImg && lightboxTitle && triggers.length) {
        triggers.forEach((btn) => {
            btn.addEventListener('click', (event) => {
                event.stopPropagation();
                lightboxImg.src = btn.dataset.creativeSrc || '';
                lightboxImg.alt = btn.dataset.creativeAlt || '';
                lightboxTitle.textContent = btn.dataset.creativeTitle || 'Spotless Visual';
                if (lightboxCaption) {
                    lightboxCaption.textContent = btn.dataset.creativeCaption || '';
                }
                lightbox.showModal();
            });
        });

        if (!('closedBy' in HTMLDialogElement.prototype)) {
            const isOutside = (event) => {
                const rect = lightbox.getBoundingClientRect();
                return (
                    event.clientX < rect.left ||
                    event.clientX > rect.right ||
                    event.clientY < rect.top ||
                    event.clientY > rect.bottom
                );
            };
            let pressedOutside = false;
            lightbox.addEventListener('pointerdown', (event) => {
                pressedOutside = isOutside(event);
            });
            lightbox.addEventListener('pointerup', (event) => {
                if (pressedOutside && isOutside(event)) {
                    lightbox.close();
                }
            });
        }
    }
})();
