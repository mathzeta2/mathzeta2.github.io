// The discussion API is only available on the primary Worker.
let publishedTopic;

// Only switch transports after a failed probe or an explicit retry.
// Do not replay a real post automatically when its receipt is missing.
let preferXHR = false;
function postJSON(url, body, signal, compatibility) {
  const headers = {'Content-Type': 'application/json'};
  if (!compatibility) return fetch(url, {method: 'POST', headers, body, signal, cache: 'no-store'});
  return new Promise((resolve, reject) => {
    signal.throwIfAborted?.();
    const request = new XMLHttpRequest();
    const cancel = () => request.abort();
    request.open('POST', url);
    request.setRequestHeader('Content-Type', headers['Content-Type']);
    request.timeout = 12000;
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

async function testSubmission(url, signal) {
  // An empty object has no title, content, nickname or request ID. The API
  // must reject it. An expected validation response proves reachability only.
  for (const compatibility of [false, true]) {
    if (signal.aborted) return;
    const controller = new AbortController();
    const cancel = () => controller.abort();
    signal.addEventListener('abort', cancel, {once: true});
    const timer = setTimeout(cancel, 6000);
    try {
      const response = await postJSON(url, '{}', controller.signal, compatibility);
      if (response.status === 429) return '发帖请求过于频繁，请稍后重试。';
      const data = await response.json().catch(() => null);
      if (response.status === 400 && typeof data?.error === 'string') {
        preferXHR = compatibility;
        return compatibility ? '发帖请求可达，已切换兼容模式。' : '发帖请求可达。';
      }
      return '发帖检测返回 HTTP ' + response.status + '，未确认提交线路。';
    } catch {
      if (compatibility) return '发帖请求未收到响应，请换网络或用系统浏览器打开。';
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
  if (navigator.onLine === false) throw Error('网络已断开，请联网后重试。');

  // Only the component owns the outer signal. Aborting it on a timeout
  // would prevent the form from unlocking in its finally block.
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal.aborted) cancel();
  signal.addEventListener('abort', cancel, {once: true});
  let timer;
  async function send() {
    const target = new URL(url);
    // The blog service worker caches GETs without query strings.
    if (!payload && !target.search) target.searchParams.set('fresh', String(Date.now()));
    const response = await (payload
      ? postJSON(target.href, JSON.stringify(payload), controller.signal, preferXHR)
      : fetch(target.href, {signal: controller.signal, cache: 'no-store'}));
    const data = await response.json().catch(() => null);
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
          '讨论区加载超时，请重新加载。'));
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
  const manual = useRef(false);

  useEffect(() => {
    if (!topic) return;
    const check = new AbortController();
    const update = () => refresh(n => n + 1);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    const full = manual.current;
    manual.current = false;
    setTesting(full);
    setConnection(full ? '正在检测读取和发帖请求…' : '正在读取话题…');
    const read = forumRequest(url, check.signal).then(data => {
      if (!Array.isArray(data.topics)) throw Error();
      if (!check.signal.aborted) setMatch(findTopic(data.topics, attempt.current));
      return '话题读取正常。';
    }).catch(() => '话题读取失败。');
    const write = full && navigator.onLine !== false ? testSubmission(url, check.signal) : '';
    Promise.all([read, write]).then(([reading, writing]) => {
      if (check.signal.aborted) return;
      setTesting(false);
      setConnection(navigator.onLine === false ? '设备已离线，联网后再发表。' : reading + writing);
    });
    return () => {
      check.abort();
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, [url, topic, probe]);

  function stop(message) {
    const job = pending.current;
    if (!job) return;
    pending.current = null;
    preferXHR = true;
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
      attempt.current.sentAt ||= Date.now();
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
      if (problem instanceof TypeError || problem.message.includes('未收到发表确认')) preferXHR = true;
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
    testing,
    recheck: () => {
      manual.current = true;
      refresh(n => n + 1);
    },
    stopWaiting: () => stop('已停止等待，服务器仍可能已收到内容。请核对后再试。'),
    match: match && title.trim() === match.title && content.trim() === match.content ? match : null};
}
