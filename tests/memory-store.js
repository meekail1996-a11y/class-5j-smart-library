export class MemoryStore {
  constructor() {
    this.videos = [];
    this.nextId = 1;
    this.credential = null;
    this.sessions = new Map();
    this.loginAttempt = null;
  }
  async listVideos() { return structuredClone(this.videos); }
  async getVideo(id) { return structuredClone(this.videos.find((v) => v.id === id) || null); }
  async createVideo(video) {
    const now = new Date().toISOString();
    const created = { ...video, id: this.nextId++, createdAt: now, updatedAt: now };
    this.videos.push(created);
    return structuredClone(created);
  }
  async updateVideo(id, video) {
    const index = this.videos.findIndex((v) => v.id === id);
    if (index < 0) return null;
    this.videos[index] = { ...this.videos[index], ...video, id, updatedAt: new Date().toISOString() };
    return structuredClone(this.videos[index]);
  }
  async deleteVideo(id) {
    const before = this.videos.length;
    this.videos = this.videos.filter((v) => v.id !== id);
    return this.videos.length !== before;
  }
  async replaceVideos(videos) {
    this.videos = [];
    this.nextId = 1;
    for (const video of videos) await this.createVideo(video);
  }
  async getCredential() { return structuredClone(this.credential); }
  async setCredential(credential) { this.credential = structuredClone(credential); }
  async createSession(session) { this.sessions.set(session.tokenHash, structuredClone(session)); }
  async getSession(tokenHash) { return structuredClone(this.sessions.get(tokenHash) || null); }
  async deleteSession(tokenHash) { this.sessions.delete(tokenHash); }
  async deleteOtherSessions(tokenHash) {
    for (const key of [...this.sessions.keys()]) if (key !== tokenHash) this.sessions.delete(key);
  }
  async getLoginAttempt() { return structuredClone(this.loginAttempt); }
  async setLoginAttempt(attempt) { this.loginAttempt = structuredClone(attempt); }
}
