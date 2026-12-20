(() => {
  const namespace = 'ma-upload';
  const maximumSize = 15 * 1024 * 1024;
  const uploadIcon = '<svg width="25" height="25" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M12 15V3m-4.5 4.5L12 3l4.5 4.5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function getFileServiceOrigin(configured) {
    if (configured === '') return window.location.origin;
    if (typeof configured !== 'string') return null;
    try {
      const url = new URL(configured);
      if (url.protocol === 'https:' && !url.username && !url.password &&
          url.pathname === '/' && !url.search && !url.hash) return url.origin;
    } catch {
      // Invalid origins keep the archive available in browse-only mode.
    }
    return null;
  }

  const origin = getFileServiceOrigin(window.YANSHU_API_ORIGIN);
  const papersUrl = origin ? new URL('/api/papers', origin).href : null;
  window.yanshuPapersUrl = papersUrl;

  window.openPaperUpload = function (defaults = {}) {
    if (document.getElementById(namespace)) return;
    const dialog = document.createElement('dialog');
    dialog.id = namespace;
    dialog.setAttribute('aria-labelledby', 'ma-upload-title');
    const maxYear = new Date().getUTCFullYear() + 1;
    dialog.innerHTML = `
      <form class="mau-form" method="post" enctype="multipart/form-data">
        <header class="mau-header">
          <h2 id="ma-upload-title">上传真题</h2>
          <button class="mau-icon-button" type="button" data-dismiss aria-label="关闭上传窗口">
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m5 5 10 10M15 5 5 15"/></svg>
          </button>
        </header>
        <div class="mau-body">
          ${papersUrl ? '' : '<p class="mau-offline mau-wide" role="status">文件服务尚未连接，暂不能上传。</p>'}
          <div class="mau-field mau-wide">
            <span id="mau-file-label" class="mau-label">真题文件</span>
            <input name="file" type="file" accept="application/pdf,.pdf" hidden>
            <button type="button" class="mau-drop" aria-labelledby="mau-file-label mau-file-name" aria-describedby="mau-file-hint">
              <span class="mau-upload-icon">${uploadIcon}</span>
              <span class="mau-drop-info">
                <strong id="mau-file-name">点击选择或拖入 PDF</strong>
                <small id="mau-file-hint">单个文件，最大 15 MB</small>
              </span>
            </button>
          </div>
          <label class="mau-field mau-wide"><span>真题标题</span>
            <input name="title" required maxlength="100" placeholder="如：北京大学数学分析考研真题">
          </label>
          <label class="mau-field"><span>招生院校</span>
            <input name="school" required maxlength="60" placeholder="请输入院校全名">
          </label>
          <label class="mau-field"><span>考试年份</span>
            <input name="year" type="number" min="1978" max="${maxYear}" step="1" required inputmode="numeric" placeholder="如：2025">
          </label>
          <label class="mau-field"><span>考试科目</span>
            <input name="subject" list="mau-subjects" required maxlength="40" placeholder="选择或输入科目">
            <datalist id="mau-subjects"><option value="数学分析"></option><option value="高等代数"></option><option value="解析几何"></option><option value="概率论"></option></datalist>
          </label>
          <label class="mau-field"><span>科目代码 <small>选填</small></span>
            <input name="courseCode" inputmode="numeric" maxlength="3" pattern="[0-9]{3}" placeholder="三位数字">
          </label>
          <label class="mau-field"><span>资料类型</span>
            <select name="kind"><option>试题</option><option>试题及解析</option><option>答案解析</option></select>
          </label>
          <label class="mau-field"><span>上传者昵称 <small>选填</small></span>
            <input name="sourceName" maxlength="48" placeholder="社区上传">
          </label>
          <p class="mau-error mau-wide" role="alert" hidden></p>
        </div>
        <footer class="mau-footer">
          <button type="button" class="mau-secondary" data-dismiss>取消</button>
          <button type="submit" class="mau-submit">上传真题</button>
        </footer>
      </form>`;
    document.body.append(dialog);
    const form = dialog.querySelector('form');
    for (const key of ['title', 'school', 'subject', 'year', 'courseCode']) {
      if (defaults[key] != null) form.elements.namedItem(key).value = String(defaults[key]);
    }
    const picker = form.elements.file;
    const dropZone = form.querySelector('.mau-drop');
    const name = form.querySelector('#mau-file-name');
    const hint = form.querySelector('#mau-file-hint');
    const error = form.querySelector('.mau-error');
    const submit = form.querySelector('.mau-submit');
    if (!papersUrl) {
      for (const control of form.elements) {
        if (!control.hasAttribute('data-dismiss')) control.disabled = true;
      }
    }
    let file = null;
    let pending = false;
    let dragDepth = 0;

    const showError = (message = '') => {
      error.textContent = message;
      error.hidden = !message;
      if (message) error.scrollIntoView({ block: 'nearest' });
    };

    function selectFile(files) {
      if (!papersUrl || pending) return;
      const candidate = files[0];
      if (!candidate) return;
      let message = '';
      if (files.length !== 1) message = '请一次上传一份 PDF。';
      else if (!candidate.size) message = '文件为空，请重新选择。';
      else if (candidate.size > maximumSize) message = '文件大小不能超过 15 MB。';
      else if (!/\.pdf$/i.test(candidate.name) && candidate.type !== 'application/pdf') message = '请选择 PDF 格式的文件。';
      file = message ? null : candidate;
      picker.value = '';
      name.textContent = file ? file.name : '点击选择或拖入 PDF';
      hint.textContent = file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB · 点击更换文件` : '单个文件，最大 15 MB';
      dropZone.classList.toggle('mau-has-file', Boolean(file));
      dropZone.setAttribute('aria-invalid', String(Boolean(message)));
      showError(message);
    }

    dropZone.addEventListener('click', () => picker.click());
    picker.addEventListener('change', () => selectFile(picker.files));
    dropZone.addEventListener('dragenter', event => {
      event.preventDefault();
      if (papersUrl && !pending) {
        dragDepth += 1;
        dropZone.classList.add('mau-over');
      }
    });
    dropZone.addEventListener('dragover', event => {
      event.preventDefault();
      event.dataTransfer.dropEffect = papersUrl && !pending ? 'copy' : 'none';
    });
    dropZone.addEventListener('dragleave', () => {
      dragDepth = Math.max(dragDepth - 1, 0);
      if (!dragDepth) dropZone.classList.remove('mau-over');
    });
    dropZone.addEventListener('drop', event => {
      event.preventDefault();
      dragDepth = 0;
      dropZone.classList.remove('mau-over');
      selectFile(event.dataTransfer.files);
    });
    dialog.querySelectorAll('[data-dismiss]').forEach(button => {
      button.addEventListener('click', () => { if (!pending) dialog.close(); });
    });
    dialog.addEventListener('cancel', event => { if (pending) event.preventDefault(); });
    dialog.addEventListener('close', () => dialog.remove(), { once: true });

    function setPending(state) {
      pending = state;
      form.setAttribute('aria-busy', String(state));
      for (const control of form.elements) control.disabled = state;
      submit.textContent = state ? '正在上传…' : '上传真题';
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!papersUrl || pending) return;
      if (!file) {
        dropZone.focus();
        dropZone.setAttribute('aria-invalid', 'true');
        showError('请先选择要上传的 PDF。');
        return;
      }
      const data = new FormData(form);
      data.set('file', file, file.name);
      setPending(true);
      showError();
      try {
        const response = await fetch(papersUrl, { method: 'POST', body: data });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.paper) throw new Error(result.error || '上传未完成，请稍后重试。');
        dialog.close();
        window.dispatchEvent(new CustomEvent('paper-uploaded', { detail: result.paper }));
        window.notifyUser?.(result.duplicate ? '这份真题已收录，可在真题库中查看。' : '真题上传成功，已加入真题库。');
      } catch (problem) {
        setPending(false);
        showError(problem instanceof TypeError ? '网络连接失败，请检查网络后重试。' : problem.message);
        submit.focus({ preventScroll: true });
      }
    });
    dialog.showModal();
  };
})();
