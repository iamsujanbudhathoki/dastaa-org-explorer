(function () {
  const path = window.location.pathname;
  const isV1 = path.includes('/v1/');
  const currentVersion = isV1 ? 'v1' : 'v2';
  const file = path.split('/').pop() || 'index.html';

  const wrap = document.createElement('div');
  wrap.className = 'version-float';
  wrap.innerHTML = `
    <label for="dastaaUiVersion">UI Version</label>
    <select id="dastaaUiVersion" aria-label="Select UI version">
      <option value="v1" ${currentVersion === 'v1' ? 'selected' : ''}>V1 — Default DASTAA + Superadmin</option>
      <option value="v2" ${currentVersion === 'v2' ? 'selected' : ''}>V2 — Multi-Dashboard &amp; Row-Scope</option>
    </select>
  `;

  document.body.appendChild(wrap);

  const select = document.getElementById('dastaaUiVersion');
  select.addEventListener('change', function () {
    const targetVersion = this.value;
    if (targetVersion === currentVersion) return;

    if (targetVersion === 'v1') {
      const v1Map = {
        'index.html': 'index.html',
        'superadmin-dashboard.html': 'superadmin-dashboard.html',
        'default-dashboard.html': 'default-dashboard.html',
        'invite-row-scope.html': 'invite-member.html',
      };
      const targetFile = v1Map[file] || 'index.html';
      window.location.href = `../v1/${targetFile}`;
    } else {
      const v2Map = {
        'index.html': 'index.html',
        'superadmin-dashboard.html': 'superadmin-dashboard.html',
        'default-dashboard.html': 'default-dashboard.html',
        'invite-member.html': 'invite-row-scope.html',
      };
      const targetFile = v2Map[file] || 'index.html';
      window.location.href = `../v2/${targetFile}`;
    }
  });
})();
