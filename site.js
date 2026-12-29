(() => {
  'use strict';

  const ready = (callback) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', callback, { once: true });
    } else {
      callback();
    }
  };

  ready(() => {
    const currentPage = (window.location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const primaryNav = document.querySelector('#primary-nav');
    const menuToggle = document.querySelector('.menu-toggle');

    // Keep the primary navigation useful on both section landing pages and their child pages.
    const pageSections = {
      'index.html': 'home',
      'about.html': 'product',
      'features.html': 'product',
      'video-downloader.html': 'product',
      'pdf-tools.html': 'product',
      'image-tools.html': 'product',
      'video-tools.html': 'product',
      'file-library.html': 'product',
      'formats.html': 'product',
      'tour.html': 'explore',
      'screenshots.html': 'explore',
      'tool-finder.html': 'explore',
      'download.html': 'download',
      'releases.html': 'download',
      'notifications.html': 'download',
      'docs.html': 'documentation',
      'help.html': 'documentation',
      'tutorials.html': 'documentation',
      'faq.html': 'documentation',
      'security.html': 'trust',
      'privacy.html': 'trust',
      'terms.html': 'trust',
      'dependencies.html': 'trust',
      'accessibility.html': 'trust',
      'compatibility.html': 'documentation',
      'support.html': 'support',
      'bug-report.html': 'support',
      'feature-request.html': 'support',
      'roadmap.html': 'support'
    };

    const activeSection = pageSections[currentPage];
    primaryNav?.querySelectorAll('a[href]').forEach((link) => {
      const destination = (link.getAttribute('href') || '').split(/[?#]/, 1)[0].toLowerCase();
      if (destination === currentPage) {
        link.setAttribute('aria-current', 'page');
      } else if (activeSection && destination && pageSections[destination] === activeSection) {
        link.setAttribute('aria-current', 'location');
      }
    });

    // Keep the mobile menu's visible and accessible states in sync.
    const setMenuOpen = (open) => {
      if (!menuToggle || !primaryNav) return;
      menuToggle.setAttribute('aria-expanded', String(open));
      menuToggle.setAttribute(
        'aria-label',
        open ? 'Close primary navigation' : 'Open primary navigation'
      );
      primaryNav.classList.toggle('is-open', open);
      menuToggle.textContent = open ? 'Close' : 'Menu';
    };

    menuToggle?.addEventListener('click', () => {
      const open = menuToggle.getAttribute('aria-expanded') !== 'true';
      setMenuOpen(open);
      if (open) primaryNav?.querySelector('a')?.focus();
    });

    primaryNav?.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('a')) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && menuToggle?.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menuToggle.focus();
      }
    });

    document.addEventListener('click', (event) => {
      if (
        menuToggle?.getAttribute('aria-expanded') === 'true' &&
        event.target instanceof Node &&
        !primaryNav?.contains(event.target) &&
        !menuToggle.contains(event.target)
      ) {
        setMenuOpen(false);
      }
    });

    // Close the compact menu when the viewport returns to the desktop navigation layout.
    const compactNavigation = window.matchMedia('(max-width: 1120px)');
    compactNavigation.addEventListener?.('change', (event) => {
      if (!event.matches) setMenuOpen(false);
    });

    // Screenshot dialog: preserve native dialog semantics and restore trigger focus on close.
    const dialog = document.querySelector('.image-dialog');
    if (dialog instanceof HTMLDialogElement && typeof dialog.showModal === 'function') {
      const dialogImage = dialog.querySelector('img');
      const closeButton = dialog.querySelector('.dialog-close');
      let lastTrigger = null;

      document.querySelectorAll('[data-full]').forEach((trigger) => {
        trigger.addEventListener('click', () => {
          if (!(dialogImage instanceof HTMLImageElement)) return;
          lastTrigger = trigger;
          dialogImage.src = trigger.dataset.full || '';
          dialogImage.alt = trigger.dataset.alt || 'Enlarged application screenshot';
          if (!dialog.open) dialog.showModal();
          closeButton?.focus();
        });
      });

      closeButton?.addEventListener('click', () => dialog.close());
      dialog.addEventListener('click', (event) => {
        if (event.target === dialog) dialog.close();
      });
      dialog.addEventListener('close', () => lastTrigger?.focus());
    }

    // Documentation search filters complete heading-led sections, not isolated paragraphs.
    const docsSearch = document.querySelector('#docs-search');
    if (docsSearch) {
      const content = document.querySelector('.help-content');
      const status = document.querySelector('#docs-search-status');
      const sections = [];
      let section = null;

      [...(content?.children || [])].forEach((element) => {
        if (element.matches('h2')) {
          section = { elements: [element] };
          sections.push(section);
        } else if (section) {
          section.elements.push(element);
        }
      });

      docsSearch.addEventListener('input', () => {
        const query = docsSearch.value.trim().toLocaleLowerCase();
        let matches = 0;

        sections.forEach((item) => {
          const text = item.elements
            .map((element) => element.textContent || '')
            .join(' ')
            .toLocaleLowerCase();
          const visible = !query || text.includes(query);
          item.elements.forEach((element) => { element.hidden = !visible; });
          if (visible && query) matches += 1;
        });

        if (status) {
          status.textContent = query
            ? `${matches} matching documentation section${matches === 1 ? '' : 's'}.`
            : 'Search all documentation topics.';
        }
      });
    }

    // Tool finder search.
    const toolSearch = document.querySelector('#tool-search');
    if (toolSearch) {
      const tools = [...document.querySelectorAll('[data-tool-list] a')];
      const empty = document.querySelector('.tool-finder .faq-empty');
      const status = document.querySelector('#tool-search-status');

      toolSearch.addEventListener('input', () => {
        const query = toolSearch.value.trim().toLocaleLowerCase();
        let count = 0;

        tools.forEach((tool) => {
          const searchableText = `${tool.textContent} ${tool.dataset.search || ''}`.toLocaleLowerCase();
          const matches = searchableText.includes(query);
          tool.hidden = !matches;
          if (matches) count += 1;
        });

        if (empty) empty.hidden = count > 0;
        if (status) {
          status.textContent = query
            ? `${count} matching tool${count === 1 ? '' : 's'}.`
            : `${count} tools available.`;
        }
      });
    }

    // FAQ search hides unmatched questions and any group left with no visible question.
    const faqSearch = document.querySelector('#faq-search');
    if (faqSearch) {
      const groups = [...document.querySelectorAll('.faq-group')];
      const empty = document.querySelector('.faq-empty');
      const items = groups.flatMap((group) => [...group.querySelectorAll('details')]);

      faqSearch.addEventListener('input', () => {
        const query = faqSearch.value.trim().toLocaleLowerCase();
        let count = 0;

        items.forEach((item) => {
          const matches = !query || item.textContent.toLocaleLowerCase().includes(query);
          item.hidden = !matches;
          if (matches) count += 1;
        });

        groups.forEach((group) => {
          group.hidden = !group.querySelector('details:not([hidden])');
        });

        if (empty) empty.hidden = count > 0;
      });
    }
  });
})();

// Feedback form: builds an email draft; the site itself sends and stores nothing.
document.getElementById('feedback-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(event.target);
  const subject = encodeURIComponent('MediaContentHub feedback: ' + data.get('type'));
  location.href = 'mailto:rajankumar7127621@gmail.com?subject=' + subject + '&body=' + encodeURIComponent(data.get('message'));
});
