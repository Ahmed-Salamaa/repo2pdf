export interface BuildJob {
  jobId: string;
  status: "queued" | "running" | "completed" | "failed";
  totalPages: number;
}

export async function triggerBuild(projectId: string): Promise<BuildJob> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/build`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  if (!res.ok) throw new Error(`Build request failed (${res.status})`);
  return res.json();
}
