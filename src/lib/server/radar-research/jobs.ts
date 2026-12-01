/** Additive checkpoint store for paused research (all providers exhausted). */
export type Job = {
  id: string;
  tokenKey: string;
  stage: string;
  request: unknown;
  partial: unknown;
  status: "paused" | "running" | "done" | "failed";
  resumeAt: number;
  updatedAt: number;
};

export interface JobStore {
  put(j: Job): Promise<void>;
  get(id: string): Promise<Job | undefined>;
  due(now?: number): Promise<Job[]>;
  mark(id: string, status: Job["status"], partial?: unknown): Promise<void>;
}

export class MemoryJobStore implements JobStore {
  private m = new Map<string, Job>();
  async put(j: Job) { this.m.set(j.id, { ...j, updatedAt: Date.now() }); }
  async get(id: string) { return this.m.get(id); }
  async due(now = Date.now()) { return [...this.m.values()].filter((j) => j.status === "paused" && j.resumeAt <= now); }
  async mark(id: string, status: Job["status"], partial?: unknown) {
    const j = this.m.get(id); if (!j) return;
    this.m.set(id, { ...j, status, partial: partial ?? j.partial, updatedAt: Date.now() });
  }
}

export function newJob(tokenKey: string, stage: string, request: unknown, partial: unknown, resumeAt: number): Job {
  return { id: crypto.randomUUID(), tokenKey, stage, request, partial, status: "paused", resumeAt, updatedAt: Date.now() };
}
