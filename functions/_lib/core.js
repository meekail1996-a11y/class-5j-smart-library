export const SUBJECTS = [
  'فارسی', 'ریاضی', 'علوم', 'مطالعات اجتماعی', 'قرآن',
  'هدیه‌های آسمان', 'هنر', 'تربیت بدنی', 'کار و فناوری',
];

const ORDINALS = {
  'اول': 1, 'یکم': 1, 'دوم': 2, 'سوم': 3, 'چهارم': 4, 'پنجم': 5,
  'ششم': 6, 'هفتم': 7, 'هشتم': 8, 'نهم': 9, 'دهم': 10,
  'یازدهم': 11, 'دوازدهم': 12, 'سیزدهم': 13, 'چهاردهم': 14, 'پانزدهم': 15,
  'شانزدهم': 16, 'هفدهم': 17, 'هجدهم': 18, 'نوزدهم': 19, 'بیستم': 20,
  'بیست‌ویکم': 21, 'بیست‌ودوم': 22, 'بیست‌وسوم': 23, 'بیست‌وچهارم': 24,
  'بیست‌وپنجم': 25, 'بیست‌وششم': 26, 'بیست‌وهفتم': 27, 'بیست‌وهشتم': 28,
  'بیست‌ونهم': 29, 'سی‌ام': 30,
};

export function normalizePersian(value = '') {
  return String(value)
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u200c\u200d]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function canonicalSubject(value) {
  const normalized = normalizePersian(value).replace(/\s/g, '');
  const found = SUBJECTS.find((s) => normalizePersian(s).replace(/\s/g, '') === normalized);
  if (found) return found;
  if (normalized === normalizePersian('علوم تجربی').replace(/\s/g, '')) return 'علوم';
  return null;
}

export function parseNumber(value, label) {
  if (value === null || value === undefined || value === '') return null;
  if (Number.isInteger(value)) return value;
  const text = normalizePersian(value);
  const digits = text.match(/\d+/);
  if (digits) return Number(digits[0]);
  for (const [word, number] of Object.entries(ORDINALS)) {
    if (text.includes(normalizePersian(word))) return number;
  }
  throw new HttpError(400, `${label} معتبر نیست.`);
}

function cleanText(value, max, label, required = false) {
  const text = String(value ?? '').trim();
  if (required && !text) throw new HttpError(400, `${label} الزامی است.`);
  if (text.length > max) throw new HttpError(400, `${label} بیش از حد طولانی است.`);
  return text;
}

export function extractUrl(value) {
  const text = String(value ?? '').trim();
  const iframe = text.match(/src\s*=\s*["']([^"']+)["']/i);
  if (iframe) return iframe[1].trim();
  const url = text.match(/https?:\/\/[^\s"'<>]+/i);
  return url ? url[0].replace(/[),.;]+$/, '') : text;
}

export function detectVideoSource(rawUrl) {
  const extracted = extractUrl(rawUrl);
  let url;
  try { url = new URL(extracted); } catch { throw new HttpError(400, 'لینک ویدیو معتبر نیست.'); }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new HttpError(400, 'لینک ویدیو باید با http یا https شروع شود.');
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const path = url.pathname;
  let source = 'external';
  let embedUrl = null;
  let thumbnailUrl = '';

  if (host === 'aparat.com') {
    const id = path.match(/\/(?:v|video\/video\/embed\/videohash)\/([A-Za-z0-9]+)/)?.[1];
    if (id) {
      source = 'aparat';
      embedUrl = `https://www.aparat.com/video/video/embed/videohash/${id}/vt/frame`;
    }
  } else if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com' || host === 'youtu.be') {
    const id = host === 'youtu.be'
      ? path.split('/').filter(Boolean)[0]
      : url.searchParams.get('v') || path.match(/\/(?:shorts|embed|live)\/([A-Za-z0-9_-]+)/)?.[1];
    if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) {
      source = 'youtube';
      embedUrl = `https://www.youtube-nocookie.com/embed/${id}`;
      thumbnailUrl = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
    }
  } else if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = path.match(/\/(\d+)/)?.[1];
    if (id) { source = 'vimeo'; embedUrl = `https://player.vimeo.com/video/${id}`; }
  } else if (host === 'dailymotion.com' || host === 'dai.ly') {
    const id = path.match(/\/(?:video\/)?([A-Za-z0-9]+)/)?.[1];
    if (id) { source = 'dailymotion'; embedUrl = `https://www.dailymotion.com/embed/video/${id}`; }
  } else if (host === 'drive.google.com') {
    const id = path.match(/\/file\/d\/([A-Za-z0-9_-]+)/)?.[1] || url.searchParams.get('id');
    if (id) { source = 'drive'; embedUrl = `https://drive.google.com/file/d/${id}/preview`; }
  } else if (/\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i.test(url.href)) {
    source = 'direct';
    embedUrl = url.href;
  } else if (/\.m3u8(\?|#|$)/i.test(url.href)) {
    source = 'hls';
    embedUrl = url.href;
  }
  return { url: url.href, source, embedUrl, thumbnailUrl };
}

export function validateVideo(input) {
  const title = cleanText(input.title, 160, 'عنوان ویدیو', true);
  const subject = canonicalSubject(input.subject);
  if (!subject) throw new HttpError(400, 'درس انتخاب‌شده معتبر نیست.');
  const gradeRaw = cleanText(input.grade || 'پایه پنجم', 40, 'پایه');
  const gradeNumber = parseNumber(gradeRaw, 'پایه');
  const grade = gradeNumber === 5 ? 'پایه پنجم' : gradeRaw;
  const chapterNumber = parseNumber(input.chapterNumber ?? input.chapter, 'شماره فصل');
  const lessonNumber = parseNumber(input.lessonNumber ?? input.lesson, 'شماره درس');
  if (chapterNumber !== null && (chapterNumber < 1 || chapterNumber > 99)) throw new HttpError(400, 'شماره فصل معتبر نیست.');
  if (lessonNumber !== null && (lessonNumber < 1 || lessonNumber > 99)) throw new HttpError(400, 'شماره درس معتبر نیست.');
  const detected = detectVideoSource(cleanText(input.videoUrl, 4000, 'لینک ویدیو', true));
  let thumbnailUrl = cleanText(input.thumbnailUrl, 2000, 'تصویر کاور');
  if (thumbnailUrl) {
    let parsed;
    try { parsed = new URL(extractUrl(thumbnailUrl)); } catch { throw new HttpError(400, 'لینک تصویر کاور معتبر نیست.'); }
    if (!['http:', 'https:'].includes(parsed.protocol)) throw new HttpError(400, 'لینک تصویر کاور باید http یا https باشد.');
    thumbnailUrl = parsed.href;
  } else {
    thumbnailUrl = detected.thumbnailUrl;
  }
  return {
    title,
    subject,
    grade,
    chapterNumber,
    chapterTitle: cleanText(input.chapterTitle, 100, 'عنوان فصل'),
    lessonNumber,
    lessonTitle: cleanText(input.lessonTitle, 100, 'عنوان درس'),
    videoUrl: detected.url,
    source: detected.source,
    embedUrl: detected.embedUrl,
    thumbnailUrl,
    description: cleanText(input.description, 600, 'توضیحات'),
  };
}

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const encoder = new TextEncoder();
function bytesToBase64(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function base64ToBytes(value) {
  const binary = atob(value);
  return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}
function bytesToHex(bytes) {
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}
async function sha256Hex(value) {
  return bytesToHex(new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(value))));
}
async function timingSafeEqualText(a, b) {
  const [ha, hb] = await Promise.all([sha256Hex(String(a)), sha256Hex(String(b))]);
  let diff = ha.length ^ hb.length;
  for (let i = 0; i < Math.max(ha.length, hb.length); i += 1) diff |= (ha.charCodeAt(i) || 0) ^ (hb.charCodeAt(i) || 0);
  return diff === 0;
}

export async function hashPassword(password, iterations = 600000) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256,
  );
  return {
    algorithm: 'PBKDF2-HMAC-SHA256',
    iterations,
    salt: bytesToBase64(salt),
    hash: bytesToBase64(new Uint8Array(bits)),
  };
}

export async function verifyPassword(password, credential) {
  if (!credential) return false;
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-256',
    salt: base64ToBytes(credential.salt), iterations: credential.iterations,
  }, key, 256);
  return timingSafeEqualText(bytesToBase64(new Uint8Array(bits)), credential.hash);
}

function randomToken() {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}

async function readJson(request) {
  try { return await request.json(); } catch { throw new HttpError(400, 'بدنه درخواست JSON معتبر نیست.'); }
}

export function filterVideos(videos, query = {}) {
  const search = normalizePersian(query.search || '');
  return videos.filter((video) => {
    if (query.subject && canonicalSubject(query.subject) !== video.subject) return false;
    if (query.grade && normalizePersian(query.grade) !== normalizePersian(video.grade)) {
      const wanted = parseNumber(query.grade, 'پایه');
      if (!(wanted === 5 && video.grade === 'پایه پنجم')) return false;
    }
    if (query.chapterNumber && Number(query.chapterNumber) !== video.chapterNumber) return false;
    if (query.lessonNumber && Number(query.lessonNumber) !== video.lessonNumber) return false;
    if (!search) return true;
    const haystack = normalizePersian([
      video.title, video.subject, video.subject === 'علوم' ? 'علوم تجربی' : '', video.grade,
      video.chapterNumber ? `فصل ${video.chapterNumber}` : '', video.chapterTitle,
      video.lessonNumber ? `درس ${video.lessonNumber}` : '', video.lessonTitle,
      video.description,
    ].join(' '));
    return search.split(' ').every((part) => haystack.includes(part));
  });
}

export function createApi({ store, env = {}, now = () => Date.now(), passwordIterations = 600000 }) {
  const sessionMs = 12 * 60 * 60 * 1000;

  async function requireTeacher(request) {
    const header = request.headers.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw new HttpError(401, 'نشست معلم معتبر نیست؛ دوباره وارد شوید.');
    const session = await store.getSession(await sha256Hex(token));
    if (!session || session.expiresAt <= now()) {
      if (session) await store.deleteSession(session.tokenHash);
      throw new HttpError(401, 'نشست معلم معتبر نیست؛ دوباره وارد شوید.');
    }
    return { token, tokenHash: session.tokenHash, expiresAt: session.expiresAt };
  }

  async function startSession() {
    const token = randomToken();
    const tokenHash = await sha256Hex(token);
    const expiresAt = now() + sessionMs;
    await store.createSession({ tokenHash, createdAt: now(), expiresAt });
    return { token, expiresAt: new Date(expiresAt).toISOString() };
  }

  function validatePassword(password) {
    if (typeof password !== 'string' || password.length < 10 || password.length > 200) {
      throw new HttpError(400, 'رمز معلم باید دست‌کم ۱۰ نویسه باشد.');
    }
  }

  return async function handle(request) {
    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, '') || '/';
      const method = request.method.toUpperCase();

      if (method === 'GET' && path === '/api/videos') {
        const videos = await store.listVideos();
        return json({ videos: filterVideos(videos, Object.fromEntries(url.searchParams)) });
      }
      const detail = path.match(/^\/api\/videos\/(\d+)$/);
      if (method === 'GET' && detail) {
        const video = await store.getVideo(Number(detail[1]));
        if (!video) throw new HttpError(404, 'ویدیو پیدا نشد.');
        return json({ video });
      }
      if (method === 'GET' && path === '/api/auth/status') {
        const credential = await store.getCredential();
        let authenticated = false;
        try { await requireTeacher(request); authenticated = true; } catch { authenticated = false; }
        return json({ configured: Boolean(credential), authenticated });
      }
      if (method === 'POST' && path === '/api/auth/setup') {
        const body = await readJson(request);
        if (!env.TEACHER_SETUP_SECRET) throw new HttpError(503, 'کلید راه‌اندازی مالک در سرور تنظیم نشده است.');
        if (!(await timingSafeEqualText(body.setupSecret || '', env.TEACHER_SETUP_SECRET))) {
          throw new HttpError(403, 'کلید راه‌اندازی مالک معتبر نیست.');
        }
        if (await store.getCredential()) throw new HttpError(409, 'رمز معلم قبلاً تنظیم شده است.');
        validatePassword(body.password);
        await store.setCredential(await hashPassword(body.password, passwordIterations));
        return json({ ok: true, session: await startSession() }, 201);
      }
      if (method === 'POST' && path === '/api/auth/login') {
        const body = await readJson(request);
        const attempt = await store.getLoginAttempt();
        if (attempt?.lockedUntil && attempt.lockedUntil > now()) {
          throw new HttpError(429, 'ورود موقتاً قفل شده است؛ بعداً دوباره تلاش کنید.');
        }
        const credential = await store.getCredential();
        if (!credential) throw new HttpError(409, 'رمز معلم هنوز تنظیم نشده است.');
        if (!(await verifyPassword(String(body.password || ''), credential))) {
          const failedCount = (attempt?.failedCount || 0) + 1;
          await store.setLoginAttempt({
            failedCount,
            lockedUntil: failedCount >= 5 ? now() + 15 * 60 * 1000 : null,
            updatedAt: now(),
          });
          throw new HttpError(401, 'رمز معلم درست نیست.');
        }
        await store.setLoginAttempt({ failedCount: 0, lockedUntil: null, updatedAt: now() });
        return json({ ok: true, session: await startSession() });
      }
      if (method === 'POST' && path === '/api/auth/logout') {
        const session = await requireTeacher(request);
        await store.deleteSession(session.tokenHash);
        return json({ ok: true });
      }
      if (method === 'POST' && path === '/api/auth/change-password') {
        const session = await requireTeacher(request);
        const body = await readJson(request);
        const credential = await store.getCredential();
        if (!(await verifyPassword(String(body.currentPassword || ''), credential))) {
          throw new HttpError(401, 'رمز فعلی درست نیست.');
        }
        validatePassword(body.newPassword);
        await store.setCredential(await hashPassword(body.newPassword, passwordIterations));
        await store.deleteOtherSessions(session.tokenHash);
        return json({ ok: true });
      }

      if (method === 'POST' && path === '/api/videos') {
        await requireTeacher(request);
        const video = await store.createVideo(validateVideo(await readJson(request)));
        return json({ video }, 201);
      }
      if (method === 'PUT' && detail) {
        await requireTeacher(request);
        const video = await store.updateVideo(Number(detail[1]), validateVideo(await readJson(request)));
        if (!video) throw new HttpError(404, 'ویدیو پیدا نشد.');
        return json({ video });
      }
      if (method === 'DELETE' && detail) {
        await requireTeacher(request);
        const deleted = await store.deleteVideo(Number(detail[1]));
        if (!deleted) throw new HttpError(404, 'ویدیو پیدا نشد.');
        return json({ ok: true });
      }
      if (method === 'GET' && path === '/api/backup') {
        await requireTeacher(request);
        return json({
          format: 'class-5-j-smart-library-backup',
          version: 1,
          exportedAt: new Date(now()).toISOString(),
          videos: await store.listVideos(),
        });
      }
      if (method === 'POST' && path === '/api/backup/restore') {
        await requireTeacher(request);
        const body = await readJson(request);
        if (body.format !== 'class-5-j-smart-library-backup' || !Array.isArray(body.videos)) {
          throw new HttpError(400, 'فایل پشتیبان معتبر نیست.');
        }
        if (body.videos.length > 5000) throw new HttpError(400, 'تعداد ویدیوهای پشتیبان بیش از حد مجاز است.');
        const videos = body.videos.map((video) => validateVideo(video));
        await store.replaceVideos(videos);
        return json({ ok: true, count: videos.length });
      }

      throw new HttpError(404, 'مسیر درخواست پیدا نشد.');
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.message }, error.status);
      console.error(error);
      return json({ error: 'خطای داخلی سرور رخ داد.' }, 500);
    }
  };
}
