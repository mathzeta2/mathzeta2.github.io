// The discussion API is only available on the primary Worker.
let publishedTopic;

// iPhone and iPad can suspend fetch when a tab is backgrounded. Start with
// the native XHR timeout on those devices. Only reads may race transports.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let preferXHR = ios;

function requestJSON(url, body, signal, compatibility) {
  const method = body === undefined ? 'GET' : 'POST';
  const headers = body === undefined ? {} : {'Content-Type': 'application/json'};
  if (signal.aborted) return Promise.reject(new TypeError('Cancelled'));
  if (!compatibility) return fetch(url, {method, headers, body, signal, cache: 'no-store'});
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const cancel = () => request.abort();
    request.open(method, url);
    if (body !== undefined) request.setRequestHeader('Content-Type', headers['Content-Type']);
    request.timeout = body === undefined ? 7800 : 12000;
    request.onload = () => resolve({
      status: request.status,
      ok: request.status >= 200 && request.status < 300,
      headers: {get: name => request.getResponseHeader(name)},
      json: async () => JSON.parse(request.responseText),
    });
    request.onerror = request.onabort = request.ontimeout = () => reject(new TypeError('Connection failed'));
    request.onloadend = () => signal.removeEventListener('abort', cancel);
    signal.addEventListener('abort', cancel, {once: true});
    request.send(body);
  });
}

// Use a second, cache-independent GET when a read stalls. A real POST is
// always sent once and its original request ID survives a manual retry.
function readJSON(url, signal) {
  return new Promise((resolve, reject) => {
    const firstXHR = preferXHR;
    let started = 0, failed = 0, done = false;
    const timer = setTimeout(start, 1600);
    const cancel = () => finish(reject, new TypeError('Cancelled'));
    function finish(settle, value) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      settle(value);
    }
    async function start() {
      if (done || started >= 2) return;
      const alternate = started++ > 0;
      const xhr = alternate ? !firstXHR : firstXHR;
      const target = new URL(url);
      target.searchParams.set('fresh', String(Date.now()) + (alternate ? '-2' : ''));
      try {
        const response = await requestJSON(target.href, undefined, signal, xhr);
        const data = await response.json().catch(() => null);
        if (!response.status || (response.ok && !data)) throw new TypeError();
        if (!done && response.ok && alternate && preferXHR === firstXHR) preferXHR = xhr;
        finish(resolve, {response, data});
      } catch {
        if (++failed === 2) finish(reject, Error('无法连接讨论服务，暂时无法读取最新内容。'));
        else start();
      }
    }
    if (signal.aborted) return cancel();
    signal.addEventListener('abort', cancel, {once: true});
    start();
  });
}

async function testSubmission(url, signal) {
  // An empty object has no title, content, nickname or request ID. The API
  // must reject it. An expected validation response proves reachability only.
  const first = preferXHR;
  for (const compatibility of [first, !first]) {
    if (signal.aborted) return;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, {once: true});
    let timer;
    const deadline = new Promise((_, reject) => {
      timer = setTimeout(() => { reject(new TypeError()); cancel(); }, 5500);
    });
    try {
      const response = await Promise.race([requestJSON(url, '{}', controller.signal, compatibility), deadline]);
      if (response.status === 429) return '发帖请求过于频繁，请稍后重试。';
      const data = await Promise.race([response.json().catch(() => null), deadline]);
      if (response.status === 400 && typeof data?.error === 'string') {
        preferXHR = compatibility;
        return compatibility ? '发帖请求可达，已切换兼容模式。' : '发帖请求可达。';
      }
      return '发帖检测返回 HTTP ' + response.status + '，未确认提交线路。';
    } catch {
      if (compatibility !== first) return '发帖请求未收到响应，当前无法确认发帖连接。';
    } finally {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
    }
  }
}

export async function forumRequest(url, signal, payload) {
  if (!payload && publishedTopic?.url === url) {
    const saved = publishedTopic;
    publishedTopic = null;
    if (Date.now() < saved.until) return {topic: saved.topic};
  }

  // Only the component owns the outer signal. Aborting it on a timeout
  // would prevent the form from unlocking in its finally block.
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) cancel();
  signal.addEventListener('abort', cancel, {once: true});
  let timer;
  async function send() {
    let response, data;
    if (payload) {
      response = await requestJSON(url, JSON.stringify(payload), controller.signal, preferXHR);
      data = await response.json().catch(() => null);
    } else {
      ({response, data} = await readJSON(url, controller.signal));
    }
    if (!response.ok) {
      const seconds = Number(response.headers.get('Retry-After'));
      if (response.status === 429 && seconds > 0) throw Error('请等待 ' + seconds + ' 秒后再发表。');
      throw Error(data?.error || (response.status === 404 ? '这个话题不存在。' : '请求未完成，请稍后重试。'));
    }
    if (!data) throw Error('暂未收到讨论区数据，请重试。');
    return data;
  }

  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        reject(Error(payload ? '12 秒内未收到发表确认。内容已保留，请先查看讨论区，避免重复发表。' :
          '讨论区加载超时。当前设备未收到讨论服务的响应。'));
        cancel();
      }, payload ? 12000 : 8000);
    });
    const result = await Promise.race([send(), timeout]);
    const topic = result.topic;
    if (payload?.title && topic?.id && Number.isFinite(Date.parse(topic.createdAt))) {
      // Reuse the confirmed result once on the immediate detail navigation.
      publishedTopic = {
        url: url + '/' + encodeURIComponent(topic.id),
        topic: {replyCount: 0, title: payload.title, content: payload.content, nickname: payload.nickname, ...topic},
        until: Date.now() + 5000,
      };
    }
    return result;
  } finally {
    clearTimeout(timer);
    cancel();
    signal.removeEventListener('abort', cancel);
  }
}

function readDraft(key) {
  try {
    const draft = JSON.parse(sessionStorage.getItem(key));
    if (draft && ['title', 'content', 'nickname'].every(k => typeof draft[k] === 'string')) return draft;
  } catch {}
  return {title: '', content: '', nickname: ''};
}

function requestId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

// A matching public post is a hint, not proof of authorship. Keep the draft
// and offer a link instead of silently resending or claiming success.
function findTopic(topics, attempt) {
  if (!attempt?.sentAt || !Array.isArray(topics)) return null;
  return topics.find(item => {
    if (!item?.id || !Number.isFinite(Date.parse(item.createdAt))) return false;
    if (Date.parse(item.createdAt) < attempt.sentAt - 60000) return false;
    return JSON.stringify({
      nickname: item.nickname === '匿名研友' ? '' : (item.nickname || ''),
      content: item.content, title: item.title,
    }) === attempt.body;
  });
}

export function useComposer(React, url, topic, onPublished) {
  const {useState, useRef, useEffect} = React;
  const key = 'yanshu:forum:draft:' + url;
  const [initial] = useState(() => readDraft(key));
  const [title, setTitle] = useState(initial.title);
  const [nickname, setNickname] = useState(initial.nickname);
  const [content, setContent] = useState(initial.content);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const pending = useRef(null);
  const attempt = useRef(initial.attempt);
  const [connection, setConnection] = useState('');
  const [match, setMatch] = useState(null);
  const [probe, refresh] = useState(0);
  const [testing, setTesting] = useState(false);
  const [copyStatus, setCopyStatus] = useState('');
  const [readFailed, setReadFailed] = useState(false);
  useEffect(() => setCopyStatus(''), [title, content]);
  async function copyDraft() {
    try {
      await navigator.clipboard.writeText([title, content].filter(Boolean).join('\n\n'));
      setCopyStatus('草稿已复制，可粘贴到电脑上继续编辑。');
    } catch {
      setCopyStatus('未能复制，请长按输入框中的文字复制。');
    }
  }
  const manual = useRef(false);

  useEffect(() => {
    if (!topic) return;
    const check = new AbortController();
    const full = manual.current;
    manual.current = false;
    setTesting(full);
    setConnection(full ? '正在检测读取和发帖请求…' : '正在读取话题…');
    const read = forumRequest(url, check.signal).then(data => {
      if (!Array.isArray(data.topics)) throw Error();
      if (!check.signal.aborted) {
        setReadFailed(false);
        setMatch(findTopic(data.topics, attempt.current));
      }
      return '话题读取正常。';
    }).catch(() => {
      if (!check.signal.aborted) setReadFailed(true);
      return '无法连接讨论服务，草稿可复制到其他设备。';
    });
    const write = full ? testSubmission(url, check.signal) : '';
    Promise.all([read, write]).then(([reading, writing]) => {
      if (check.signal.aborted) return;
      setTesting(false);
      setConnection(reading + writing);
    });
    return () => {
      check.abort();
    };
  }, [url, topic, probe]);

  function stop(message) {
    const job = pending.current;
    if (!job) return;
    pending.current = null;
    preferXHR = !job.usedXHR;
    job.abort();
    setStatus('');
    setError(message);
    if (topic) refresh(n => n + 1);
  }

  function saveDraft() {
    try {
      if (!title && !content) sessionStorage.removeItem(key);
      else {
        const fields = {nickname: nickname.trim(), content: content.trim()};
        if (topic) fields.title = title.trim();
        const active = attempt.current?.body === JSON.stringify(fields) ? attempt.current : null;
        sessionStorage.setItem(key, JSON.stringify({title, nickname, content, attempt: active}));
      }
    } catch {} // Storage can be disabled. Keep the in-memory form usable.
  }
  useEffect(() => { saveDraft(); }, [title, nickname, content]);
  useEffect(() => () => pending.current?.abort(), []);

  const limit = topic ? 3000 : 1000;
  const count = Array.from(content.trim()).length;
  const titleCount = Array.from(title.trim()).length;
  const nameCount = Array.from(nickname.trim()).length;
  const valid = count > 0 && count <= limit && nameCount <= 32 && (!topic || (titleCount > 0 && titleCount <= 80));

  async function submit(event) {
    event.preventDefault();
    if (!valid || pending.current) return;
    const operation = new AbortController();
    operation.usedXHR = preferXHR;
    pending.current = operation;
    setError('');
    setStatus('正在发表…');
    const started = Date.now();
    function updateTime() {
      if (pending.current !== operation) return;
      const seconds = Math.floor((Date.now() - started) / 1000);
      if (seconds >= 12) stop('12 秒内未收到发表确认，内容已保留。请核对后再试。');
      else if (seconds) setStatus('等待确认 · ' + seconds + ' 秒');
    }
    const timer = setInterval(updateTime, 1000);
    window.addEventListener('pageshow', updateTime);
    document.addEventListener('visibilitychange', updateTime);
    function cleanup() {
      clearInterval(timer);
      window.removeEventListener('pageshow', updateTime);
      document.removeEventListener('visibilitychange', updateTime);
    }
    operation.signal.addEventListener('abort', cleanup, {once: true});
    try {
      const fields = {nickname: nickname.trim(), content: content.trim()};
      if (topic) fields.title = title.trim();
      const body = JSON.stringify(fields);
      if (attempt.current?.body !== body || !attempt.current.id) {
        attempt.current = {body, id: requestId()};
      }
      if (!attempt.current.sentAt) attempt.current.sentAt = Date.now();
      saveDraft();
      const result = await forumRequest(url, operation.signal, {...fields, clientRequestId: attempt.current.id});
      if (operation.signal.aborted) return;
      const item = topic ? result.topic : result.reply;
      if (!item?.id) throw Error('暂未收到发表结果，请先核对是否已发表。');
      attempt.current = null;
      try { sessionStorage.removeItem(key); } catch {}
      setTitle('');
      setContent('');
      onPublished(item);
    } catch (problem) {
      if (operation.signal.aborted) return;
      if (problem instanceof TypeError || problem.message?.includes('未收到发表确认')) preferXHR = !operation.usedXHR;
      setError(problem instanceof TypeError ?
        '未收到发帖服务的响应，内容已保留。请先核对发表结果。' : problem.message);
      if (topic) refresh(n => n + 1);
    } finally {
      cleanup();
      if (pending.current === operation) {
        pending.current = null;
        if (!operation.signal.aborted) setStatus('');
      }
    }
  }
  return {title, setTitle, nickname, setNickname, content, setContent, status, error, setError,
    limit, count, titleCount, nameCount, valid, submit, connection,
    testing, copyDraft, copyStatus, showCopy: (readFailed || error) && (title || content),
    recheck: () => {
      manual.current = true;
      refresh(n => n + 1);
    },
    stopWaiting: () => stop('已停止等待，服务器仍可能已收到内容。请核对后再试。'),
    match: match && title.trim() === match.title && content.trim() === match.content ? match : null};
}

// Only the last public list is cached, on this device. Never use the cache
// for submission checks, pagination, or evidence of successful publication.
function savedTopics(url) {
  try {
    const saved = JSON.parse(localStorage.getItem('yanshu:topics:' + url));
    if (saved?.time > Date.now() - 86400000 && Array.isArray(saved.items)) {
      return saved.items.filter(item => typeof item?.id === 'string' &&
        typeof item.title === 'string' && typeof item.content === 'string' &&
        typeof item.nickname === 'string' && Number.isFinite(Date.parse(item.createdAt)) &&
        Number.isInteger(item.replyCount));
    }
  } catch {} // Storage may be unavailable in private browsing.
  return [];
}

export function useForumList(React, url, kind) {
  const {useState, useRef, useCallback, useEffect} = React;
  const topics = kind === 'topics';
  const [items, setItems] = useState(() => topics ? savedTopics(url) : []);
  const [cached, setCached] = useState(items.length > 0);
  const [cursor, setCursor] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const page = useRef(null);
  const current = useRef(null);
  const lastSuccess = useRef(0);
  const retried = useRef(false);
  const [seconds, setSeconds] = useState(0);
  const stop = useCallback(() => {
    const job = current.current;
    if (!job) return;
    current.current = null;
    setLoading(false);
    setError('已停止读取。');
    retried.current = true;
    job.abort();
  }, []);
  const load = useCallback(async (next, automatic = false) => {
    if (current.current) {
      if (next) return;
      current.current.abort();
    }
    if (!automatic) retried.current = false;
    const job = new AbortController();
    current.current = job;
    page.current = next;
    setSeconds(0);
    setLoading(true);
    if (!automatic) setError('');
    // Keep the UI deadline independent of network callbacks, including
    // pending reads restored from Safari's back/forward cache.
    const started = Date.now();
    const tick = () => {
      if (current.current !== job) return;
      const elapsed = Math.floor((Date.now() - started) / 1000);
      if (elapsed < 8) return setSeconds(elapsed);
      current.current = null;
      lastSuccess.current = 0;
      setLoading(false);
      setError('讨论区加载超时。当前设备未收到讨论服务的响应。');
      job.abort();
    };
    const timer = setInterval(tick, 1000);
    window.addEventListener('pageshow', tick);
    document.addEventListener('visibilitychange', tick);
    const cleanup = () => {
      clearInterval(timer);
      window.removeEventListener('pageshow', tick);
      document.removeEventListener('visibilitychange', tick);
    };
    job.signal.addEventListener('abort', cleanup, {once: true});
    try {
      const target = new URL(url);
      if (next) target.searchParams.set('cursor', next);
      const data = await forumRequest(target.href, job.signal);
      if (job.signal.aborted) return;
      const incoming = data[kind];
      if (!Array.isArray(incoming)) throw Error('未收到完整的讨论区数据，请重试。');
      setItems(previous => {
        const list = new Map();
        for (const item of [...(next ? previous : []), ...incoming]) list.set(item.id, item);
        return [...list.values()];
      });
      setError('');
      retried.current = false;
      setCursor(data.nextCursor || null);
      setCached(false);
      lastSuccess.current = Date.now();
      if (topics && !next) {
        try {
          localStorage.setItem('yanshu:topics:' + url,
            JSON.stringify({time: Date.now(), items: incoming.slice(0, 20)}));
        } catch {}
      }
    } catch (problem) {
      if (!job.signal.aborted) {
        lastSuccess.current = 0;
        setError(problem instanceof TypeError ? '讨论区连接失败，请重试。' : problem.message);
      }
    } finally {
      cleanup();
      if (current.current === job) {
        current.current = null;
        setLoading(false);
      }
    }
  }, [url, kind, topics]);
  useEffect(() => {
    load(null);
    let timer;
    function resume() {
      clearTimeout(timer);
      if (document.visibilityState === 'hidden') return;
      timer = setTimeout(() => {
        // Never reset an in-flight deadline. Repeated online/visibility
        // events must not keep a failed read in an endless loading state.
        if (current.current || retried.current) return;
        if (!lastSuccess.current || (topics && !page.current &&
            Date.now() - lastSuccess.current > 60000)) {
          retried.current = true;
          load(page.current, true);
        }
      }, 150);
    }
    const restore = event => { if (event.persisted) resume(); };
    window.addEventListener('online', resume);
    window.addEventListener('pageshow', restore);
    document.addEventListener('visibilitychange', resume);
    return () => {
      clearTimeout(timer);
      current.current?.abort();
      current.current = null;
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('online', resume);
    };
  }, [load, topics]);
  return {items, cursor, loading, error, cached, seconds, stop, load, retry: () => load(page.current)};
}
