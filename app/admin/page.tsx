"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  type User,
} from "firebase/auth";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { auth, googleProvider, isAdminEmail, storage } from "@/lib/firebase";
import {
  deletePhrase,
  deleteSiteApp,
  listActivations,
  listDownloads,
  listPhrases,
  loadAllAppsAdmin,
  revokeActivation,
  revokeDownload,
  saveSiteApp,
  seedAppsFromStatic,
  upsertPhrase,
  type DownloadLog,
  type PhraseCode,
  type SiteApp,
} from "@/lib/catalog";

type Tab = "phrases" | "downloads" | "activations" | "apps";

export default function AdminPage() {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("phrases");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [phrases, setPhrases] = useState<PhraseCode[]>([]);
  const [downloads, setDownloads] = useState<DownloadLog[]>([]);
  const [activations, setActivations] = useState<
    Awaited<ReturnType<typeof listActivations>>
  >([]);
  const [apps, setApps] = useState<SiteApp[]>([]);
  const [busy, setBusy] = useState(false);

  const [phraseForm, setPhraseForm] = useState({
    id: "",
    code: "",
    appId: "landplot-mapper",
    company: "",
    note: "",
    maxDownloads: 5,
    active: true,
  });

  const [appForm, setAppForm] = useState<SiteApp | null>(null);

  const allowed = useMemo(() => isAdminEmail(user?.email), [user]);

  useEffect(() => {
    let unsub = () => {};
    (async () => {
      try {
        await getRedirectResult(auth);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Google redirect sign-in failed.");
      }
      unsub = onAuthStateChanged(auth, (next) => {
        setUser(next);
        setReady(true);
      });
    })();
    return () => unsub();
  }, []);

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      await seedAppsFromStatic();
      const [p, d, a, appsList] = await Promise.all([
        listPhrases(),
        listDownloads(150),
        listActivations(150),
        loadAllAppsAdmin(),
      ]);
      setPhrases(p);
      setDownloads(d);
      setActivations(a);
      setApps(appsList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (allowed) {
      void refresh();
    }
  }, [allowed]);

  async function login() {
    setError("");
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: string }).code || "")
          : "";
      // Popup blocked / COOP issues → fall back to full-page redirect.
      if (
        code.includes("popup") ||
        code.includes("cancelled") ||
        code.includes("network-request-failed")
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setError(
            redirectErr instanceof Error
              ? redirectErr.message
              : "Google sign-in failed.",
          );
          return;
        }
      }
      const message = err instanceof Error ? err.message : "Sign-in failed.";
      setError(
        `${message}${code ? ` (${code})` : ""}. If this mentions configuration, enable Google sign-in in Firebase Authentication and add localhost + dremuafk.github.io as authorized domains.`,
      );
    }
  }

  async function logout() {
    await signOut(auth);
  }

  async function savePhrase() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await upsertPhrase(phraseForm);
      setNotice(`Phrase ${phraseForm.code.toUpperCase()} saved.`);
      setPhraseForm({
        id: "",
        code: "",
        appId: "landplot-mapper",
        company: "",
        note: "",
        maxDownloads: 5,
        active: true,
      });
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save phrase.");
    } finally {
      setBusy(false);
    }
  }

  async function uploadAppFile(file: File, kind: "exe" | "icon" | "screenshot") {
    if (!appForm) return;
    setBusy(true);
    setError("");
    try {
      const path = `site_apps/${appForm.id}/${kind}-${Date.now()}-${file.name}`;
      const storageRef = ref(storage, path);
      await uploadBytes(storageRef, file);
      const url = await getDownloadURL(storageRef);
      if (kind === "exe") {
        setAppForm({ ...appForm, windowsDownloadUrl: url });
      } else if (kind === "icon") {
        setAppForm({ ...appForm, icon: url });
      } else {
        setAppForm({
          ...appForm,
          screenshots: [...(appForm.screenshots || []), url],
        });
      }
      setNotice("Upload complete. Click Save app to keep changes.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <main className="min-h-screen bg-[#0f1a2a] text-[#f4f7fb] flex items-center justify-center">
        Loading…
      </main>
    );
  }

  if (!user) {
    return (
      <main className="min-h-screen bg-[#0f1a2a] text-[#f4f7fb] flex items-center justify-center p-6">
        <div className="w-full max-w-lg rounded-2xl bg-[#152238] p-8">
          <p className="text-[11px] tracking-[0.2em] uppercase text-[#f4f7fb]/60">Dremu&apos;s App</p>
          <h1 className="mt-2 text-2xl font-medium">Admin</h1>
          <p className="mt-3 text-sm text-[#f4f7fb]/75">
            Sign in with <strong>murtessaafework@gmail.com</strong> to manage phrase codes,
            downloads, activations, and apps.
          </p>
          {error && (
            <div className="mt-4 rounded-xl bg-red-950/50 border border-red-500/40 p-3 text-sm text-red-200 whitespace-pre-wrap">
              {error}
            </div>
          )}
          <div className="mt-4 rounded-xl bg-black/25 p-3 text-sm text-[#f4f7fb]/80 space-y-2">
            <p className="font-medium text-[#f4f7fb]">If Google sign-in fails, do this once:</p>
            <ol className="list-decimal pl-5 space-y-1">
              <li>
                Open{" "}
                <a
                  className="underline text-[#7eb8d8]"
                  href="https://console.firebase.google.com/project/landplot-mapper-field/authentication"
                  target="_blank"
                  rel="noreferrer"
                >
                  Firebase Authentication
                </a>
              </li>
              <li>Click <strong>Get started</strong> (enables Auth for this project)</li>
              <li>Sign-in method → enable <strong>Google</strong> → Save</li>
              <li>
                Settings → Authorized domains → ensure <strong>localhost</strong> and{" "}
                <strong>dremuafk.github.io</strong> are listed
              </li>
              <li>Return here and sign in again</li>
            </ol>
          </div>
          <button
            type="button"
            onClick={login}
            className="mt-6 w-full h-11 rounded-[60px] bg-[#3d7ea6] text-[12px] tracking-[0.15em] uppercase"
          >
            Sign in with Google
          </button>
          <Link href="/" className="mt-4 block text-center text-sm text-[#f4f7fb]/60 hover:text-[#f4f7fb]">
            Back to site
          </Link>
        </div>
      </main>
    );
  }

  if (!allowed) {
    return (
      <main className="min-h-screen bg-[#0f1a2a] text-[#f4f7fb] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl bg-[#152238] p-8">
          <h1 className="text-2xl font-medium">Access denied</h1>
          <p className="mt-3 text-sm text-[#f4f7fb]/75">
            Signed in as {user.email}. This account is not the admin Gmail.
          </p>
          <button type="button" onClick={logout} className="mt-6 w-full h-11 rounded-[60px] bg-[#3d7ea6]">
            Sign out
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f0f4f8] text-[#152238]">
      <header className="bg-[#0f1a2a] text-[#f4f7fb] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] tracking-[0.2em] uppercase opacity-60">Admin</p>
          <h1 className="text-xl font-medium">Dremu&apos;s App control</h1>
        </div>
        <div className="flex items-center gap-3 text-sm">
          <span className="opacity-70">{user.email}</span>
          <button type="button" onClick={() => void refresh()} className="underline opacity-80">
            Refresh
          </button>
          <button type="button" onClick={logout} className="underline opacity-80">
            Sign out
          </button>
          <Link href="/" className="underline opacity-80">
            Site
          </Link>
        </div>
      </header>

      <div className="px-6 pt-4 flex flex-wrap gap-2">
        {(
          [
            ["phrases", "Phrases"],
            ["downloads", "Downloads"],
            ["activations", "PC activations"],
            ["apps", "Apps"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-4 h-10 rounded-full text-[12px] tracking-[0.12em] uppercase ${
              tab === id ? "bg-[#152238] text-white" : "bg-white text-[#152238]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="p-6">
        {busy && <p className="mb-3 text-sm opacity-70">Working…</p>}
        {error && <p className="mb-3 text-sm text-red-700">{error}</p>}
        {notice && <p className="mb-3 text-sm text-emerald-800">{notice}</p>}

        {tab === "phrases" && (
          <section className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-5 shadow-sm">
              <h2 className="text-lg font-medium">{phraseForm.id ? "Edit phrase" : "Create phrase"}</h2>
              <div className="mt-4 grid gap-3">
                <input
                  className="h-10 rounded-xl border px-3 uppercase"
                  placeholder="PHRASE-CODE"
                  value={phraseForm.code}
                  onChange={(e) => setPhraseForm({ ...phraseForm, code: e.target.value })}
                />
                <input
                  className="h-10 rounded-xl border px-3"
                  placeholder="Company / client"
                  value={phraseForm.company}
                  onChange={(e) => setPhraseForm({ ...phraseForm, company: e.target.value })}
                />
                <input
                  className="h-10 rounded-xl border px-3"
                  placeholder="Note"
                  value={phraseForm.note}
                  onChange={(e) => setPhraseForm({ ...phraseForm, note: e.target.value })}
                />
                <label className="text-sm">
                  Max downloads / PC seats
                  <input
                    type="number"
                    min={0}
                    className="mt-1 h-10 w-full rounded-xl border px-3"
                    value={phraseForm.maxDownloads}
                    onChange={(e) =>
                      setPhraseForm({ ...phraseForm, maxDownloads: Number(e.target.value) })
                    }
                  />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={phraseForm.active}
                    onChange={(e) => setPhraseForm({ ...phraseForm, active: e.target.checked })}
                  />
                  Active
                </label>
                <select
                  className="h-10 rounded-xl border px-3"
                  value={phraseForm.appId}
                  onChange={(e) => setPhraseForm({ ...phraseForm, appId: e.target.value })}
                >
                  {apps.map((app) => (
                    <option key={app.id} value={app.id}>
                      {app.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void savePhrase()}
                  className="h-11 rounded-[60px] bg-[#152238] text-white text-[12px] tracking-[0.15em] uppercase"
                >
                  Save phrase
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm overflow-x-auto">
              <h2 className="text-lg font-medium">All phrases</h2>
              <table className="mt-4 w-full text-sm">
                <thead>
                  <tr className="text-left border-b">
                    <th className="py-2">Code</th>
                    <th>Company</th>
                    <th>Used</th>
                    <th>Max</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {phrases.map((p) => (
                    <tr key={p.id} className="border-b border-black/5">
                      <td className="py-2 font-mono">{p.code}</td>
                      <td>{p.company || "—"}</td>
                      <td>
                        {p.downloadCount}/{p.maxDownloads}
                      </td>
                      <td>{p.active ? "On" : "Off"}</td>
                      <td className="text-right space-x-2">
                        <button
                          type="button"
                          className="underline"
                          onClick={() =>
                            setPhraseForm({
                              id: p.id,
                              code: p.code,
                              appId: p.appId,
                              company: p.company,
                              note: p.note,
                              maxDownloads: p.maxDownloads,
                              active: p.active,
                            })
                          }
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="underline text-red-700"
                          onClick={() => void deletePhrase(p.id).then(refresh)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === "downloads" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm overflow-x-auto">
            <h2 className="text-lg font-medium">Download log</h2>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2">When</th>
                  <th>Phrase</th>
                  <th>IP</th>
                  <th>Activated</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {downloads.map((d) => (
                  <tr key={d.id} className="border-b border-black/5">
                    <td className="py-2 whitespace-nowrap">{d.at.slice(0, 19)}</td>
                    <td className="font-mono">{d.phraseCode}</td>
                    <td>{d.ip}</td>
                    <td>{d.activated ? "Yes" : "No"}</td>
                    <td>{d.revoked ? "Revoked" : "OK"}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="underline"
                        onClick={() => void revokeDownload(d.id, !d.revoked).then(refresh)}
                      >
                        {d.revoked ? "Restore" : "Revoke"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {tab === "activations" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm overflow-x-auto">
            <h2 className="text-lg font-medium">PC activations</h2>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2">When</th>
                  <th>Phrase</th>
                  <th>Machine</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {activations.map((a) => (
                  <tr key={a.id} className="border-b border-black/5">
                    <td className="py-2 whitespace-nowrap">{String(a.activatedAt).slice(0, 19)}</td>
                    <td className="font-mono">{a.phraseCode || "—"}</td>
                    <td className="font-mono text-xs">{a.machineId.slice(0, 16)}…</td>
                    <td>{a.revoked ? "Revoked" : "Active"}</td>
                    <td className="text-right">
                      <button
                        type="button"
                        className="underline"
                        onClick={() => void revokeActivation(a.id, !a.revoked).then(refresh)}
                      >
                        {a.revoked ? "Restore" : "Revoke"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {tab === "apps" && (
          <section className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-medium">{appForm ? "Edit app" : "Select an app"}</h2>
                <button
                  type="button"
                  className="text-sm underline"
                  onClick={() =>
                    setAppForm({
                      id: `app-${Date.now()}`,
                      name: "New app",
                      tagline: "",
                      description: "",
                      version: "1.0.0",
                      category: "Apps",
                      platforms: ["windows"],
                      accent: "#3d7ea6",
                      visible: true,
                      downloadsPaused: false,
                      requiresPhrase: false,
                      sortOrder: apps.length,
                      screenshots: [],
                      features: [],
                    })
                  }
                >
                  New app
                </button>
              </div>

              {!appForm ? (
                <ul className="mt-4 space-y-2">
                  {apps.map((app) => (
                    <li key={app.id}>
                      <button
                        type="button"
                        className="w-full text-left rounded-xl border px-4 py-3 hover:bg-[#f0f4f8]"
                        onClick={() => setAppForm(app)}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{app.name}</span>
                          <span className="text-xs opacity-60">
                            {app.visible ? "Visible" : "Hidden"}
                            {app.downloadsPaused ? " · Paused" : ""}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="mt-4 grid gap-3">
                  <input
                    className="h-10 rounded-xl border px-3"
                    value={appForm.name}
                    onChange={(e) => setAppForm({ ...appForm, name: e.target.value })}
                  />
                  <input
                    className="h-10 rounded-xl border px-3"
                    value={appForm.tagline}
                    onChange={(e) => setAppForm({ ...appForm, tagline: e.target.value })}
                    placeholder="Tagline"
                  />
                  <textarea
                    className="min-h-28 rounded-xl border px-3 py-2"
                    value={appForm.description}
                    onChange={(e) => setAppForm({ ...appForm, description: e.target.value })}
                  />
                  <input
                    className="h-10 rounded-xl border px-3"
                    value={appForm.version}
                    onChange={(e) => setAppForm({ ...appForm, version: e.target.value })}
                    placeholder="Version"
                  />
                  <input
                    className="h-10 rounded-xl border px-3"
                    value={appForm.playStoreUrl || ""}
                    onChange={(e) => setAppForm({ ...appForm, playStoreUrl: e.target.value })}
                    placeholder="Play Store URL"
                  />
                  <input
                    className="h-10 rounded-xl border px-3"
                    value={appForm.windowsDownloadUrl || ""}
                    onChange={(e) => setAppForm({ ...appForm, windowsDownloadUrl: e.target.value })}
                    placeholder="Windows download URL"
                  />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={appForm.visible}
                      onChange={(e) => setAppForm({ ...appForm, visible: e.target.checked })}
                    />
                    Visible on website
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={appForm.downloadsPaused}
                      onChange={(e) => setAppForm({ ...appForm, downloadsPaused: e.target.checked })}
                    />
                    Pause Windows downloads
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={appForm.requiresPhrase}
                      onChange={(e) => setAppForm({ ...appForm, requiresPhrase: e.target.checked })}
                    />
                    Require phrase code for Windows download
                  </label>

                  <div className="grid gap-2 text-sm">
                    <label className="flex items-center gap-2">
                      Upload .exe / installer
                      <input
                        type="file"
                        accept=".exe,.zip"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadAppFile(file, "exe");
                        }}
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      Upload icon
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadAppFile(file, "icon");
                        }}
                      />
                    </label>
                    <label className="flex items-center gap-2">
                      Upload screenshot
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) void uploadAppFile(file, "screenshot");
                        }}
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="h-11 px-5 rounded-[60px] bg-[#152238] text-white text-[12px] tracking-[0.15em] uppercase"
                      onClick={() =>
                        void saveSiteApp(appForm)
                          .then(() => {
                            setNotice("App saved.");
                            setAppForm(null);
                            return refresh();
                          })
                          .catch((err) => setError(String(err)))
                      }
                    >
                      Save app
                    </button>
                    <button type="button" className="h-11 px-5 rounded-[60px] border" onClick={() => setAppForm(null)}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="h-11 px-5 rounded-[60px] border border-red-300 text-red-700"
                      onClick={() =>
                        void deleteSiteApp(appForm.id)
                          .then(() => {
                            setAppForm(null);
                            return refresh();
                          })
                          .catch((err) => setError(String(err)))
                      }
                    >
                      <Icon icon="mdi:delete-outline" className="inline w-4 h-4 mr-1" />
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm">
              <h2 className="text-lg font-medium">Catalog preview</h2>
              <ul className="mt-4 space-y-3">
                {apps.map((app) => (
                  <li key={app.id} className="rounded-xl border p-3 text-sm">
                    <div className="font-medium">{app.name}</div>
                    <div className="opacity-70 mt-1">
                      {app.visible ? "Listed" : "Hidden"} ·{" "}
                      {app.downloadsPaused ? "Downloads paused" : "Downloads open"} ·{" "}
                      {app.requiresPhrase ? "Phrase required" : "Open download"}
                    </div>
                    <div className="opacity-60 mt-1 break-all">{app.windowsDownloadUrl || "No Windows URL"}</div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
