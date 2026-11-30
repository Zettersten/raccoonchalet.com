const storyDialog = document.getElementById('stories-dialog');
const reelDialog = document.getElementById('instagram-reel-dialog');

if (typeof HTMLDialogElement !== 'undefined' && storyDialog instanceof HTMLDialogElement) {
  const openLinks = [document.getElementById('stories-open'), document.getElementById('stories-cover')];
  const cover = document.getElementById('stories-cover');
  const coverImage = document.getElementById('stories-cover-image');
  const coverLabel = document.getElementById('stories-cover-label');
  const status = document.getElementById('stories-status');
  const image = document.getElementById('stories-image');
  const video = document.getElementById('stories-video');
  const counter = document.getElementById('stories-counter');
  const caption = document.getElementById('stories-caption');
  const previous = document.getElementById('stories-prev');
  const next = document.getElementById('stories-next');
  const localTour = {
    mediaType: 'VIDEO',
    src: 'assets/chalet-tour.mp4',
    poster: 'assets/chalet-story-poster.jpg',
    label: 'The chalet · 18-second tour',
    local: true,
  };
  let stories = [localTour];
  let activeIndex = 0;
  let returnFocus = null;

  function localMediaUrl(value, type) {
    const pattern = type === 'VIDEO'
      ? /^assets\/instagram-stories\/[a-z0-9][a-z0-9._-]*\.mp4$/i
      : /^assets\/instagram-stories\/[a-z0-9][a-z0-9._-]*\.(?:jpe?g|png|webp)$/i;
    if (typeof value !== 'string' || !pattern.test(value)) return null;
    const url = new URL(value, document.baseURI);
    return url.origin === location.origin ? value : null;
  }

  function curatedStory(item) {
    if (!item || !['IMAGE', 'VIDEO'].includes(item.mediaType)) return null;
    const src = localMediaUrl(item.src, item.mediaType);
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 100) : '';
    const alt = typeof item.alt === 'string' ? item.alt.trim().slice(0, 200) : '';
    if (!src || !label || (item.mediaType === 'IMAGE' && !alt)) return null;
    return {
      mediaType: item.mediaType,
      src,
      poster: localMediaUrl(item.poster, 'IMAGE'),
      label,
      alt,
      local: false,
    };
  }

  async function loadCuratedStories() {
    try {
      const response = await fetch('instagram-stories.json', { cache: 'no-store' });
      if (!response.ok) return;
      const data = await response.json();
      const selected = Array.isArray(data.stories) ? data.stories.slice(0, 20).map(curatedStory).filter(Boolean) : [];
      if (!selected.length) return;
      stories = [...selected, localTour];
      const label = selected.length === 1 ? 'Watch our Story' : `Watch ${selected.length} Stories`;
      document.querySelector('#stories-open span').textContent = label;
      cover.setAttribute('aria-label', label);
      coverLabel.textContent = selected.length === 1 ? 'One selected Story' : `${selected.length} selected Stories`;
      status.textContent = 'Selected moments from @raccoonchalet are here to revisit.';
      const preview = selected[0];
      if (preview) {
        const previewSource = preview.mediaType === 'IMAGE' ? preview.src : preview.poster;
        if (previewSource) {
          coverImage.src = previewSource;
          coverImage.alt = preview.alt || `Preview of ${preview.label}`;
        }
      }
    } catch {
      // The locally hosted tour remains available if the curated list is unavailable.
    }
  }

  function stopMedia() {
    video.pause();
    video.removeAttribute('src');
    video.load();
    image.removeAttribute('src');
  }

  function showStory(index) {
    if (index < 0 || index >= stories.length) return;
    stopMedia();
    activeIndex = index;
    const story = stories[index];
    counter.textContent = `Story ${index + 1} of ${stories.length}`;
    caption.textContent = story.label;
    previous.disabled = index === 0;
    next.disabled = index === stories.length - 1;
    storyDialog.classList.toggle('has-multiple', stories.length > 1);
    if (story.mediaType === 'VIDEO') {
      image.hidden = true;
      video.hidden = false;
      if (story.poster) video.poster = story.poster;
      else video.removeAttribute('poster');
      video.src = story.src;
      video.load();
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData) {
        video.play().catch(() => {});
      }
    } else {
      video.hidden = true;
      image.hidden = false;
      image.src = story.src;
      image.alt = story.alt;
    }
  }

  for (const link of openLinks) {
    link.addEventListener('click', event => {
      event.preventDefault();
      returnFocus = link;
      storyDialog.showModal();
      showStory(0);
    });
  }
  document.getElementById('stories-close').addEventListener('click', () => storyDialog.close());
  previous.addEventListener('click', () => showStory(activeIndex - 1));
  next.addEventListener('click', () => showStory(activeIndex + 1));
  video.addEventListener('ended', () => {
    if (activeIndex < stories.length - 1) showStory(activeIndex + 1);
  });
  storyDialog.addEventListener('keydown', event => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); showStory(activeIndex - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); showStory(activeIndex + 1); }
  });
  let touchStart = null;
  storyDialog.querySelector('.stories-dialog-media').addEventListener('touchstart', event => {
    const touch = event.changedTouches[0];
    touchStart = touch ? { x: touch.clientX, y: touch.clientY } : null;
  }, { passive: true });
  storyDialog.querySelector('.stories-dialog-media').addEventListener('touchend', event => {
    const touch = event.changedTouches[0];
    if (!touch || !touchStart) return;
    const dx = touch.clientX - touchStart.x;
    const dy = touch.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    showStory(activeIndex + (dx < 0 ? 1 : -1));
  }, { passive: true });
  storyDialog.addEventListener('close', () => {
    stopMedia();
    returnFocus?.focus();
  });

  loadCuratedStories();
}

if (typeof HTMLDialogElement !== 'undefined' && reelDialog instanceof HTMLDialogElement) {
  const frame = document.getElementById('instagram-reel-frame');
  const title = document.getElementById('instagram-reel-title');
  const source = document.getElementById('instagram-reel-source');
  let returnLink = null;
  const reels = [
    { id: 'instagram-ski-reel-open', shortcode: 'DgGVmlohF_5', title: 'Ski day at Bryce' },
    { id: 'instagram-reel-open', shortcode: 'Df83xRqhKj9', title: 'The chalet tour' },
  ];
  for (const reel of reels) {
    const link = document.getElementById(reel.id);
    link.addEventListener('click', event => {
      event.preventDefault();
      returnLink = link;
      title.textContent = `${reel.title} · @raccoonchalet`;
      source.href = link.href;
      frame.title = `${reel.title} on Instagram`;
      frame.src = `https://www.instagram.com/reel/${reel.shortcode}/embed/`;
      reelDialog.showModal();
    });
  }
  document.getElementById('instagram-reel-close').addEventListener('click', () => reelDialog.close());
  reelDialog.addEventListener('close', () => {
    frame.removeAttribute('src');
    returnLink?.focus();
  });
}
