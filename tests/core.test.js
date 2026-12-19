import test from 'node:test';
import assert from 'node:assert/strict';
import { createApi, detectVideoSource, normalizePersian } from '../functions/_lib/core.js';
import { MemoryStore } from './memory-store.js';

const SETUP_SECRET = 'test-only-setup-secret';
const PASSWORD = 'teacher-test-password';
const NEW_PASSWORD = 'teacher-new-password';

function setup(nowRef = { value: Date.now() }) {
  const store = new MemoryStore();
  const api = createApi({
    store,
    env: { TEACHER_SETUP_SECRET: SETUP_SECRET },
    now: () => nowRef.value,
    passwordIterations: 1000,
  });
  return { store, api, nowRef };
}

async function call(api, path, { method = 'GET', token, body } = {}) {
  const response = await api(new Request(`https://library.example${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  }));
  return { status: response.status, data: await response.json() };
}

const sampleVideo = {
  title: 'بدن انسان',
  subject: 'علوم تجربی',
  grade: 'پایه ۵',
  chapterNumber: 'فصل اول',
  chapterTitle: 'بدن انسان',
  lessonNumber: 'درس دوم',
  lessonTitle: '',
  videoUrl: 'https://www.aparat.com/v/abc123',
  thumbnailUrl: '',
  description: 'آشنایی با بدن انسان',
};

async function configuredTeacher(api) {
  const setupResult = await call(api, '/api/auth/setup', {
    method: 'POST',
    body: { setupSecret: SETUP_SECRET, password: PASSWORD },
  });
  assert.equal(setupResult.status, 201);
  return setupResult.data.session.token;
}

test('Persian normalization and video source detection', () => {
  assert.equal(normalizePersian('علوم تجربي ١٢'), 'علوم تجربی 12');
  assert.equal(detectVideoSource('https://www.aparat.com/v/abc123').source, 'aparat');
  assert.equal(detectVideoSource('https://youtu.be/dQw4w9WgXcQ').source, 'youtube');
  assert.equal(detectVideoSource('https://example.com/lesson.mp4').source, 'direct');
  assert.equal(detectVideoSource('<iframe src="https://www.aparat.com/video/video/embed/videohash/xyz/vt/frame"></iframe>').source, 'aparat');
});

test('first setup requires owner setup secret and stores only a salted hash', async () => {
  const { api, store } = setup();
  const rejected = await call(api, '/api/auth/setup', {
    method: 'POST', body: { setupSecret: 'wrong', password: PASSWORD },
  });
  assert.equal(rejected.status, 403);
  assert.equal(store.credential, null);

  const token = await configuredTeacher(api);
  assert.ok(token);
  assert.equal(store.credential.algorithm, 'PBKDF2-HMAC-SHA256');
  assert.ok(store.credential.salt);
  assert.notEqual(store.credential.hash, PASSWORD);
  assert.equal(JSON.stringify(store.credential).includes(PASSWORD), false);

  const secondSetup = await call(api, '/api/auth/setup', {
    method: 'POST', body: { setupSecret: SETUP_SECRET, password: NEW_PASSWORD },
  });
  assert.equal(secondSetup.status, 409);
});

test('unauthorized and fake-session mutations are rejected server-side', async () => {
  const { api, store } = setup();
  await configuredTeacher(api);
  for (const token of [undefined, 'fake-session-token']) {
    assert.equal((await call(api, '/api/videos', { method: 'POST', token, body: sampleVideo })).status, 401);
    assert.equal((await call(api, '/api/videos/1', { method: 'PUT', token, body: sampleVideo })).status, 401);
    assert.equal((await call(api, '/api/videos/1', { method: 'DELETE', token })).status, 401);
    assert.equal((await call(api, '/api/backup', { token })).status, 401);
  }
  assert.equal(store.videos.length, 0);
});

test('teacher CRUD, public search/filter, backup/restore and logout revocation', async () => {
  const { api, store } = setup();
  const token = await configuredTeacher(api);

  const created = await call(api, '/api/videos', { method: 'POST', token, body: sampleVideo });
  assert.equal(created.status, 201);
  assert.equal(created.data.video.subject, 'علوم');
  assert.equal(created.data.video.grade, 'پایه پنجم');
  assert.equal(created.data.video.chapterNumber, 1);
  assert.equal(created.data.video.lessonNumber, 2);
  const id = created.data.video.id;

  const searched = await call(api, '/api/videos?search=' + encodeURIComponent('علوم تجربي فصل ١'));
  assert.equal(searched.status, 200);
  assert.equal(searched.data.videos.length, 1);
  const filtered = await call(api, '/api/videos?subject=' + encodeURIComponent('علوم') + '&chapterNumber=1&lessonNumber=2');
  assert.equal(filtered.data.videos.length, 1);
  const detail = await call(api, `/api/videos/${id}`);
  assert.equal(detail.data.video.title, 'بدن انسان');

  const updated = await call(api, `/api/videos/${id}`, {
    method: 'PUT', token,
    body: { ...sampleVideo, title: 'بدن انسان ـ ویرایش‌شده', videoUrl: 'https://example.com/body.mp4' },
  });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.video.source, 'direct');

  const backup = await call(api, '/api/backup', { token });
  assert.equal(backup.status, 200);
  assert.equal(backup.data.videos.length, 1);

  const deleted = await call(api, `/api/videos/${id}`, { method: 'DELETE', token });
  assert.equal(deleted.status, 200);
  assert.equal(store.videos.length, 0);

  const restored = await call(api, '/api/backup/restore', {
    method: 'POST', token, body: backup.data,
  });
  assert.equal(restored.status, 200);
  assert.equal(restored.data.count, 1);
  assert.equal(store.videos[0].title, 'بدن انسان ـ ویرایش‌شده');

  const logout = await call(api, '/api/auth/logout', { method: 'POST', token, body: {} });
  assert.equal(logout.status, 200);
  const afterLogout = await call(api, '/api/videos', { method: 'POST', token, body: sampleVideo });
  assert.equal(afterLogout.status, 401);
});

test('login lockout, expired session and password change revoking other sessions', async () => {
  const nowRef = { value: Date.now() };
  const { api } = setup(nowRef);
  const firstToken = await configuredTeacher(api);

  for (let i = 0; i < 5; i += 1) {
    assert.equal((await call(api, '/api/auth/login', {
      method: 'POST', body: { password: 'wrong-password' },
    })).status, 401);
  }
  assert.equal((await call(api, '/api/auth/login', {
    method: 'POST', body: { password: PASSWORD },
  })).status, 429);

  nowRef.value += 16 * 60 * 1000;
  const login = await call(api, '/api/auth/login', {
    method: 'POST', body: { password: PASSWORD },
  });
  assert.equal(login.status, 200);
  const secondToken = login.data.session.token;

  const changed = await call(api, '/api/auth/change-password', {
    method: 'POST', token: secondToken,
    body: { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
  });
  assert.equal(changed.status, 200);
  assert.equal((await call(api, '/api/backup', { token: firstToken })).status, 401);
  assert.equal((await call(api, '/api/backup', { token: secondToken })).status, 200);
  assert.equal((await call(api, '/api/auth/login', {
    method: 'POST', body: { password: PASSWORD },
  })).status, 401);

  nowRef.value += 13 * 60 * 60 * 1000;
  assert.equal((await call(api, '/api/backup', { token: secondToken })).status, 401);
});

test('invalid URLs and subjects are rejected; test store is independent', async () => {
  const { api, store } = setup();
  const token = await configuredTeacher(api);
  assert.equal((await call(api, '/api/videos', {
    method: 'POST', token,
    body: { ...sampleVideo, videoUrl: 'javascript:alert(1)' },
  })).status, 400);
  assert.equal((await call(api, '/api/videos', {
    method: 'POST', token,
    body: { ...sampleVideo, subject: 'درس ناموجود' },
  })).status, 400);
  assert.equal(store.videos.length, 0);
});
