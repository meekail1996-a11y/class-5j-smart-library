function rowToVideo(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    subject: row.subject,
    grade: row.grade,
    chapterNumber: row.chapter_number,
    chapterTitle: row.chapter_title,
    lessonNumber: row.lesson_number,
    lessonTitle: row.lesson_title,
    videoUrl: row.video_url,
    source: row.source,
    embedUrl: row.embed_url,
    thumbnailUrl: row.thumbnail_url,
    description: row.description,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const VIDEO_COLUMNS = `id, title, subject, grade, chapter_number, chapter_title,
  lesson_number, lesson_title, video_url, source, embed_url, thumbnail_url,
  description, created_at, updated_at`;

function videoValues(video) {
  return [
    video.title, video.subject, video.grade, video.chapterNumber, video.chapterTitle,
    video.lessonNumber, video.lessonTitle, video.videoUrl, video.source, video.embedUrl,
    video.thumbnailUrl, video.description,
  ];
}

export class D1Store {
  constructor(db) {
    if (!db) throw new Error('D1 binding DB is not configured.');
    this.db = db;
  }

  async listVideos() {
    const result = await this.db.prepare(
      `SELECT ${VIDEO_COLUMNS} FROM videos
       ORDER BY subject, chapter_number, lesson_number, created_at, id`,
    ).all();
    return result.results.map(rowToVideo);
  }

  async getVideo(id) {
    return rowToVideo(await this.db.prepare(
      `SELECT ${VIDEO_COLUMNS} FROM videos WHERE id = ?`,
    ).bind(id).first());
  }

  async createVideo(video) {
    const now = new Date().toISOString();
    const result = await this.db.prepare(
      `INSERT INTO videos (
        title, subject, grade, chapter_number, chapter_title, lesson_number,
        lesson_title, video_url, source, embed_url, thumbnail_url, description,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(...videoValues(video), now, now).run();
    return this.getVideo(result.meta.last_row_id);
  }

  async updateVideo(id, video) {
    const result = await this.db.prepare(
      `UPDATE videos SET
        title = ?, subject = ?, grade = ?, chapter_number = ?, chapter_title = ?,
        lesson_number = ?, lesson_title = ?, video_url = ?, source = ?,
        embed_url = ?, thumbnail_url = ?, description = ?, updated_at = ?
       WHERE id = ?`,
    ).bind(...videoValues(video), new Date().toISOString(), id).run();
    if (!result.meta.changes) return null;
    return this.getVideo(id);
  }

  async deleteVideo(id) {
    const result = await this.db.prepare('DELETE FROM videos WHERE id = ?').bind(id).run();
    return result.meta.changes > 0;
  }

  async replaceVideos(videos) {
    const now = new Date().toISOString();
    const statements = [this.db.prepare('DELETE FROM videos')];
    for (const video of videos) {
      statements.push(this.db.prepare(
        `INSERT INTO videos (
          title, subject, grade, chapter_number, chapter_title, lesson_number,
          lesson_title, video_url, source, embed_url, thumbnail_url, description,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(...videoValues(video), now, now));
    }
    await this.db.batch(statements);
  }

  async getCredential() {
    const row = await this.db.prepare(
      'SELECT algorithm, iterations, salt, password_hash FROM teacher_credential WHERE id = 1',
    ).first();
    if (!row) return null;
    return { algorithm: row.algorithm, iterations: row.iterations, salt: row.salt, hash: row.password_hash };
  }

  async setCredential(credential) {
    await this.db.prepare(
      `INSERT INTO teacher_credential (id, algorithm, iterations, salt, password_hash, updated_at)
       VALUES (1, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         algorithm = excluded.algorithm,
         iterations = excluded.iterations,
         salt = excluded.salt,
         password_hash = excluded.password_hash,
         updated_at = excluded.updated_at`,
    ).bind(
      credential.algorithm, credential.iterations, credential.salt,
      credential.hash, new Date().toISOString(),
    ).run();
  }

  async createSession(session) {
    await this.db.prepare(
      'INSERT INTO teacher_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)',
    ).bind(session.tokenHash, session.createdAt, session.expiresAt).run();
  }

  async getSession(tokenHash) {
    const row = await this.db.prepare(
      'SELECT token_hash, created_at, expires_at FROM teacher_sessions WHERE token_hash = ?',
    ).bind(tokenHash).first();
    if (!row) return null;
    return { tokenHash: row.token_hash, createdAt: row.created_at, expiresAt: row.expires_at };
  }

  async deleteSession(tokenHash) {
    await this.db.prepare('DELETE FROM teacher_sessions WHERE token_hash = ?').bind(tokenHash).run();
  }

  async deleteOtherSessions(tokenHash) {
    await this.db.prepare('DELETE FROM teacher_sessions WHERE token_hash <> ?').bind(tokenHash).run();
  }

  async getLoginAttempt() {
    const row = await this.db.prepare(
      'SELECT failed_count, locked_until, updated_at FROM login_attempts WHERE id = 1',
    ).first();
    if (!row) return null;
    return { failedCount: row.failed_count, lockedUntil: row.locked_until, updatedAt: row.updated_at };
  }

  async setLoginAttempt(attempt) {
    await this.db.prepare(
      `INSERT INTO login_attempts (id, failed_count, locked_until, updated_at)
       VALUES (1, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         failed_count = excluded.failed_count,
         locked_until = excluded.locked_until,
         updated_at = excluded.updated_at`,
    ).bind(attempt.failedCount, attempt.lockedUntil, attempt.updatedAt).run();
  }
}
