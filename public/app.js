const SUBJECTS = ['فارسی','ریاضی','علوم','مطالعات اجتماعی','قرآن','هدیه‌های آسمان','هنر','تربیت بدنی','کار و فناوری'];
const faNumber = (value) => Number(value).toLocaleString('fa-IR', { useGrouping: false });
const $ = (id) => document.getElementById(id);
let videos = [];

for (const subject of SUBJECTS) $('subject').insertAdjacentHTML('beforeend', `<option>${subject}</option>`);
for (let i = 1; i <= 15; i += 1) $('chapter').insertAdjacentHTML('beforeend', `<option value="${i}">فصل ${faNumber(i)}</option>`);
for (let i = 1; i <= 30; i += 1) $('lesson').insertAdjacentHTML('beforeend', `<option value="${i}">درس ${faNumber(i)}</option>`);

function normalize(value = '') {
  return String(value)
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[\u200c\u200d]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
}
function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
function sourceLabel(source) {
  return ({aparat:'آپارات', youtube:'یوتیوب', vimeo:'ویمیو', dailymotion:'دیلی‌موشن', drive:'گوگل درایو', direct:'فایل مستقیم', hls:'پخش جریانی', external:'لینک خارجی'})[source] || 'ویدیو';
}
function filtered() {
  const search = normalize($('search').value);
  return videos.filter((video) => {
    if ($('subject').value && video.subject !== $('subject').value) return false;
    if ($('grade').value && video.grade !== $('grade').value) return false;
    if ($('chapter').value && video.chapterNumber !== Number($('chapter').value)) return false;
    if ($('lesson').value && video.lessonNumber !== Number($('lesson').value)) return false;
    if (!search) return true;
    const text = normalize([video.title, video.subject, video.subject === 'علوم' ? 'علوم تجربی' : '', video.grade,
      video.chapterNumber ? `فصل ${video.chapterNumber}` : '', video.chapterTitle,
      video.lessonNumber ? `درس ${video.lessonNumber}` : '', video.lessonTitle,
      video.description].join(' '));
    return search.split(' ').every((part) => text.includes(part));
  });
}
function render() {
  const list = filtered();
  $('status').textContent = list.length ? `${faNumber(list.length)} ویدیو پیدا شد.` : 'هنوز ویدیویی با این مشخصات ثبت نشده است.';
  $('videos').innerHTML = list.map((video) => `
    <article class="card">
      <div class="cover">${video.thumbnailUrl
        ? `<img src="${escapeHtml(video.thumbnailUrl)}" alt="" loading="lazy">`
        : `<span>${escapeHtml(video.subject)}</span>`}</div>
      <div class="card-body">
        <span class="badge">${escapeHtml(sourceLabel(video.source))}</span>
        <h2>${escapeHtml(video.title)}</h2>
        <p>${escapeHtml(video.subject)}${video.chapterNumber ? ` · فصل ${faNumber(video.chapterNumber)}` : ''}${video.lessonNumber ? ` · درس ${faNumber(video.lessonNumber)}` : ''}</p>
        ${video.description ? `<p class="muted">${escapeHtml(video.description)}</p>` : ''}
        <button type="button" data-play="${video.id}">▶ تماشای ویدیو</button>
      </div>
    </article>`).join('');
  document.querySelectorAll('[data-play]').forEach((button) => {
    button.addEventListener('click', () => openPlayer(videos.find((v) => v.id === Number(button.dataset.play))));
  });
}
function openPlayer(video) {
  if (!video) return;
  $('playerTitle').textContent = video.title;
  $('playerDescription').textContent = video.description || '';
  $('originalLink').href = video.videoUrl;
  if (video.source === 'direct' || video.source === 'hls') {
    $('player').innerHTML = `<video controls playsinline preload="metadata" src="${escapeHtml(video.embedUrl || video.videoUrl)}"></video>`;
  } else if (video.embedUrl) {
    $('player').innerHTML = `<iframe src="${escapeHtml(video.embedUrl)}" title="${escapeHtml(video.title)}" allowfullscreen allow="accelerometer; autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
  } else {
    $('player').innerHTML = '<p class="error">این منبع داخل کتابخانه پخش نمی‌شود؛ از لینک صفحه اصلی استفاده کنید.</p>';
  }
  $('playerDialog').showModal();
}
$('closePlayer').addEventListener('click', () => {
  $('player').innerHTML = '';
  $('playerDialog').close();
});
for (const id of ['search','subject','grade','chapter','lesson']) $(id).addEventListener('input', render);
$('clear').addEventListener('click', () => {
  for (const id of ['search','subject','grade','chapter','lesson']) $(id).value = '';
  render();
});

fetch('/api/videos')
  .then(async (response) => {
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'دریافت ویدیوها ناموفق بود.');
    videos = data.videos;
    render();
  })
  .catch((error) => { $('status').textContent = error.message; });
