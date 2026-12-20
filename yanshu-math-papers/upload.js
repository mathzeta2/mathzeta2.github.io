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
  const alternateOrigin = window.YANSHU_API_FALLBACK_ORIGIN && getFileServiceOrigin(window.YANSHU_API_FALLBACK_ORIGIN);
  const alternateUrl = alternateOrigin ? new URL('/api/papers', alternateOrigin).href : null;
  const endpoints = [...new Set([papersUrl, alternateUrl].filter(Boolean))];
  window.yanshuPapersUrl = papersUrl;

  function preferredUrl() {
    return endpoints.includes(window.yanshuPreferredPapersUrl) ? window.yanshuPreferredPapersUrl : null;
  }

  async function fingerprint(file) {
    const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  // The blog service worker caches plain GET requests. Only trust live results
  // when deciding whether it is safe to skip sending a file.
  async function readCatalog(url, signal) {
    const response = await fetch(url + '?check=' + Date.now(), {cache: 'no-store', signal});
    if (!response.ok) throw new Error();
    const {papers} = await response.json();
    if (!Array.isArray(papers)) throw new Error();
    return {url, papers};
  }

  function matchingPaper(catalog, id, size) {
    return id && catalog?.papers.find(paper => paper?.id === id && paper.size === size &&
      typeof paper.title === 'string' && Number.isInteger(paper.year) &&
      typeof paper.school === 'string' && typeof paper.subject === 'string');
  }

  async function probeRoutes(controller) {
    const timer = setTimeout(() => controller.abort(), 4000);
    try {
      return await Promise.any(endpoints.map(url => readCatalog(url, controller.signal)));
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      controller.abort();
    }
  }

  // A lost response does not necessarily mean the server failed to save the PDF.
  async function confirmUpload(url, id, size, signal) {
    if (!id || signal.aborted || navigator.onLine === false) return null;
    const check = new AbortController();
    const cancel = () => check.abort();
    signal.addEventListener('abort', cancel, {once: true});
    const timer = setTimeout(cancel, 1800);
    try {
      return matchingPaper(await readCatalog(url, check.signal), id, size);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }

  function receipt(status, result) {
    const ok = status >= 200 && status < 300;
    if (ok && /^[a-f0-9]{64}$/.test(result?.paper?.id)) return {result};
    const retryable = ok || status === 0 || status === 408 || status >= 500;
    const message = typeof result?.error === 'string' ? result.error : (
      status === 413 ? '文件过大，请选择不超过 15 MB 的 PDF。' :
      status === 429 ? '提交过于频繁，请稍后重试。' :
      '上传服务未能确认收录，请稍后重试。'
    );
    return {retryable, message};
  }

  function sendFile(url, data, id, size, signal, report) {
    return new Promise(resolve => {
      const request = new XMLHttpRequest();
      let timer;
      let checkTimer;
      let bytesSent = 0;
      let awaitingReceipt = false;
      let settled = false;

      function finish(reply) {
        if (settled) return;
        settled = true;
        clearTimeout(checkTimer);
        clearTimeout(timer);
        signal.removeEventListener('abort', cancel);
        resolve(reply);
      }
      function cancel() {
        finish({retryable: false, message: '已停止等待。'});
        request.abort();
      }
      function resetDeadline() {
        clearTimeout(timer);
        timer = setTimeout(() => {
          const message = awaitingReceipt ? '等待服务器确认超时，可重新上传同一文件。' : '上传长时间没有进展，请重试。';
          finish({retryable: true, message});
          request.abort();
        }, awaitingReceipt ? 60000 : trackProgress && !bytesSent && endpoints.length > 1 ? 12000 : 35000);
      }
      function waitForReceipt() {
        if (settled || awaitingReceipt) return;
        awaitingReceipt = true;
        resetDeadline();
        report('已发送，等待服务器确认…');
        scheduleConfirmation();
      }
      function networkError() {
        const message = navigator.onLine === false ? '网络已断开，恢复连接后可直接重试。' : '暂时连不上上传服务，请稍后重试。';
        finish({retryable: true, message});
      }

      if (signal.aborted) { cancel(); return; }
      signal.addEventListener('abort', cancel, {once: true});
      function progress(event) {
        if (settled || awaitingReceipt || event.loaded <= bytesSent) return;
        bytesSent = event.loaded;
        if (event.lengthComputable && event.total > 0) {
          if (event.loaded >= event.total) { waitForReceipt(); return; }
          report('已发送 ' + Math.floor(event.loaded * 100 / event.total) + '%');
        }
        resetDeadline();
      }
      // Upload listeners force a CORS preflight. Keep small cross-origin
      // FormData posts simple and retain byte progress for larger files.
      const trackProgress = size >= 1024 * 1024 || new URL(url).origin === window.location.origin;
      if (trackProgress) {
        request.upload.onprogress = progress;
        request.upload.onload = waitForReceipt;
      } else {
        report('正在发送文件…');
        scheduleConfirmation();
      }
      function scheduleConfirmation() {
        if (!id) return;
        checkTimer = setTimeout(async () => {
          const paper = await confirmUpload(url, id, size, signal);
          if (paper && !settled) {
            finish({result: {paper}});
            request.abort();
          }
        }, 6000);
      }
      request.onload = () => finish(receipt(request.status, request.response));
      request.onerror = networkError;
      request.onabort = networkError;
      try {
        request.open('POST', url);
        request.responseType = 'json';
        resetDeadline();
        request.send(data);
      } catch {
        networkError();
      }
    });
  }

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
          ${endpoints.length ? '' : '<p class="mau-offline mau-wide" role="status">文件服务尚未连接，暂不能上传。</p>'}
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
          <span class="mau-transfer" role="status"></span>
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
    const transfer = form.querySelector('.mau-transfer');
    const cancelButton = form.querySelector('.mau-secondary');
    if (!endpoints.length) {
      for (const control of form.elements) {
        if (!control.hasAttribute('data-dismiss')) control.disabled = true;
      }
    }
    let file = null;
    let current = null;
    let dragDepth = 0;
    const probeController = new AbortController();
    let catalog = null;
    let fileId = null;
    // Warm both connections during form entry without blocking submission.
    probeRoutes(probeController).then(result => { catalog = result; });

    const showError = (message = '') => {
      error.textContent = message;
      error.hidden = !message;
      if (message) error.scrollIntoView({ block: 'nearest' });
    };

    function selectFile(files) {
      if (!endpoints.length || current) return;
      const candidate = files[0];
      if (!candidate) return;
      let message = '';
      if (files.length !== 1) message = '请一次上传一份 PDF。';
      else if (!candidate.size) message = '文件为空，请重新选择。';
      else if (candidate.size > maximumSize) message = '文件大小不能超过 15 MB。';
      else if (!/\.pdf$/i.test(candidate.name) && candidate.type !== 'application/pdf') message = '请选择 PDF 格式的文件。';
      file = message ? null : candidate;
      fileId = file && fingerprint(file).catch(() => null);
      picker.value = '';
      name.textContent = file ? file.name : '点击选择或拖入 PDF';
      hint.textContent = file ? `${(file.size / (1024 * 1024)).toFixed(2)} MB · 点击更换文件` : '单个文件，最大 15 MB';
      dropZone.classList.toggle('mau-has-file', Boolean(file));
      dropZone.setAttribute('aria-invalid', String(Boolean(message)));
      transfer.textContent = '';
      showError(message);
    }

    dropZone.addEventListener('click', () => picker.click());
    picker.addEventListener('change', () => selectFile(picker.files));
    dropZone.addEventListener('dragenter', event => {
      event.preventDefault();
      if (endpoints.length && !current) {
        dragDepth += 1;
        dropZone.classList.add('mau-over');
      }
    });
    dropZone.addEventListener('dragover', event => {
      event.preventDefault();
      event.dataTransfer.dropEffect = endpoints.length && !current ? 'copy' : 'none';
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
      button.addEventListener('click', () => { if (current) stopWaiting(); else dialog.close(); });
    });
    dialog.addEventListener('cancel', event => {
      if (current) { event.preventDefault(); stopWaiting(); }
    });
    dialog.addEventListener('close', () => {
      current?.abort();
      probeController.abort();
      dialog.remove();
    }, {once: true});

    function stopWaiting() {
      current.abort();
      current = null;
      setPending(false);
      transfer.textContent = '已停止等待，文件和表单已保留。';
      submit.focus({preventScroll: true});
    }

    function setPending(state) {
      form.setAttribute('aria-busy', String(state));
      for (const control of form.elements) control.disabled = state && control !== cancelButton;
      cancelButton.textContent = state ? '停止等待' : '取消';
      submit.textContent = state ? '正在上传…' : '上传真题';
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!endpoints.length || current) return;
      if (!file) {
        dropZone.focus();
        dropZone.setAttribute('aria-invalid', 'true');
        showError('请先选择要上传的 PDF。');
        return;
      }
      const data = new FormData(form);
      data.set('file', file, file.name);
      const operation = new AbortController();
      current = operation;
      setPending(true);
      showError();
      transfer.textContent = '';
      const id = await fileId;
      if (operation.signal.aborted) return;
      const first = catalog?.url || preferredUrl();
      const existing = matchingPaper(catalog, id, file.size);
      function complete(url, paper, duplicate) {
        current = null;
        operation.abort();
        window.yanshuPreferredPapersUrl = url;
        dialog.close();
        window.dispatchEvent(new CustomEvent('paper-uploaded', {detail: paper}));
        window.notifyUser?.(duplicate ? '这份真题已收录，可在真题库中查看。' : '真题上传成功，已加入真题库。');
      }
      if (existing) return complete(first, existing, true);
      const routes = first ? [first, ...endpoints.filter(url => url !== first)] : endpoints;
      for (const [index, url] of routes.entries()) {
        if (operation.signal.aborted) return;
        if (index) transfer.textContent = '正在尝试备用线路…';
        const reply = await sendFile(url, data, id, file.size, operation.signal, message => {
          if (current === operation && transfer.textContent !== message) transfer.textContent = message;
        });
        if (operation.signal.aborted) return;
        if (reply.result) return complete(url, reply.result.paper, reply.result.duplicate);
        if (reply.retryable && index + 1 < routes.length) {
          transfer.textContent = '正在核对收录状态…';
          const alternate = routes[index + 1];
          const saved = await confirmUpload(alternate, id, file.size, operation.signal);
          if (operation.signal.aborted) return;
          if (saved) return complete(alternate, saved, false);
          continue;
        }
        current = null;
        setPending(false);
        transfer.textContent = '';
        showError(reply.message);
        submit.textContent = '重新上传';
        submit.focus({preventScroll: true});
        return;
      }
    });
    dialog.showModal();
  };
})();
