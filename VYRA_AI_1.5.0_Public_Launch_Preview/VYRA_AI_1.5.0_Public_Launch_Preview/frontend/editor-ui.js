/* VYRA 1.3.1 workspace controls: focused inspector tabs, fullscreen preview and shortcuts. */
(() => {
  const inspector = document.querySelector('.editor-inspector-panel');
  if (!inspector) return;
  const children = [...inspector.children];
  const groups = [];
  let current = null;
  for (const node of children) {
    if (node.classList?.contains('workspace-kicker')) {
      current = { title: node.textContent.trim(), nodes: [node] };
      groups.push(current);
    } else if (current) current.nodes.push(node);
  }
  if (groups.length >= 2) {
    const nav = document.createElement('div');
    nav.className = 'inspector-tabs';
    nav.setAttribute('role', 'tablist');
    nav.setAttribute('aria-label', 'Editing tool categories');
    const panels = document.createElement('div');
    panels.className = 'inspector-tab-panels';
    const names = [
      ['◫', 'Clip'], ['◉', 'Color'], ['▧', 'Frame'],
      ['↗', 'Motion'], ['T', 'Titles'], ['⇩', 'Export']
    ];
    const activate = index => {
      panels.querySelectorAll('.inspector-tab-panel').forEach((panel, i) => panel.hidden = i !== index);
      nav.querySelectorAll('.inspector-tab').forEach((button, i) => {
        button.classList.toggle('active', i === index);
        button.setAttribute('aria-selected', i === index ? 'true' : 'false');
        button.tabIndex = i === index ? 0 : -1;
      });
    };
    groups.forEach((group, index) => {
      const panel = document.createElement('section');
      panel.className = 'inspector-tab-panel';
      panel.dataset.panel = String(index);
      panel.hidden = index !== 0;
      group.nodes.forEach(node => panel.appendChild(node));
      panels.appendChild(panel);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'inspector-tab' + (index === 0 ? ' active' : '');
      const [symbol, label] = names[index] || ['•', group.title];
      button.innerHTML = `<span aria-hidden="true">${symbol}</span><b>${label}</b>`;
      button.setAttribute('role', 'tab');
      button.setAttribute('aria-selected', index === 0 ? 'true' : 'false');
      button.setAttribute('aria-controls', `vyra-inspector-panel-${index}`);
      button.id = `vyra-inspector-tab-${index}`;
      panel.id = `vyra-inspector-panel-${index}`;
      button.addEventListener('click', () => activate(index));
      button.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? groups.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : groups.length - 1)) % groups.length;
        activate(next);
        nav.querySelectorAll('.inspector-tab')[next].focus();
      });
      nav.appendChild(button);
    });
    const heading = inspector.querySelector(':scope > h3');
    if (heading) heading.textContent = 'Inspector';
    inspector.append(nav, panels);
  }

  // Media-library rail: show imported video and audio assets in a dedicated place.
  const quickImport = document.getElementById('libraryQuickImport');
  const libraryAssets = document.getElementById('libraryAssets');
  const transferFiles = (files, input) => {
    if (!files.length || !input) return;
    const dt = new DataTransfer(); files.forEach(file => dt.items.add(file));
    input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
  };
  quickImport?.addEventListener('change', () => {
    const files = [...(quickImport.files || [])];
    transferFiles(files.filter(f => f.type.startsWith('video/')), document.getElementById('videoFile'));
    transferFiles(files.filter(f => f.type.startsWith('audio/')), document.getElementById('audioFiles'));
    const imageFiles = files.filter(f => f.type.startsWith('image/'));
    if (imageFiles.length) {
      const status = document.getElementById('editorStatus');
      if (status) status.textContent = 'Image assets imported to the library panel are not yet composited into the video export.';
    }
    quickImport.value = '';
  });
  const refreshLibrary = () => {
    if (!libraryAssets) return;
    const rows = [];
    document.querySelectorAll('#videoTracks .timeline-clip').forEach((el, i) => rows.push({type:'VIDEO',name:el.textContent.trim() || `Video ${i+1}`,icon:'▣'}));
    document.querySelectorAll('#audioTracks .audio-placeholder').forEach((el, i) => rows.push({type:'AUDIO',name:el.textContent.trim().replace(/^♫\s*/, '') || `Audio ${i+1}`,icon:'♫'}));
    libraryAssets.innerHTML = rows.length ? rows.map(x => `<div class="library-item"><span>${x.icon}</span><div style="min-width:0"><b title="${x.name.replace(/"/g,'&quot;')}">${x.name.replace(/</g,'&lt;')}</b><small>${x.type} ASSET</small></div></div>`).join('') : '<div class="library-empty"><span>▧</span><b>No media yet</b><small>Import files to see them here.</small></div>';
  };
  const tracks = document.getElementById('videoTracks'); const audio = document.getElementById('audioTracks');
  if (tracks && window.MutationObserver) new MutationObserver(refreshLibrary).observe(tracks, {childList:true,subtree:true,characterData:true});
  if (audio && window.MutationObserver) new MutationObserver(refreshLibrary).observe(audio, {childList:true,subtree:true,characterData:true});
  refreshLibrary();

  const stage = document.getElementById('editorStage');
  const transport = document.querySelector('.editor-transport');
  if (stage && transport && !document.getElementById('previewFullscreen')) {
    const fullscreen = document.createElement('button');
    fullscreen.type = 'button';
    fullscreen.id = 'previewFullscreen';
    fullscreen.className = 'control-button fullscreen-control';
    fullscreen.textContent = '⛶ Fullscreen';
    fullscreen.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) await stage.requestFullscreen();
        else await document.exitFullscreen();
      } catch (error) {
        const status = document.getElementById('editorStatus');
        if (status) status.textContent = 'Fullscreen preview is not available in this browser.';
      }
    });
    transport.appendChild(fullscreen);
  }

  document.addEventListener('keydown', event => {
    const target = event.target;
    const typing = target && (target.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(target.tagName));
    if (typing || event.repeat || event.altKey || event.metaKey) return;
    if (event.code === 'Space' && target?.tagName !== 'BUTTON' && target?.tagName !== 'A') {
      event.preventDefault();
      document.getElementById('playPause')?.click();
    }
    if ((event.ctrlKey || event.shiftKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      document.getElementById('previewFullscreen')?.click();
    }
  });
})();
