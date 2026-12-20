// The discussion API is only available on the primary Worker.
let publishedTopic;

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
    if (!payload && !target.search) target.searchParams.set('fresh', '1');
    const response = await fetch(target.href, {
      signal: controller.signal,
      cache: 'no-store',
      ...(payload ? {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
      } : {}),
    });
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
    const notice = setTimeout(() => setStatus('等待服务器确认…'), 2500);
    operation.signal.addEventListener('abort', () => clearTimeout(notice), {once: true});
    try {
      const fields = {nickname: nickname.trim(), content: content.trim()};
      if (topic) fields.title = title.trim();
      const body = JSON.stringify(fields);
      if (attempt.current?.body !== body || !attempt.current.id) {
        attempt.current = {body, id: crypto.randomUUID()};
      }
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
      if (!operation.signal.aborted) setError(problem instanceof TypeError ?
        '无法连接讨论区，内容已保留。请检查网络后重试。' : problem.message);
    } finally {
      clearTimeout(notice);
      pending.current = null;
      if (!operation.signal.aborted) setStatus('');
    }
  }
  return {title, setTitle, nickname, setNickname, content, setContent, status, error, setError,
    limit, count, titleCount, nameCount, valid, submit};
}
