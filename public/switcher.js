(function () {
  const path = window.location.pathname;
  const isVisualize = path.includes('/visualize');
  const isV1 = path.includes('/v1/');
  const isV2 = path.includes('/v2/');
  const currentVersion = isV1 ? 'v1' : isV2 ? 'v2' : 'v3';
  const file = path.split('/').pop() || 'index.html';
  const STORAGE_KEY = 'dastaa_prd_v3_context';

  function getStoredContext() {
    try {
      const val = localStorage.getItem(STORAGE_KEY);
      return val === 'education' ? 'education' : 'health';
    } catch {
      return 'health';
    }
  }

  function setStoredContext(ctx) {
    try {
      localStorage.setItem(STORAGE_KEY, ctx);
    } catch {
      // ignore storage errors
    }
  }

  let currentContext = getStoredContext();
  window.getDastaaContext = function () {
    return currentContext;
  };

  const showContext = currentVersion === 'v3' && !isVisualize;
  const wrap = document.createElement('div');
  wrap.className = 'version-float';
  wrap.innerHTML = `
    ${
      showContext
        ? `<div style="display:flex;align-items:center;gap:6px;">
             <label for="dastaaContextSelect">Context</label>
             <select id="dastaaContextSelect" aria-label="Select domain context">
               <option value="health" ${currentContext === 'health' ? 'selected' : ''}>Health</option>
               <option value="education" ${currentContext === 'education' ? 'selected' : ''}>Education</option>
             </select>
           </div>
           <span style="color:rgba(255,255,255,0.28);">|</span>`
        : ''
    }
    <div style="display:flex;align-items:center;gap:6px;">
      <label for="dastaaUiVersion">PRD Version</label>
      <select id="dastaaUiVersion" aria-label="Select PRD version">
        <option value="v1" ${currentVersion === 'v1' ? 'selected' : ''}>V1 — RBAC (Roles &amp; Permissions)</option>
        <option value="v2" ${currentVersion === 'v2' ? 'selected' : ''}>V2 — Multi-Level Modular IAM</option>
        <option value="v3" ${currentVersion === 'v3' ? 'selected' : ''}>V3 — 4 Dashboard Types &amp; Scopes</option>
      </select>
    </div>
  `;

  document.body.appendChild(wrap);

  function applyDeclarativeContext(ctx) {
    const textAttr = ctx === 'education' ? 'data-ctx-edu' : 'data-ctx-health';
    document.querySelectorAll('[data-ctx-health][data-ctx-edu]').forEach(el => {
      el.textContent = el.getAttribute(textAttr);
    });
    const htmlAttr = ctx === 'education' ? 'data-ctx-edu-html' : 'data-ctx-health-html';
    document.querySelectorAll('[data-ctx-health-html][data-ctx-edu-html]').forEach(el => {
      el.innerHTML = el.getAttribute(htmlAttr);
    });
  }

  function notifyContext(ctx) {
    applyDeclarativeContext(ctx);
    if (typeof window.onDastaaContextChange === 'function') {
      window.onDastaaContextChange(ctx);
    }
    window.dispatchEvent(new CustomEvent('dastaa:context-change', { detail: { context: ctx } }));
  }

  const contextSelect = document.getElementById('dastaaContextSelect');
  if (contextSelect) {
    contextSelect.addEventListener('change', function () {
      currentContext = this.value === 'education' ? 'education' : 'health';
      setStoredContext(currentContext);
      notifyContext(currentContext);
    });
    notifyContext(currentContext);
  }

  const select = document.getElementById('dastaaUiVersion');
  select.addEventListener('change', function () {
    const targetVersion = this.value;
    if (targetVersion === currentVersion) return;

    if (isVisualize) {
      window.location.href = `/${targetVersion}/visualize/index.html`;
      return;
    }

    if (targetVersion === 'v1' || targetVersion === 'v2') {
      const map = {
        'index.html': 'index.html',
        'superadmin-dashboard.html': 'superadmin-dashboard.html',
        'default-dashboard.html': 'default-dashboard.html',
        'invite-member.html': 'invite-member.html',
        'invite-row-scope.html': 'invite-member.html',
      };
      const targetFile = map[file] || 'index.html';
      window.location.href = `/${targetVersion}/${targetFile}`;
    } else {
      const v3Map = {
        'index.html': 'index.html',
        'superadmin-dashboard.html': 'superadmin-dashboard.html',
        'default-dashboard.html': 'default-dashboard.html',
        'invite-member.html': 'invite-row-scope.html',
        'invite-row-scope.html': 'invite-row-scope.html',
      };
      const targetFile = v3Map[file] || 'index.html';
      window.location.href = `/v3/${targetFile}`;
    }
  });
})();
