import { useMemo, useState } from "react";
import videos from "../data/videos.json";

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

export default function App() {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("همه درس‌ها");
  const [chapter, setChapter] = useState("همه فصل‌ها");
  const [lesson, setLesson] = useState("همه درس‌ها");

  const allVideos = videos as Video[];
  const filteredVideos = useMemo(() => {
    const q = digits(query.trim());
    return allVideos.filter((video) => {
      const matchesSubject = subject === "همه درس‌ها" || video.subject === subject;
      const matchesChapter = chapter === "همه فصل‌ها" || String(video.chapterNumber) === chapter;
      const matchesLesson = lesson === "همه درس‌ها" || String(video.lessonNumber) === lesson;
      const searchable = digits([
        video.title,
        video.subject,
        video.chapterTitle,
        video.lessonTitle,
        video.description,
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

        <label className="search-box">
          <span className="search-icon" aria-hidden="true">⌕</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="نام درس یا موضوع موردنظرت را جست‌وجو کن..."
            aria-label="جست‌وجوی ویدیوها"
          />
          {query && <button className="clear-search" onClick={() => setQuery("")} aria-label="پاک کردن جست‌وجو">×</button>}
          <kbd>جست‌وجو</kbd>
        </label>

        <div className="subject-heading">
          <h3>درس‌ها</h3>
          <span>یک درس را انتخاب کن</span>
        </div>
        <div className="subject-grid">
          {subjects.map((item) => (
            <button
              key={item.name}
              className={`subject-card ${subject === item.name ? "selected" : ""}`}
              onClick={() => setSubject(item.name)}
              aria-pressed={subject === item.name}
            >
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
              {Array.from({ length: 15 }, (_, i) => i + 1).map((n) => (
                <option value={String(n)} key={n}>فصل {n.toLocaleString("fa-IR")}</option>
              ))}
            </select>
          </label>
          <label className="filter-control">
            <span>شماره درس</span>
            <select value={lesson} onChange={(event) => setLesson(event.target.value)}>
              <option value="همه درس‌ها">همه درس‌ها</option>
              {Array.from({ length: 30 }, (_, i) => i + 1).map((n) => (
                <option value={String(n)} key={n}>درس {n.toLocaleString("fa-IR")}</option>
              ))}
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
              <span className="empty-play">▶</span>
              <span className="empty-star star-a">✦</span>
              <span className="empty-star star-b">✧</span>
            </div>
            <h3>{allVideos.length === 0 ? "کتابخانه در انتظار اولین ویدیو است!" : "ویدیویی با این مشخصات پیدا نشد"}</h3>
            <p>
              {allVideos.length === 0
                ? "به‌زودی ویدیوهای آموزشی کلاس پنجم ج در اینجا قرار می‌گیرند."
                : "عبارت جست‌وجو یا فیلترها را تغییر بده و دوباره امتحان کن."}
            </p>
            {(query || subject !== "همه درس‌ها" || chapter !== "همه فصل‌ها" || lesson !== "همه درس‌ها") && (
              <button className="empty-reset" onClick={clearFilters}>نمایش همه ویدیوها</button>
            )}
            <span className="empty-note">با آرزوی یادگیری شیرین و موفقیت برای دانش‌آموزان پنجم ج</span>
          </div>
        ) : (
          <div className="video-grid">
            {filteredVideos.map((video) => (
              <article className="video-card" key={video.id}>
                <div className="video-thumb">
                  {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" /> : <span>▶</span>}
                </div>
                <div className="video-info">
                  <span className="video-subject">{video.subject}</span>
                  <h4>{video.title}</h4>
                  <p>فصل {video.chapterNumber} · درس {video.lessonNumber}</p>
                  <a href={video.videoUrl} target="_blank" rel="noreferrer">مشاهده ویدیو ↗</a>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <footer className="footer">
        <span>کتابخانه هوشمند آموزشی · پنجم ج</span>
        <span>مدرسه مرحوم عرب احمدی</span>
      </footer>
    </main>
  );
}