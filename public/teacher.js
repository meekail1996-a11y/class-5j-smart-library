const SUBJECTS = ['فارسی','ریاضی','علوم','مطالعات اجتماعی','قرآن','هدیه‌های آسمان','هنر','تربیت بدنی','کار و فناوری'];
const $ = (id) => document.getElementById(id);
const faNumber = (value) => Number(value).toLocaleString('fa-IR', { useGrouping: false });
let token = sessionStorage.getItem('teacherToken') || '';
let videos = [];

const subjectSelect = document.querySelector('[name="subject"]');
for (const subject of SUBJECTS) subjectSelect.insertAdjacentHTML('beforeend', `<option>${subject}</option>`);
const chapterSelect = document.querySelector('[name="chapterNumber"]');
chapterSelect.insertAdjacentHTML('beforeend', '<option value="">بدون فصل</option>');
for (let i = 1; i <= 15; i += 1) chapterSelect.insertAdjacentHTML('beforeend', `<option value="${i}">فصل ${faNumber(i)}</option>`);
const lessonSelect = document.querySelector('[name="lessonNumber"]');
lessonSelect.insertAdjacentHTML('beforeend', '<option value="">بدون شماره درس</option>');
for (let i = 1; i <= 30; i += 1) lessonSelect.insertAdjacentHTML('beforeend', `<option value="${i}">درس ${faNumber(i)}</option>`);

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function message(text = '') { $('message').textContent = text; }
async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'درخواست ناموفق بود.');
  return data;
}
function show(panel) {
  for (const id of ['setupPanel','loginPanel','adminPanel']) $(id).hidden = id !== panel;
}
async function refresh() {
  const status = await api('/api/auth/status');
  if (!status.configured) { show('setupPanel'); return; }
  if (!status.authenticated) {
    token = ''; sessionStorage.removeItem('teacherToken');
    show('loginPanel'); return;
  }
  show('adminPanel');
  videos = (await api('/api/videos')).videos;
  renderAdmin();
}
function renderAdmin() {
  $('adminVideos').innerHTML = videos.length ? videos.map((video) => `
    <article class="admin-item">
      <div>
        <strong>${escapeHtml(video.title)}</strong>
        <p>${escapeHtml(video.subject)}${video.chapterNumber ? ` · فصل ${faNumber(video.chapterNumber)}` : ''}${video.lessonNumber ? ` · درس ${faNumber(video.lessonNumber)}` : ''}</p>
      </div>
      <div class="actions">
        <button type="button" data-edit="${video.id}">ویرایش</button>
        <button type="button" class="danger" data-delete="${video.id}">حذف</button>
      </div>
    </article>`).join('') : '<p>هنوز ویدیویی ثبت نشده است.</p>';
  document.querySelectorAll('[data-edit]').forEach((button) => button.addEventListener('click', () => editVideo(Number(button.dataset.edit))));
  document.querySelectorAll('[data-delete]').forEach((button) => button.addEventListener('click', () => deleteVideo(Number(button.dataset.delete))));
}
function openForm(video = null) {
  const form = $('videoForm');
  form.reset();
  form.hidden = false;
  $('formTitle').textContent = video ? 'ویرایش ویدیو' : 'افزودن ویدیو';
  if (video) {
    for (const [key, value] of Object.entries(video)) {
      if (form.elements[key]) form.elements[key].value = value ?? '';
    }
  }
  form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function editVideo(id) { openForm(videos.find((video) => video.id === id)); }
async function deleteVideo(id) {
  const video = videos.find((item) => item.id === id);
  if (!confirm(`ویدیوی «${video?.title || ''}» حذف شود؟`)) return;
  try {
    await api(`/api/videos/${id}`, { method: 'DELETE' });
    message('ویدیو حذف شد.');
    await refresh();
  } catch (error) { message(error.message); }
}

$('setupForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  try {
    const result = await api('/api/auth/setup', { method: 'POST', body: JSON.stringify(data) });
    token = result.session.token;
    sessionStorage.setItem('teacherToken', token);
    message('رمز معلم تنظیم و ورود انجام شد.');
    await refresh();
  } catch (error) { message(error.message); }
});
$('loginForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  try {
    const result = await api('/api/auth/login', { method: 'POST', body: JSON.stringify(data) });
    token = result.session.token;
    sessionStorage.setItem('teacherToken', token);
    message('ورود معلم انجام شد.');
    await refresh();
  } catch (error) { message(error.message); }
});
$('logout').addEventListener('click', async () => {
  try { await api('/api/auth/logout', { method: 'POST', body: '{}' }); } catch { /* token is discarded locally too */ }
  token = ''; sessionStorage.removeItem('teacherToken');
  message('خروج انجام شد و نشست باطل شد.');
  await refresh();
});
$('newVideo').addEventListener('click', () => openForm());
$('cancelForm').addEventListener('click', () => { $('videoForm').hidden = true; });
$('videoForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  const id = data.id;
  delete data.id;
  data.chapterNumber = data.chapterNumber ? Number(data.chapterNumber) : null;
  data.lessonNumber = data.lessonNumber ? Number(data.lessonNumber) : null;
  try {
    await api(id ? `/api/videos/${id}` : '/api/videos', {
      method: id ? 'PUT' : 'POST',
      body: JSON.stringify(data),
    });
    $('videoForm').hidden = true;
    message('ویدیو ذخیره شد.');
    await refresh();
  } catch (error) { message(error.message); }
});
$('changePasswordForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(event.currentTarget));
  try {
    await api('/api/auth/change-password', { method: 'POST', body: JSON.stringify(data) });
    event.currentTarget.reset();
    message('رمز معلم تغییر کرد و نشست‌های دیگر بسته شدند.');
  } catch (error) { message(error.message); }
});
$('exportBackup').addEventListener('click', async () => {
  try {
    const backup = await api('/api/backup');
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `class-5-j-library-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(link.href);
  } catch (error) { message(error.message); }
});
$('importBackup').addEventListener('change', async (event) => {
  const file = event.currentTarget.files[0];
  if (!file) return;
  if (!confirm('بازیابی پشتیبان، فهرست فعلی ویدیوها را جایگزین می‌کند. ادامه می‌دهید؟')) return;
  try {
    const backup = JSON.parse(await file.text());
    const result = await api('/api/backup/restore', { method: 'POST', body: JSON.stringify(backup) });
    message(`${faNumber(result.count)} ویدیو از پشتیبان بازیابی شد.`);
    await refresh();
  } catch (error) { message(error.message); }
  event.currentTarget.value = '';
});

refresh().catch((error) => message(error.message));
