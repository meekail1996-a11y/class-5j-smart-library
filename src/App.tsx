import { useEffect, useMemo, useState, type FormEvent } from "react";
import seedVideos from "../data/videos.json";

type Video = {
  id: string;
  grade: string;
  subject: string;
  chapterNumber: number;
  chapterTitle: string;
  lessonNumber: number;
  lessonTitle: string;
  title: string;
  videoUrl: string;
  source: string;
  thumbnailUrl: string;
  description: string;
};

const STORAGE_KEY = "class-5j-library-videos-v1";

const subjects = [
  { name: "همه درس‌ها", icon: "▦" },
  { name: "فارسی", icon: "آ" },
  { name: "ریاضی", icon: "＋" },
  { name: "علوم", icon: "⚗" },
  { name: "مطالعات اجتماعی", icon: "⌖" },
  { name: "قرآن", icon: "۞" },
  { name: "هدیه‌های آسمان", icon: "✧" },
  { name: "هنر", icon: "✎" },
  { name: "تربیت بدنی", icon: "◉" },
  { name: "کار و فناوری", icon: "⚙" },
];

const digits = (value: string) =>
  value
    .replace(/[ي]/g, "ی")
    .replace(/[ك]/g, "ک")
    .replace(/[\u200c\s]/g, "")
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .toLocaleLowerCase("fa");

function detectSource(url: string) {
  const value = url.toLowerCase();
  if (/\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/.test(value)) return "file";
  if (value.includes("youtube.com") || value.includes("youtu.be")) return "youtube";
  if (value.includes("aparat.com")) return "aparat";
  if (value.includes("vimeo.com")) return "vimeo";
  if (value.includes("dailymotion.com") || value.includes("dai.ly")) return "dailymotion";
  if (value.includes("drive.google.com")) return "drive";
  if (value.includes(".m3u8")) return "hls";
  return "link";
}

function getPlayerDetails(url: string) {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, "");
    let match: RegExpMatchArray | null;

    if (host === "youtu.be") {
      return { kind: "embed" as const, url: `https://www.youtube-nocookie.com/embed/${parsed.pathname.slice(1)}` };
    }
    if (host.endsWith("youtube.com")) {
      const id = parsed.searchParams.get("v") || parsed.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];
      if (id) return { kind: "embed" as const, url: `https://www.youtube-nocookie.com/embed/${id}` };
    }
    if (host.endsWith("aparat.com")) {
      match = parsed.pathname.match(/\/v\/([\w-]+)/) || parsed.pathname.match(/\/video\/video\/embed\/videohash\/([\w-]+)/);
      if (match) return { kind: "embed" as const, url: `https://www.aparat.com/video/video/embed/videohash/${match[1]}/vt/frame` };
    }
    if (host.endsWith("vimeo.com")) {
      match = parsed.pathname.match(/\/(\d+)/);
      if (match) return { kind: "embed" as const, url: `https://player.vimeo.com/video/${match[1]}` };
    }
    if (host.endsWith("dailymotion.com") || host === "dai.ly") {
      match = parsed.pathname.match(/\/video\/([^_/?]+)/) || (host === "dai.ly" ? parsed.pathname.match(/^\/([^/?]+)/) : null);
      if (match) return { kind: "embed" as const, url: `https://www.dailymotion.com/embed/video/${match[1]}` };
    }
    if (host === "drive.google.com") {
      match = parsed.pathname.match(/\/file\/d\/([^/]+)/);
      if (match) return { kind: "embed" as const, url: `https://drive.google.com/file/d/${match[1]}/preview` };
    }
    if (/\.(mp4|webm|ogg|mov|m4v)(\?|#|$)/i.test(url) || /\.m3u8(\?|#|$)/i.test(url)) {
      return { kind: "file" as const, url };
    }
    return { kind: "link" as const, url };
  } catch {
    return { kind: "link" as const, url };
  }
}

function readSavedVideos(): Video[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed as Video[];
    }
  } catch {
    // Ignore damaged local data and fall back to the bundled catalogue.
  }
  return seedVideos as Video[];
}

export default function App() {
  const [allVideos, setAllVideos] = useState<Video[]>(readSavedVideos);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("همه درس‌ها");
  const [chapter, setChapter] = useState("همه فصل‌ها");
  const [lesson, setLesson] = useState("همه درس‌ها");
  const [playing, setPlaying] = useState<Video | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [draft, setDraft] = useState({
    title: "", subject: "ریاضی", chapterNumber: "۱", lessonNumber: "۱",
    videoUrl: "", thumbnailUrl: "", description: "",
  });

  const localManagementEnabled = import.meta.env.DEV;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(allVideos));
    } catch {
      // The page remains usable if browser storage is unavailable or full.
    }
  }, [allVideos]);

  const filteredVideos = useMemo(() => {
    const q = digits(query.trim());
    return allVideos.filter((video) => {
      const matchesSubject = subject === "همه درس‌ها" || video.subject === subject;
      const matchesChapter = chapter === "همه فصل‌ها" || String(video.chapterNumber) === chapter;
      const matchesLesson = lesson === "همه درس‌ها" || String(video.lessonNumber) === lesson;
      const searchable = digits([
        video.title, video.subject, video.chapterTitle, video.lessonTitle, video.description,
      ].join(" "));
      return matchesSubject && matchesChapter && matchesLesson && (!q || searchable.includes(q));
    });
  }, [allVideos, chapter, lesson, query, subject]);

  const counts = useMemo(
    () => Object.fromEntries(subjects.map((item) => [
      item.name,
      item.name === "همه درس‌ها"
        ? allVideos.length
        : allVideos.filter((video) => video.subject === item.name).length,
    ])),
    [allVideos],
  );

  const clearFilters = () => {
    setQuery("");
    setSubject("همه درس‌ها");
    setChapter("همه فصل‌ها");
    setLesson("همه درس‌ها");
  };

  const addVideo = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const cleanUrl = draft.videoUrl.trim();
    try {
      const parsed = new URL(cleanUrl);
      if (!["http:", "https:"].includes(parsed.protocol)) throw new Error("invalid protocol");
    } catch {
      setFormError("لطفاً یک لینک معتبر با https:// یا http:// وارد کن.");
      return;
    }
    const chapterNumber = Number(digits(draft.chapterNumber));
    const lessonNumber = Number(digits(draft.lessonNumber));
    if (!draft.title.trim() || !Number.isInteger(chapterNumber) || chapterNumber < 1 ||
        !Number.isInteger(lessonNumber) || lessonNumber < 1) {
      setFormError("عنوان و شماره فصل و درس را درست وارد کن.");
      return;
    }
    const source = detectSource(cleanUrl);
    const newVideo: Video = {
      id: crypto.randomUUID(),
      grade: "پنجم",
      subject: draft.subject,
      chapterNumber,
      chapterTitle: `فصل ${chapterNumber}`,
      lessonNumber,
      lessonTitle: `درس ${lessonNumber}`,
      title: draft.title.trim(),
      videoUrl: cleanUrl,
      source,
      thumbnailUrl: draft.thumbnailUrl.trim(),
      description: draft.description.trim(),
    };
    setAllVideos((current) => [newVideo, ...current]);
    setDraft({ title: "", subject: "ریاضی", chapterNumber: "۱", lessonNumber: "۱", videoUrl: "", thumbnailUrl: "", description: "" });
    setShowAddForm(false);
  };

  const removeVideo = (id: string) => {
    if (!window.confirm("این ویدیو از فهرست همین مرورگر حذف شود؟")) return;
    setAllVideos((current) => current.filter((video) => video.id !== id));
    if (playing?.id === id) setPlaying(null);
  };

  const exportVideos = () => {
    const blob = new Blob([JSON.stringify(allVideos, null, 2)], { type: "application/json;charset=utf-8" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "class-5j-videos-backup.json";
    anchor.click();
    URL.revokeObjectURL(href);
  };

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="صفحه اصلی کتابخانه">
          <span className="brand-mark">ک</span>
          <span className="brand-copy">
            <strong>کتابخانه هوشمند آموزشی</strong>
            <small>یادگیری، همیشه در دسترس</small>
          </span>
        </a>
        <span className="class-pill">پایه پنجم · کلاس ج</span>
      </header>

      <section className="hero">
        <div className="hero-pattern" aria-hidden="true">✳</div>
        <div className="hero-content">
          <span className="eyebrow">مدرسه مرحوم عرب احمدی</span>
          <h1>یادگیری را <span>ادامه بده</span></h1>
          <p>ویدیوهای آموزشی کلاس پنجم ج، مرتب و یک‌جا</p>
          <div className="teacher-line"><span className="teacher-dot" /> همراه شما در مسیر یادگیری · بشاورد</div>
        </div>
        <div className="hero-book" aria-hidden="true">
          <div className="book-page page-back" />
          <div className="book-page page-front"><span>پنجم</span><b>ج</b></div>
          <span className="spark spark-one">✦</span>
          <span className="spark spark-two">✧</span>
        </div>
      </section>

      <section className="library-section" aria-label="کتابخانه ویدیوها">
        <div className="section-heading">
          <div>
            <span className="section-kicker">کتابخانه کلاس</span>
            <h2>از کدام درس شروع کنیم؟</h2>
          </div>
          <span className="video-total">{allVideos.length.toLocaleString("fa-IR")} ویدیو</span>
        </div>

        {localManagementEnabled && (
          <div className="local-tools">
            <div>
              <strong>مدیریت آزمایشی روی این کامپیوتر</strong>
              <small>اطلاعات فقط در مرورگر فعلی ذخیره می‌شود و هنوز با دانش‌آموزان به اشتراک گذاشته نمی‌شود.</small>
            </div>
            <div className="local-tool-actions">
              <button type="button" className="add-video-button" onClick={() => setShowAddForm((value) => !value)}>
                {showAddForm ? "بستن فرم" : "＋ افزودن ویدیو"}
              </button>
              <button type="button" className="backup-button" onClick={exportVideos}>پشتیبان‌گیری</button>
            </div>
          </div>
        )}

        {localManagementEnabled && showAddForm && (
          <form className="add-video-form" onSubmit={addVideo}>
            <h3>افزودن ویدیوی آموزشی</h3>
            <label className="form-field form-wide">
              <span>عنوان ویدیو</span>
              <input required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="مثلاً آموزش تقارن محوری" />
            </label>
            <label className="form-field">
              <span>درس</span>
              <select value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value })}>
                {subjects.filter((item) => item.name !== "همه درس‌ها").map((item) => <option key={item.name}>{item.name}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>شماره فصل</span>
              <select value={draft.chapterNumber} onChange={(e) => setDraft({ ...draft, chapterNumber: e.target.value })}>
                {Array.from({ length: 15 }, (_, i) => String(i + 1)).map((n) => <option key={n} value={n}>{Number(n).toLocaleString("fa-IR")}</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>شماره درس</span>
              <select value={draft.lessonNumber} onChange={(e) => setDraft({ ...draft, lessonNumber: e.target.value })}>
                {Array.from({ length: 30 }, (_, i) => String(i + 1)).map((n) => <option key={n} value={n}>{Number(n).toLocaleString("fa-IR")}</option>)}
              </select>
            </label>
            <label className="form-field form-wide">
              <span>لینک ویدیو (آپارات، یوتیوب یا فایل مستقیم)</span>
              <input required type="url" dir="ltr" value={draft.videoUrl} onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })} placeholder="https://..." />
            </label>
            <label className="form-field form-wide">
              <span>لینک تصویر کاور (اختیاری)</span>
              <input type="url" dir="ltr" value={draft.thumbnailUrl} onChange={(e) => setDraft({ ...draft, thumbnailUrl: e.target.value })} placeholder="https://..." />
            </label>
            <label className="form-field form-wide">
              <span>توضیحات (اختیاری)</span>
              <textarea rows={2} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} placeholder="توضیح کوتاه درباره محتوای ویدیو" />
            </label>
            {formError && <p className="form-error form-wide" role="alert">{formError}</p>}
            <div className="form-actions form-wide">
              <button type="button" className="backup-button" onClick={() => setShowAddForm(false)}>انصراف</button>
              <button type="submit" className="add-video-button">ذخیره ویدیو</button>
            </div>
          </form>
        )}

        <label className="search-box">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="نام درس یا موضوع موردنظرت را جست‌وجو کن..." aria-label="جست‌وجوی ویدیوها" />
          {query && <button className="clear-search" onClick={() => setQuery("")} aria-label="پاک کردن جست‌وجو">×</button>}
          <kbd>جست‌وجو</kbd>
        </label>

        <div className="subject-heading">
          <h3>درس‌ها</h3>
          <span>یک درس را انتخاب کن</span>
        </div>
        <div className="subject-grid">
          {subjects.map((item) => (
            <button key={item.name} className={`subject-card ${subject === item.name ? "selected" : ""}`} onClick={() => setSubject(item.name)} aria-pressed={subject === item.name}>
              <span className="subject-icon">{item.icon}</span>
              <span className="subject-name">{item.name}</span>
              <span className="subject-count">{Number(counts[item.name] ?? 0).toLocaleString("fa-IR")}</span>
            </button>
          ))}
        </div>

        <div className="filters-row">
          <div className="filter-title"><span>☷</span><strong>فیلتر دقیق‌تر</strong></div>
          <label className="filter-control">
            <span>فصل</span>
            <select value={chapter} onChange={(event) => setChapter(event.target.value)}>
              <option value="همه فصل‌ها">همه فصل‌ها</option>
              {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => <option value={String(n)} key={n}>فصل {n.toLocaleString("fa-IR")}</option>)}
            </select>
          </label>
          <label className="filter-control">
            <span>شماره درس</span>
            <select value={lesson} onChange={(event) => setLesson(event.target.value)}>
              <option value="همه درس‌ها">همه درس‌ها</option>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => <option value={String(n)} key={n}>درس {n.toLocaleString("fa-IR")}</option>)}
            </select>
          </label>
          <button className="reset-button" onClick={clearFilters}>پاک‌کردن فیلترها</button>
        </div>

        <div className="results-heading">
          <h3>{subject === "همه درس‌ها" ? "همه ویدیوها" : subject}</h3>
          <span>{filteredVideos.length.toLocaleString("fa-IR")} نتیجه</span>
        </div>

        {filteredVideos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-illustration" aria-hidden="true">
              <span className="empty-play">▶</span><span className="empty-star star-a">✦</span><span className="empty-star star-b">✧</span>
            </div>
            <h3>{allVideos.length === 0 ? "کتابخانه در انتظار اولین ویدیو است!" : "ویدیویی با این مشخصات پیدا نشد"}</h3>
            <p>{allVideos.length === 0 ? "به‌زودی ویدیوهای آموزشی کلاس پنجم ج در اینجا قرار می‌گیرند." : "عبارت جست‌وجو یا فیلترها را تغییر بده و دوباره امتحان کن."}</p>
            {(query || subject !== "همه درس‌ها" || chapter !== "همه فصل‌ها" || lesson !== "همه درس‌ها") && <button className="empty-reset" onClick={clearFilters}>نمایش همه ویدیوها</button>}
            <span className="empty-note">با آرزوی یادگیری شیرین و موفقیت برای دانش‌آموزان پنجم ج</span>
          </div>
        ) : (
          <div className="video-grid">
            {filteredVideos.map((video) => (
              <article className="video-card" key={video.id}>
                <button className="video-thumb video-thumb-button" type="button" onClick={() => setPlaying(video)} aria-label={`پخش ${video.title}`}>
                  {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" /> : <span>▶</span>}
                  <span className="thumb-play">▶</span>
                </button>
                <div className="video-info">
                  <span className="video-subject">{video.subject}</span>
                  <h4>{video.title}</h4>
                  <p>فصل {video.chapterNumber} · درس {video.lessonNumber}</p>
                  {video.description && <p className="video-description">{video.description}</p>}
                  <button type="button" className="play-link" onClick={() => setPlaying(video)}>پخش در کتابخانه ▶</button>
                  {localManagementEnabled && <button type="button" className="delete-video" onClick={() => removeVideo(video.id)}>حذف از این مرورگر</button>}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {playing && (
        <div className="player-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setPlaying(null); }}>
          <section className="player-dialog" role="dialog" aria-modal="true" aria-labelledby="player-title">
            <div className="player-heading">
              <div><span>{playing.subject} · فصل {playing.chapterNumber} · درس {playing.lessonNumber}</span><h2 id="player-title">{playing.title}</h2></div>
              <button type="button" className="player-close" onClick={() => setPlaying(null)} aria-label="بستن پخش‌کننده">×</button>
            </div>
            <div className="player-frame">
              {(() => {
                const player = getPlayerDetails(playing.videoUrl);
                if (player.kind === "file") return <video key={player.url} src={player.url} controls autoPlay playsInline poster={playing.thumbnailUrl || undefined}>مرورگر شما از پخش این فایل پشتیبانی نمی‌کند.</video>;
                if (player.kind === "embed") return <iframe key={player.url} src={player.url} title={playing.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />;
                return <div className="player-fallback"><p>این نوع لینک هنوز پخش‌کنندهٔ داخلی شناخته‌شده‌ای ندارد.</p><a href={playing.videoUrl} target="_blank" rel="noreferrer">باز کردن ویدیو در سایت منبع ↗</a></div>;
              })()}
            </div>
            {playing.description && <p className="player-description">{playing.description}</p>}
            <p className="player-note">اگر ویدیو باز نشد، ممکن است سایت میزبان پخش داخل صفحات دیگر را محدود کرده باشد.</p>
          </section>
        </div>
      )}

      <footer className="footer">
        <span>کتابخانه هوشمند آموزشی · پنجم ج</span><span>مدرسه مرحوم عرب احمدی</span>
      </footer>
    </main>
  );
}
