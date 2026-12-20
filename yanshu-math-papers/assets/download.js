function routesFor(paper) {
  const urls = new Set([paper.downloadUrl]);
  for (const origin of [window.yanshuPreferredPapersUrl, window.yanshuPapersUrl, window.YANSHU_API_FALLBACK_ORIGIN]) {
    if (!origin) continue;
    const url = new URL('/api/papers/' + paper.id, origin);
    if (url.protocol === 'https:' || url.origin === location.origin) urls.add(url.href);
  }
  return [...urls];
}

async function checkedPdf(bytes, paper) {
  if (!bytes || bytes.byteLength !== paper.size) throw Error('文件不完整');
  const header = new Uint8Array(bytes, 0, 5);
  if (String.fromCharCode(...header) !== '%PDF-') throw Error('文件格式异常');
  if (window.crypto?.subtle) {
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    const id = Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
    if (id !== paper.id) throw Error('文件校验失败');
  }
  return new Blob([bytes], {type: 'application/pdf'});
}

// Start with one route. Only race a backup if the first route stalls.
function retrieve(paper, urls, signal, report) {
  return new Promise((resolve, reject) => {
    const active = new Set();
    let next = 0;
    let done = false;
    let backup;

    function finish(blob) {
      if (done) return;
      done = true;
      clearTimeout(backup);
      signal.removeEventListener('abort', cancel);
      for (const job of active) {
        clearTimeout(job.timer);
        job.xhr.abort();
      }
      if (blob) resolve(blob);
      else reject(Error('未能获取完整文件，请重试或使用下方直链。'));
    }
    function cancel() { finish(null); }
    function schedule() {
      clearTimeout(backup);
      if (next < urls.length) backup = setTimeout(start, 3000);
    }
    function start() {
      if (done || next >= urls.length) return;
      const url = urls[next++];
      const xhr = new XMLHttpRequest();
      const job = {xhr};
      active.add(job);
      report(next > 1 ? '正在尝试备用线路…' : '正在连接…');
      function fail() {
        if (done || !active.delete(job)) return;
        clearTimeout(job.timer);
        xhr.abort();
        if (active.size) return;
        clearTimeout(backup);
        if (next < urls.length) start();
        else finish(null);
      }
      function reset() {
        clearTimeout(job.timer);
        job.timer = setTimeout(fail, 15000);
        schedule();
      }
      xhr.onprogress = event => {
        if (done || !active.has(job)) return;
        if (event.loaded > paper.size) return fail();
        reset();
        job.loaded = event.loaded;
        const lastProgress = Math.max(...Array.from(active, route => route.loaded || 0));
        report('已接收 ' + Math.floor(lastProgress * 100 / paper.size) + '%');
      };
      xhr.onerror = xhr.onabort = xhr.ontimeout = fail;
      xhr.onload = async () => {
        if (done || !active.has(job)) return;
        if (xhr.status !== 200) return fail();
        try {
          const blob = await checkedPdf(xhr.response, paper);
          if (active.has(job)) finish(blob);
        } catch { fail(); }
      };
      try {
        xhr.open('GET', url);
        xhr.responseType = 'arraybuffer';
        reset();
        xhr.send();
      } catch { fail(); }
    }
    signal.addEventListener('abort', cancel, {once: true});
    start();
  });
}

export function renderDownload(React, jsx, {paper, label, icon, compact}) {
  const [status, setStatus] = React.useState('');
  const [ready, setReady] = React.useState('');
  const [failed, setFailed] = React.useState(false);
  const current = React.useRef(null);
  const objectUrl = React.useRef(null);
  const urls = routesFor(paper);
  const filename = paper.title.replace(/[\\/:*?"<>|]/g, '_').replace(/\.pdf$/i, '') + '.pdf';

  React.useEffect(() => () => {
    current.current?.abort();
    if (objectUrl.current) {
      const old = objectUrl.current;
      setTimeout(() => URL.revokeObjectURL(old), 30000);
    }
  }, []);

  async function download(event) {
    if (ready || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (current.current) {
      current.current.abort();
      current.current = null;
      setStatus('');
      return;
    }
    const job = new AbortController();
    current.current = job;
    setFailed(false);
    try {
      const blob = await retrieve(paper, urls, job.signal, setStatus);
      if (job.signal.aborted) return;
      const href = URL.createObjectURL(blob);
      objectUrl.current = href;
      setReady(href);
      setStatus('文件已就绪');
      const link = document.createElement('a');
      link.download = filename;
      link.href = href;
      document.body.append(link);
      link.click();
      link.remove();
    } catch (error) {
      if (job.signal.aborted) return;
      setStatus(error.message);
      setFailed(true);
    } finally {
      if (current.current === job) current.current = null;
    }
  }
  return jsx('div', {className: 'pdfTransfer', children: [
    jsx('a', {className: compact ? 'sourceLink' : 'primary', href: ready || urls[0], download: filename,
      onClick: download, children: [icon, compact ? label : ready ? '保存 PDF' : failed ? '重新下载' : status ? '取消下载' : label]}, 'action'),
    status && jsx('span', {role: 'status', className: 'pdfMessage', children: status}, 'status'),
    ready && jsx('a', {href: ready, target: '_blank', rel: 'noopener', children: '打开 PDF'}, 'open'),
    (failed || (status && !ready)) && urls.map((url, i) => jsx('a', {
      href: url, download: filename, target: '_blank', rel: 'noopener noreferrer',
      onClick: () => {
        current.current?.abort();
        current.current = null;
        if (!failed) setStatus('');
      },
      children: '直链 ' + (i + 1),
    }, url)),
  ]});
}
