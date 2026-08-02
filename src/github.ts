import type { SettingsRecord } from "./types";
import { exportSnapshot, importSnapshot } from "./db";

const API = "https://api.github.com";
const FILE_PATH = "data.json";

function authHeaders(settings: SettingsRecord) {
  return {
    Authorization: `Bearer ${settings.githubToken}`,
    Accept: "application/vnd.github+json",
  };
}

function assertConfigured(settings: SettingsRecord) {
  if (!settings.githubRepo || !settings.githubToken) {
    throw new Error("Set a GitHub repo and token in Settings first.");
  }
  if (!settings.githubRepo.includes("/") || settings.githubRepo.split("/").filter(Boolean).length !== 2) {
    throw new Error('Repo must be in the form "owner/repo-name", e.g. "patricia/life-weeks-data".');
  }
}

function toBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = "";
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

function fromBase64(b64: string): string {
  const binary = atob(b64);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

/** Push the current local state to GitHub as a checkpoint. Overwrites the remote file. */
export async function pushToGitHub(settings: SettingsRecord): Promise<void> {
  assertConfigured(settings);
  const snapshot = await exportSnapshot(settings);
  const content = toBase64(JSON.stringify(snapshot, null, 2));

  let sha: string | undefined;
  const getRes = await fetch(`${API}/repos/${settings.githubRepo}/contents/${FILE_PATH}`, {
    headers: authHeaders(settings),
  });
  if (getRes.ok) {
    sha = (await getRes.json()).sha;
  } else if (getRes.status !== 404) {
    throw new Error(`GitHub error checking file (${getRes.status})`);
  }

  const putRes = await fetch(`${API}/repos/${settings.githubRepo}/contents/${FILE_PATH}`, {
    method: "PUT",
    headers: { ...authHeaders(settings), "Content-Type": "application/json" },
    body: JSON.stringify({
      message: `sync: ${new Date().toISOString()}`,
      content,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!putRes.ok) {
    throw new Error(`GitHub push failed (${putRes.status}): ${await putRes.text()}`);
  }
}

/** Pull the latest checkpoint from GitHub. Overwrites local IndexedDB. Returns null if nothing's been pushed yet. */
export async function pullFromGitHub(settings: SettingsRecord): Promise<{ updatedAt: number } | null> {
  assertConfigured(settings);
  const res = await fetch(`${API}/repos/${settings.githubRepo}/contents/${FILE_PATH}`, {
    headers: authHeaders(settings),
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub pull failed (${res.status})`);

  const file = await res.json();
  const snapshot = JSON.parse(fromBase64(file.content));
  await importSnapshot(snapshot);
  return { updatedAt: snapshot.updatedAt };
}
