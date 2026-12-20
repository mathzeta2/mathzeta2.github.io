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
    let timer;
    try {
      const catalog = await Promise.race([
        readCatalog(url, check.signal),
        new Promise(resolve => { timer = setTimeout(resolve, 4500, null); }),
      ]);
      return matchingPaper(catalog, id, size);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      cancel();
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

  async function findSaved(id, size, signal) {
    if (!id || signal.aborted) return null;
    try {
      return await Promise.any(endpoints.map(async url => {
        const paper = await confirmUpload(url, id, size, signal);
        if (!paper) throw new Error();
        return {url, paper};
      }));
    } catch {
      return null;
    }
  }

  function sendFile(url, data, getId, size, signal, report, simplePost) {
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
      function timeout() {
        const message = awaitingReceipt ? '已发送，未收到入库确认' :
          simplePost ? '发送超时' : bytesSent ? '传输停滞' : '连接超时';
        finish({retryable: true, message, noProgress: !bytesSent && !awaitingReceipt});
        request.abort();
      }
      // Never cut off a progressing upload based on total elapsed time.
      function resetDeadline() {
        clearTimeout(timer);
        const limit = awaitingReceipt ? 60000 : bytesSent ? 45000 : 25000;
        timer = setTimeout(timeout, limit);
      }
      function waitForReceipt() {
        if (settled || awaitingReceipt) return;
        awaitingReceipt = true;
        resetDeadline();
        report('已发送，等待入库');
        scheduleConfirmation(2500);
      }
      function networkError() {
        const message = awaitingReceipt ? '发送后连接中断' :
          bytesSent ? '传输中断' : '连接失败';
        finish({retryable: true, message, noProgress: !bytesSent && !awaitingReceipt});
      }
      function progress(event) {
        if (settled || awaitingReceipt || event.loaded <= bytesSent) return;
        bytesSent = event.loaded;
        if (event.lengthComputable && event.total > 0) {
          if (event.loaded >= event.total) { waitForReceipt(); return; }
          report('已发送 ' + Math.floor(event.loaded * 100 / event.total) + '%');
        } else {
          report('已发送 ' + Math.ceil(bytesSent / 1024) + ' KB');
        }
        resetDeadline();
      }
      function scheduleConfirmation(delay) {
        checkTimer = setTimeout(async () => {
          if (settled) return;
          const saved = await findSaved(getId(), size, signal);
          if (settled) return;
          if (saved) {
            finish({result: {paper: saved.paper}, url: saved.url});
            request.abort();
          } else {
            scheduleConfirmation(Math.min(delay * 2, 20000));
          }
        }, delay);
      }

      if (signal.aborted) { cancel(); return; }
      signal.addEventListener('abort', cancel, {once: true});
      request.onload = () => {
        const reply = receipt(request.status, request.response);
        if (reply.retryable) reply.message = request.status >= 400 ?
          '服务返回 HTTP ' + request.status : '未收到有效回执';
        finish(reply);
      };
      request.onerror = request.onabort = networkError;
      request.ontimeout = timeout;
      try {
        if (!simplePost) {
          request.upload.onprogress = progress;
          request.upload.onload = waitForReceipt;
        }
        request.open('POST', url);
        request.responseType = 'json';
        if (simplePost) {
          // Only skip the CORS preflight if the first connection never started.
          // No upload events here, so allow at least 90s and scale with size.
          request.timeout = Math.max(90000, Math.ceil(size / 32768) * 1000);
          timer = setTimeout(timeout, request.timeout);
          report('兼容模式发送中');
          scheduleConfirmation(5000);
        } else {
          report('正在连接');
          resetDeadline();
        }
        request.send(data);
      } catch {
        networkError();
      }
    });
  }

  // Keep pending requests on this page. Never start a POST on file selection.
  function warnOnLeave(event) {
    event.preventDefault();
    event.returnValue = '';
  }

  function addTask(task) {
    let tray = document.getElementById('ma-transfers');
    if (!tray) {
      tray = document.createElement('aside');
      tray.id = 'ma-transfers';
      tray.setAttribute('aria-label', '上传任务');
      document.body.append(tray);
      window.addEventListener('beforeunload', warnOnLeave);
    }
    tray.append(task);
  }

  function removeTask(task) {
    const tray = task.parentElement;
    task.remove();
    if (tray && !tray.childElementCount) {
      tray.remove();
      window.removeEventListener('beforeunload', warnOnLeave);
    }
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
            <button type="button" class="mau-drop" aria-labelledby="mau-file-label mau-file-name" aria-describedby="mau-file-hint mau-public">
              <span class="mau-upload-icon">${uploadIcon}</span>
              <span class="mau-drop-info">
                <strong id="mau-file-name">点击选择或拖入 PDF</strong>
                <small id="mau-file-hint">单个文件，最大 15 MB</small>
              </span>
            </button>
            <small id="mau-public">文件和填写的信息将公开，并自动备份到 GitHub 公开仓库。请先去除个人隐私信息。</small>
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
    const task = document.createElement('button');
    task.type = 'button';
    task.innerHTML = '<strong></strong><span role="status"></span><small>请保持页面打开 · 查看详情</small>';
    const taskName = task.querySelector('strong');
    const taskStatus = task.querySelector('span');
    const taskHelp = task.querySelector('small');
    function minimize() {
      taskName.textContent = form.elements.namedItem('title').value.trim() || file.name;
      taskHelp.textContent = '请保持页面打开 · 查看详情';
      task.classList.remove('failed');
      addTask(task);
      dialog.close();
      dialog.remove();
    }
    task.addEventListener('click', () => {
      if (document.getElementById(namespace)) return;
      removeTask(task);
      document.body.append(dialog);
      dialog.showModal();
    });
    let catalog = null;
    let fileId = null;
    let retryUrl = null;
    let needsCheck = false;
    // Warm both connections during form entry without blocking submission.
    probeRoutes(probeController).then(result => {
      catalog = result;
      updateDuplicate();
    });

    function updateDuplicate() {
      if (current) return;
      const existing = matchingPaper(catalog, fileId, file?.size);
      form.noValidate = Boolean(existing);
      submit.textContent = existing ? '查看已收录真题' : '上传真题';
      if (existing) hint.textContent = '已收录 · ' + existing.title + '，无需再次上传';
    }

    const showError = (message = '') => {
      error.textContent = message;
      error.hidden = !message;
      if (message && dialog.open) error.scrollIntoView({ block: 'nearest' });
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
      // A cloud-backed file may take a long time to read. Never block sending
      // on this optional check, or reuse a result for a previous selection.
      fileId = null;
      updateDuplicate();
      retryUrl = null;
      needsCheck = false;
      if (file) fingerprint(file).then(id => {
        if (file !== candidate) return;
        fileId = id;
        updateDuplicate();
      }).catch(() => {});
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
      button.addEventListener('click', () => {
        if (!current) dialog.close();
        else if (button === cancelButton) stopWaiting();
        else minimize();
      });
    });
    dialog.addEventListener('cancel', event => {
      if (current) { event.preventDefault(); minimize(); }
    });
    dialog.addEventListener('close', () => {
      if (!dialog.isConnected || dialog.open) return;
      probeController.abort();
      dialog.remove();
    });

    function stopWaiting() {
      current.abort();
      current = null;
      setPending(false);
      updateDuplicate();
      transfer.textContent = '已停止等待，文件和表单已保留。';
      submit.focus({preventScroll: true});
    }

    function setPending(state) {
      form.setAttribute('aria-busy', String(state));
      for (const control of form.elements) control.disabled = state && !control.hasAttribute('data-dismiss');
      cancelButton.textContent = state ? '停止等待' : '取消';
      submit.textContent = state ? '准备中' : '上传真题';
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
      const operation = new AbortController();
      const {signal} = operation;
      const started = Date.now();
      let stage = '准备文件';
      let line = '';
      let clock;
      function display(message) {
        if (current !== operation) return;
        if (message) stage = message;
        transfer.textContent = line + stage;
        const elapsed = Math.floor((Date.now() - started) / 1000) + ' 秒';
        submit.textContent = elapsed;
        taskStatus.textContent = '上传中 · ' + line + stage + ' · ' + elapsed;
      }
      function complete(url, paper, duplicate) {
        current = null;
        operation.abort();
        window.yanshuPreferredPapersUrl = url;
        const background = Boolean(task.parentElement);
        removeTask(task);
        probeController.abort();
        if (dialog.open) dialog.close();
        const uploaded = new CustomEvent('paper-uploaded', {detail: paper});
        uploaded.background = background;
        window.dispatchEvent(uploaded);
        window.notifyUser?.(duplicate ? '这份真题已收录，可在真题库中查看。' : '真题上传成功，已加入真题库。');
      }
      current = operation;
      try {
        const data = new FormData(form);
        data.set('file', file, file.name);
        setPending(true);
        showError();
        display();
        clock = setInterval(display, 1000);
        signal.addEventListener('abort', () => clearInterval(clock), {once: true});
        if (navigator.onLine === false) throw new Error('网络已断开，请联网后重试。');
        const existing = matchingPaper(catalog, fileId, file.size);
        if (existing) return complete(catalog.url, existing, true);
        minimize();
        if (needsCheck && fileId) {
          display('核对上次上传');
          const previous = await findSaved(fileId, file.size, signal);
          if (signal.aborted) return;
          if (previous) return complete(previous.url, previous.paper, true);
        }
        needsCheck = true;
        const failures = [];
        let simplePost = false;
        const first = retryUrl || catalog?.url || preferredUrl() || endpoints[0];
        const routes = [first, ...endpoints.filter(url => url !== first)];
        for (const url of routes) {
          if (signal.aborted) return;
          line = (url === papersUrl ? '线路一' : '线路二') + ' · ';
          retryUrl = endpoints.find(other => other !== url);
          const reply = await sendFile(url, data, () => fileId, file.size, signal, display, simplePost);
          if (signal.aborted) return;
          if (reply.result) return complete(reply.url || url, reply.result.paper, reply.result.duplicate);
          if (!reply.retryable) {
            retryUrl = null;
            throw new Error(reply.message);
          }
          if (navigator.onLine === false) throw new Error('网络已断开，请联网后重试。');
          failures.push(line + reply.message);
          simplePost = Boolean(reply.noProgress);
          display('核对是否已入库');
          const saved = await findSaved(fileId, file.size, signal);
          if (signal.aborted) return;
          if (saved) return complete(saved.url, saved.paper, false);
        }
        throw new Error(failures.join('。') + '。文件已保留，重试时会先查重。');
      } catch (problem) {
        if (current !== operation) return;
        current = null;
        operation.abort();
        setPending(false);
        transfer.textContent = '';
        const message = problem instanceof Error && problem.name === 'Error' ? problem.message :
          '无法发送文件，请重新选择本地 PDF 后重试。';
        showError(message);
        submit.textContent = '重新上传';
        if (task.parentElement) {
          task.classList.add('failed');
          taskStatus.textContent = message;
          taskHelp.textContent = '点此查看并重试';
        } else {
          submit.focus({preventScroll: true});
        }
      } finally {
        clearInterval(clock);
      }
    });
    dialog.showModal();
  };
})();
