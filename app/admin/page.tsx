"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@iconify/react";
import {
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
} from "firebase/auth";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  type UploadTask,
} from "firebase/storage";
import { auth, googleProvider, storage } from "@/lib/firebase";
import { useAuth } from "../components/AuthProvider";
import InnerPageShell from "../components/InnerPageShell";
import AppPageEditor from "../components/admin/AppPageEditor";
import { resolveAppPage } from "@/lib/app-page";
import {
  bulkCreatePhrases,
  deleteActivation,
  deleteDownload,
  deletePhrase,
  deletePhrases,
  deleteSiteApp,
  approveLicensePayment,
  listActivations,
  listDownloads,
  listLicensePayments,
  listPhrases,
  rejectLicensePayment,
  removeLicenseReceipt,
  loadAllAppsAdmin,
  phraseStatusLabel,
  phraseUseStatus,
  revokeActivation,
  revokeDownload,
  saveAppsOrder,
  combineLicenseInterval,
  formatAppLastUpdated,
  formatLicenseInterval,
  saveSiteApp,
  seedAppsFromStatic,
  setActivationLicenseInterval,
  setActivationsLicenseInterval,
  setPhraseActive,
  splitLicenseInterval,
  toDateTimeLocalValue,
  upsertPhrase,
  type DownloadLog,
  type LicenseIntervalUnit,
  type LicensePayment,
  type PhraseCode,
  type SiteApp,
} from "@/lib/catalog";
import {
  loadAppInterestCounts,
  type AppInterestCounts,
} from "@/lib/waitlist";
import {
  defaultAbout,
  loadAboutContent,
  saveAboutContent,
  type AboutContent,
} from "@/lib/about";
import {
  defaultPartnerNameStyle,
  defaultPartners,
  loadPartnersContent,
  resolvePartnerNameStyle,
  savePartnersContent,
  type PartnerNameStyle,
  type PartnersContent,
} from "@/lib/partners";
import {
  defaultHomeSettings,
  loadHomeSettings,
  saveHomeSettings,
  type HomeSettings,
} from "@/lib/homeSettings";

type Tab =
  | "phrases"
  | "downloads"
  | "activations"
  | "payments"
  | "apps"
  | "interest"
  | "about"
  | "partners";

export default function AdminPage() {
  const { user, ready, isAdmin, logout } = useAuth();
  const [tab, setTab] = useState<Tab>("phrases");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeVisible, setNoticeVisible] = useState(false);
  const [phrases, setPhrases] = useState<PhraseCode[]>([]);
  const [downloads, setDownloads] = useState<DownloadLog[]>([]);
  const [activations, setActivations] = useState<
    Awaited<ReturnType<typeof listActivations>>
  >([]);
  const [payments, setPayments] = useState<LicensePayment[]>([]);
  const [receiptUrls, setReceiptUrls] = useState<Record<string, string>>({});
  const [selectedActivationIds, setSelectedActivationIds] = useState<string[]>([]);
  const [batchIntervalAmount, setBatchIntervalAmount] = useState(14);
  const [batchIntervalUnit, setBatchIntervalUnit] =
    useState<LicenseIntervalUnit>("day");
  const [apps, setApps] = useState<SiteApp[]>([]);
  const [interestCounts, setInterestCounts] = useState<AppInterestCounts[]>([]);
  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("Working…");
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  type UploadJob = {
    id: string;
    slot: string;
    label: string;
    progress: number;
    status: "uploading" | "done" | "error" | "cancelled";
    error?: string;
    task?: UploadTask;
  };
  const [uploadJobs, setUploadJobs] = useState<UploadJob[]>([]);

  function flashNotice(message: string) {
    if (noticeTimer.current) clearTimeout(noticeTimer.current);
    setNotice(message);
    setNoticeVisible(true);
    noticeTimer.current = setTimeout(() => {
      setNoticeVisible(false);
      noticeTimer.current = setTimeout(() => setNotice(""), 320);
    }, 2600);
  }

  function patchUploadJob(
    id: string,
    patch: Partial<{
      progress: number;
      status: "uploading" | "done" | "error" | "cancelled";
      error: string;
      task: UploadTask | undefined;
    }>,
  ) {
    setUploadJobs((prev) => prev.map((job) => (job.id === id ? { ...job, ...patch } : job)));
  }

  function uploadToStorage(
    path: string,
    file: File,
    label: string,
    slot: string,
  ): Promise<string> {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const storageRef = ref(storage, path);
    const lower = file.name.toLowerCase();
    const guessedType =
      file.type ||
      (lower.endsWith(".png")
        ? "image/png"
        : lower.endsWith(".jpg") || lower.endsWith(".jpeg")
          ? "image/jpeg"
          : lower.endsWith(".webp")
            ? "image/webp"
            : lower.endsWith(".gif")
              ? "image/gif"
              : lower.endsWith(".svg")
                ? "image/svg+xml"
                : lower.endsWith(".exe") || lower.endsWith(".msi") || lower.endsWith(".msix")
                  ? "application/octet-stream"
                  : "application/octet-stream");
    const task = uploadBytesResumable(storageRef, file, {
      contentType: guessedType,
      cacheControl: "public,max-age=31536000",
    });

    setUploadJobs((prev) =>
      [
        {
          id,
          slot,
          label,
          progress: 0,
          status: "uploading" as const,
          task,
        },
        ...prev.filter((job) => !(job.slot === slot && job.status !== "uploading")),
      ].slice(0, 12),
    );

    return new Promise((resolve, reject) => {
      const fail = (err: unknown) => {
        const code =
          err && typeof err === "object" && "code" in err
            ? String((err as { code?: string }).code || "")
            : "";
        const cancelled = code.includes("canceled");
        let message =
          err instanceof Error ? err.message : typeof err === "string" ? err : "Upload failed";
        if (
          code.includes("storage/unauthorized") ||
          code.includes("storage/unknown") ||
          message.toLowerCase().includes("storage")
        ) {
          message =
            "Firebase Storage is not ready. In Firebase Console → Storage, upgrade to Blaze and click Get Started, then try again.";
        }
        if (!cancelled && message.toLowerCase().includes("retry-limit")) {
          message =
            "Upload stuck — Firebase Storage is probably not enabled. Open Firebase Console → Storage and finish setup.";
        }
        if (cancelled) {
          setUploadJobs((prev) => prev.filter((job) => job.id !== id));
        } else {
          patchUploadJob(id, {
            status: "error",
            error: message,
            task: undefined,
          });
        }
        reject(err instanceof Error ? err : new Error(message));
      };

      const stuckTimer = window.setTimeout(() => {
        try {
          task.cancel();
        } catch {
          /* ignore */
        }
        fail(
          new Error(
            "Upload stuck at 0%. Firebase Storage is likely not set up — open Console → Storage, upgrade plan, then Get Started.",
          ),
        );
      }, 20000);

      task.on(
        "state_changed",
        (snap) => {
          if (snap.bytesTransferred > 0) {
            window.clearTimeout(stuckTimer);
          }
          const total = snap.totalBytes || 1;
          patchUploadJob(id, {
            progress: Math.min(100, Math.round((snap.bytesTransferred / total) * 100)),
          });
        },
        (err) => {
          window.clearTimeout(stuckTimer);
          fail(err);
        },
        () => {
          window.clearTimeout(stuckTimer);
          const finish = (url: string) => {
            patchUploadJob(id, { progress: 100, status: "done", task: undefined });
            window.setTimeout(() => {
              setUploadJobs((prev) =>
                prev.filter((job) => !(job.id === id && job.status === "done")),
              );
            }, 1800);
            resolve(url);
          };
          if (path.startsWith("site_installers/")) {
            finish("private");
            return;
          }
          void getDownloadURL(task.snapshot.ref)
            .then((url) => finish(url))
            .catch((err) => fail(err));
        },
      );
    });
  }

  function cancelUpload(id: string) {
    setUploadJobs((prev) => {
      const job = prev.find((j) => j.id === id);
      try {
        job?.task?.cancel();
      } catch {
        /* ignore */
      }
      // Remove the row so the upload control returns to its default label.
      return prev.filter((j) => j.id !== id);
    });
  }

  function jobsForSlot(slot: string) {
    return uploadJobs.filter(
      (job) => job.slot === slot && (job.status === "uploading" || job.status === "error"),
    );
  }

  function renderSlotStatus(slot: string) {
    const jobs = jobsForSlot(slot);
    if (!jobs.length) return null;
    return (
      <div className="mt-2 space-y-2">
        {jobs.map((job) => (
          <div key={job.id} className="rounded-xl border bg-[#f7fafc] px-3 py-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate">
                {job.status === "uploading" && `Uploading ${job.progress}%`}
                {job.status === "error" && (job.error || "Failed")}
              </span>
              {job.status === "uploading" ? (
                <button
                  type="button"
                  className="text-red-700 underline shrink-0"
                  onClick={() => cancelUpload(job.id)}
                >
                  Cancel
                </button>
              ) : job.status === "error" ? (
                <button
                  type="button"
                  className="underline shrink-0 opacity-70"
                  onClick={() =>
                    setUploadJobs((prev) => prev.filter((j) => j.id !== job.id))
                  }
                >
                  Dismiss
                </button>
              ) : null}
            </div>
            {job.status === "uploading" && (
              <div className="mt-1.5 h-1 rounded-full bg-[#152238]/10 overflow-hidden">
                <div
                  className="h-full bg-[#3d7ea6] transition-[width] duration-150"
                  style={{ width: `${job.progress}%` }}
                />
              </div>
            )}
          </div>
        ))}
      </div>
    );
  }

  async function withBusy<T>(label: string, work: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setBusyLabel(label);
    setError("");
    try {
      return await work();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return undefined;
    } finally {
      setBusy(false);
    }
  }

  const [phraseForm, setPhraseForm] = useState({
    id: "",
    code: "",
    appId: "landplot-mapper",
    company: "",
    note: "",
    /** How many one-time codes to mint (create mode). */
    quantity: 1,
    active: true,
  });
  const [lastGeneratedCodes, setLastGeneratedCodes] = useState<string[]>([]);
  const generatedClearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [phraseQuery, setPhraseQuery] = useState("");
  const [phraseStatusFilter, setPhraseStatusFilter] = useState<
    "all" | "unused" | "downloaded" | "activated" | "off"
  >("all");
  const [phraseSort, setPhraseSort] = useState<
    "when-desc" | "when-asc" | "code-asc" | "code-desc" | "company-asc" | "status-asc"
  >("when-desc");
  const [selectedPhraseIds, setSelectedPhraseIds] = useState<string[]>([]);

  const [appForm, setAppForm] = useState<SiteApp | null>(null);
  const [aboutForm, setAboutForm] = useState<AboutContent>(defaultAbout);
  const [partnersForm, setPartnersForm] = useState<PartnersContent>(() => ({
    ...defaultPartners,
    nameStyleDefaults: { ...defaultPartnerNameStyle },
    logos: [],
  }));
  const [homeForm, setHomeForm] = useState<HomeSettings>({ ...defaultHomeSettings });
  const [downloadQuery, setDownloadQuery] = useState("");
  const [downloadStatus, setDownloadStatus] = useState<"all" | "ok" | "revoked">("all");
  const [downloadActivated, setDownloadActivated] = useState<"all" | "yes" | "no">("all");
  const [downloadSort, setDownloadSort] = useState<
    "when-desc" | "when-asc" | "phrase-asc" | "phrase-desc" | "ip-asc" | "status-asc"
  >("when-desc");

  const showSaveDock =
    tab === "apps" || tab === "about" || tab === "partners";

  async function runSaveApp() {
    if (!appForm) return;
    const ok = await withBusy("Saving app…", async () => {
      await saveSiteApp({
        ...appForm,
        notes: appForm.notes || [],
        promoVideos: appForm.promoVideos || [],
        extraLinks: appForm.extraLinks || [],
        gallery: appForm.gallery || [],
        features: appForm.features || [],
        screenshots: appForm.screenshots || [],
        page: resolveAppPage(appForm),
      });
      await refresh({ quiet: true });
      return true;
    });
    if (ok) flashNotice("App saved.");
  }

  async function runSaveAbout() {
    const ok = await withBusy("Saving About…", async () => {
      await saveAboutContent(aboutForm);
      await refresh({ quiet: true });
      return true;
    });
    if (ok) flashNotice("About page saved.");
  }

  async function runSavePartners() {
    const ok = await withBusy("Saving Partners…", async () => {
      await savePartnersContent(partnersForm);
      await refresh({ quiet: true });
      return true;
    });
    if (ok) flashNotice("Partners strip saved.");
  }

  async function runSaveHomeSettings() {
    const ok = await withBusy("Saving home settings…", async () => {
      await saveHomeSettings(homeForm);
      await refresh({ quiet: true });
      return true;
    });
    if (ok) flashNotice("Home apps & hero settings saved.");
  }

  async function runSaveAppsOrder() {
    const ok = await withBusy("Saving order…", async () => {
      await saveAppsOrder(apps.map((app) => app.id));
      await refresh({ quiet: true });
      return true;
    });
    if (ok) {
      flashNotice("Catalog order saved. Home, Apps, and hero use this order.");
    }
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
      e.preventDefault();
      if (busy) return;
      if (tab === "apps" && appForm) void runSaveApp();
      else if (tab === "about") void runSaveAbout();
      else if (tab === "partners") void runSavePartners();
      else if (tab === "apps") void runSaveHomeSettings();
      else if (tab === "phrases") void savePhrase();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, appForm, aboutForm, partnersForm, homeForm, apps, busy]);

  function showGeneratedCodes(codes: string[]) {
    if (generatedClearTimer.current) clearTimeout(generatedClearTimer.current);
    setLastGeneratedCodes(codes);
    generatedClearTimer.current = setTimeout(() => {
      setLastGeneratedCodes([]);
      generatedClearTimer.current = null;
    }, 5000);
  }

  useEffect(() => {
    getRedirectResult(auth).catch(() => {
      setError("Sign-in failed. Try again.");
    });
    return () => {
      if (noticeTimer.current) clearTimeout(noticeTimer.current);
      if (generatedClearTimer.current) clearTimeout(generatedClearTimer.current);
    };
  }, []);

  async function refresh(options?: { quiet?: boolean }) {
    const quiet = options?.quiet === true;
    if (!quiet) {
      setBusy(true);
      setBusyLabel("Loading…");
    }
    setError("");
    try {
      await seedAppsFromStatic();
      const [p, d, a, pay, appsList, about, partners, home, interest] =
        await Promise.all([
          listPhrases(),
          listDownloads(500),
          listActivations(150),
          listLicensePayments().catch(() => [] as LicensePayment[]),
          loadAllAppsAdmin(),
          loadAboutContent(),
          loadPartnersContent(),
          loadHomeSettings(),
          loadAppInterestCounts().catch(() => [] as AppInterestCounts[]),
        ]);
      setPhrases(p);
      setDownloads(d);
      setActivations(a);
      setPayments(pay);
      setApps(appsList);
      setAboutForm(about);
      setPartnersForm(partners);
      setHomeForm(home);
      setInterestCounts(interest);
      const urls: Record<string, string> = {};
      await Promise.all(
        pay
          .filter((item) => item.storagePath)
          .map(async (item) => {
            try {
              urls[item.id] = await getDownloadURL(ref(storage, item.storagePath));
            } catch {
              /* receipt may be missing */
            }
          }),
      );
      setReceiptUrls(urls);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin data.");
    } finally {
      if (!quiet) setBusy(false);
    }
  }

  useEffect(() => {
    if (isAdmin) {
      void refresh();
    }
  }, [isAdmin]);

  async function login() {
    setError("");
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: string }).code || "")
          : "";
      if (
        code.includes("popup") ||
        code.includes("cancelled") ||
        code.includes("network-request-failed")
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch {
          setError("Sign-in failed. Try again.");
          return;
        }
      }
      setError("Sign-in failed. Try again.");
    }
  }

  async function savePhrase() {
    if (phraseForm.id) {
      const result = await withBusy("Saving phrase…", async () => {
        await upsertPhrase({
          code: phraseForm.code,
          appId: phraseForm.appId,
          company: phraseForm.company,
          note: phraseForm.note,
          maxDownloads: 1,
          active: phraseForm.active,
          singleUse: true,
        });
        setPhraseForm({
          id: "",
          code: "",
          appId: "landplot-mapper",
          company: "",
          note: "",
          quantity: 1,
          active: true,
        });
        await refresh({ quiet: true });
        return phraseForm.code.toUpperCase();
      });
      if (result) flashNotice(`Phrase ${result} saved.`);
      return;
    }

    const qty = Math.max(1, Math.floor(Number(phraseForm.quantity) || 1));
    const result = await withBusy(
      qty === 1 ? "Generating phrase…" : `Generating ${qty} phrases…`,
      async () => {
        const created = await bulkCreatePhrases({
          company: phraseForm.company,
          note: phraseForm.note,
          appId: phraseForm.appId,
          count: qty,
        });
        showGeneratedCodes(created.codes);
        setSelectedPhraseIds(created.codes);
        setPhraseForm({
          id: "",
          code: "",
          appId: phraseForm.appId,
          company: "",
          note: "",
          quantity: 1,
          active: true,
        });
        await refresh({ quiet: true });
        return created.codes;
      },
    );
    if (result?.length) {
      flashNotice(
        result.length === 1
          ? `Phrase ${result[0]} ready (one-time use).`
          : `${result.length} one-time phrases generated.`,
      );
    }
  }

  async function uploadAppFile(
    file: File,
    kind: "exe" | "icon" | "screenshot" | "cover" | "gallery" | "video",
  ) {
    if (!appForm) return;
    const appId = appForm.id;
    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    setError("");
    try {
      const storagePath =
        kind === "exe"
          ? `site_installers/${appId}/installer.exe`
          : `site_apps/${appId}/${kind}-${Date.now()}-${safeName}`;
      const url = await uploadToStorage(
        storagePath,
        file,
        `${kind}: ${file.name}`,
        `app-${kind}`,
      );
      const isGif =
        kind === "video" &&
        (file.type === "image/gif" || /\.gif$/i.test(file.name));
      setAppForm((prev) => {
        if (!prev || prev.id !== appId) return prev;
        if (kind === "exe") {
          return {
            ...prev,
            windowsDownloadUrl: "private",
            lastUpdatedAt: new Date().toISOString(),
          };
        }
        if (kind === "icon") return { ...prev, icon: url };
        if (kind === "cover") return { ...prev, cover: url };
        if (kind === "gallery" || isGif) {
          return { ...prev, gallery: [...(prev.gallery || []), url] };
        }
        if (kind === "video") {
          return {
            ...prev,
            promoVideos: [...(prev.promoVideos || []), { title: file.name, url }],
          };
        }
        return {
          ...prev,
          screenshots: [...(prev.screenshots || []), url],
        };
      });
      flashNotice(
        isGif
          ? "GIF added to gallery. Click Save app."
          : "Upload complete. Click Save app.",
      );
    } catch (err) {
      const cancelled =
        err && typeof err === "object" && "code" in err
          ? String((err as { code?: string }).code || "").includes("canceled")
          : false;
      if (!cancelled) {
        setError(err instanceof Error ? err.message : String(err));
      }
    }
  }

  if (!ready) {
    return (
      <InnerPageShell>
        <div className="min-h-[60vh] flex items-center justify-center pt-[4.5rem] lg:pt-[5vw] text-[#152238]">
          Loading…
        </div>
      </InnerPageShell>
    );
  }

  if (!user) {
    return (
      <InnerPageShell>
        <section className="min-h-[70vh] flex items-center justify-center px-6 pt-32 pb-24 bg-[#0f1a2a]">
          <div className="w-full max-w-md rounded-2xl bg-[#152238] p-8 text-[#f4f7fb]">
            <p className="text-[11px] tracking-[0.2em] uppercase text-[#f4f7fb]/60">Admin</p>
            <h1 className="mt-2 text-2xl font-medium">Sign in if you are admin</h1>
            <p className="mt-3 text-sm text-[#f4f7fb]/75">
              Continue with Google to open the admin panel.
            </p>
            {error && (
              <div className="mt-4 rounded-xl bg-red-950/50 border border-red-500/40 p-3 text-sm text-red-200">
                {error}
              </div>
            )}
            <button
              type="button"
              onClick={login}
              className="mt-6 w-full h-11 rounded-[60px] bg-[#3d7ea6] text-[12px] tracking-[0.15em] uppercase"
            >
              Sign in
            </button>
            <Link href="/" className="mt-4 block text-center text-sm text-[#f4f7fb]/60 hover:text-[#f4f7fb]">
              Back to site
            </Link>
          </div>
        </section>
      </InnerPageShell>
    );
  }

  if (!isAdmin) {
    return (
      <InnerPageShell>
        <section className="min-h-[70vh] flex items-center justify-center px-6 pt-32 pb-24 bg-[#0f1a2a]">
          <div className="w-full max-w-md rounded-2xl bg-[#152238] p-8 text-[#f4f7fb]">
            <h1 className="text-2xl font-medium">Access denied</h1>
            <p className="mt-3 text-sm text-[#f4f7fb]/75">
              This account is not authorized for admin.
            </p>
            <button
              type="button"
              onClick={() => void logout()}
              className="mt-6 w-full h-11 rounded-[60px] bg-[#3d7ea6]"
            >
              Sign out
            </button>
            <Link href="/" className="mt-4 block text-center text-sm text-[#f4f7fb]/60 hover:text-[#f4f7fb]">
              Back to site
            </Link>
          </div>
        </section>
      </InnerPageShell>
    );
  }

  return (
    <InnerPageShell bare>
      <div className="admin-panel min-h-screen bg-[#f0f4f8] text-[#152238] relative">
      {busy && (
        <div
          className={`fixed left-5 z-[95] rounded-2xl bg-[#152238] text-white px-4 py-3 shadow-lg text-sm flex items-center gap-2 pointer-events-none ${
            showSaveDock ? "bottom-24" : "bottom-5"
          }`}
        >
          <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
          {busyLabel}
        </div>
      )}
      <div
        className={`fixed right-5 top-5 z-[95] transition-all duration-300 ${
          noticeVisible && notice
            ? "opacity-100 translate-y-0"
            : "opacity-0 -translate-y-2 pointer-events-none"
        }`}
      >
        <div className="rounded-2xl bg-emerald-700 text-white px-5 py-3 shadow-lg text-sm flex items-center gap-2">
          <Icon icon="mdi:check-circle" className="w-5 h-5 shrink-0" />
          <span>{notice}</span>
        </div>
      </div>
      <header className="bg-[#0f1a2a] text-[#f4f7fb] px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] tracking-[0.2em] uppercase opacity-60">Admin</p>
          <h1 className="text-xl font-medium">Control panel</h1>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <button type="button" onClick={() => void refresh()} className="underline opacity-80">
            Refresh
          </button>
          <Link href="/" className="underline opacity-80">
            Site
          </Link>
          <Link href="/apps/" className="underline opacity-80">
            Apps
          </Link>
          <a
            href="https://console.firebase.google.com/project/landplot-mapper-field/firestore"
            target="_blank"
            rel="noreferrer"
            className="underline opacity-80"
          >
            Firestore
          </a>
          <a
            href="https://console.firebase.google.com/project/landplot-mapper-field/storage"
            target="_blank"
            rel="noreferrer"
            className="underline opacity-80"
          >
            Storage
          </a>
          <button type="button" onClick={() => void logout()} className="underline opacity-80">
            Sign out
          </button>
        </div>
      </header>

      <div className="sticky top-0 z-40 px-6 py-3 flex flex-wrap gap-2 bg-[#f0f4f8]/95 backdrop-blur border-b border-[#152238]/10">
        {(
          [
            ["phrases", "Phrases"],
            ["downloads", "Downloads"],
            ["activations", "PC activations"],
            ["payments", "Payments"],
            ["apps", "Apps"],
            ["interest", "Waitlist"],
            ["about", "About page"],
            ["partners", "Partners"],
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

      <div
        className={`p-6 min-w-0 max-w-full ${
          showSaveDock ? "pb-28" : ""
        }`}
      >
        {error && <p className="mb-3 text-sm text-red-700">{error}</p>}

        {tab === "phrases" && (
          <section className="grid lg:grid-cols-2 gap-6 items-start">
            <div className="bg-white rounded-2xl p-5 shadow-sm">
              <h2 className="text-lg font-medium">
                {phraseForm.id ? "Edit phrase" : "Generate one-time phrases"}
              </h2>
              <p className="mt-2 text-sm opacity-70">
                Enter company details and how many PCs need licenses. Each generated code works
                once for download + activation, then cannot be reused.
              </p>
              <div className="mt-4 grid gap-3">
                {phraseForm.id ? (
                  <input
                    className="h-10 rounded-xl border px-3 uppercase bg-[#f0f4f8]"
                    value={phraseForm.code}
                    readOnly
                  />
                ) : null}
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
                {!phraseForm.id ? (
                  <label className="text-sm">
                    Number of one-time phrase codes
                    <input
                      type="number"
                      min={1}
                      max={200}
                      className="mt-1 h-10 w-full rounded-xl border px-3"
                      value={phraseForm.quantity}
                      onChange={(e) =>
                        setPhraseForm({
                          ...phraseForm,
                          quantity: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                    />
                  </label>
                ) : (
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={phraseForm.active}
                      onChange={(e) => setPhraseForm({ ...phraseForm, active: e.target.checked })}
                    />
                    Active (turn off to revoke this code)
                  </label>
                )}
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
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void savePhrase()}
                    className="h-11 px-5 rounded-[60px] bg-[#152238] text-white text-[12px] tracking-[0.15em] uppercase"
                  >
                    {phraseForm.id
                      ? "Save phrase"
                      : phraseForm.quantity > 1
                        ? `Generate ${phraseForm.quantity} phrases`
                        : "Generate phrase"}
                  </button>
                  {phraseForm.id ? (
                    <button
                      type="button"
                      className="h-11 px-5 rounded-[60px] border text-[12px] tracking-[0.12em] uppercase"
                      onClick={() =>
                        setPhraseForm({
                          id: "",
                          code: "",
                          appId: "landplot-mapper",
                          company: "",
                          note: "",
                          quantity: 1,
                          active: true,
                        })
                      }
                    >
                      Cancel edit
                    </button>
                  ) : null}
                </div>
              </div>

              {lastGeneratedCodes.length > 0 && (
                <div className="mt-5 rounded-xl border bg-[#f7fafc] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">
                      Just generated ({lastGeneratedCodes.length}) — hides in 5s
                    </p>
                    <button
                      type="button"
                      className="text-sm underline"
                      onClick={() => {
                        void navigator.clipboard.writeText(lastGeneratedCodes.join("\n"));
                        flashNotice("Codes copied.");
                      }}
                    >
                      Copy all
                    </button>
                  </div>
                  <ul className="mt-2 max-h-40 overflow-auto space-y-1 font-mono text-xs">
                    {lastGeneratedCodes.map((code) => (
                      <li key={code}>{code}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm overflow-x-auto">
              <h2 className="text-lg font-medium">All phrases</h2>
              <p className="mt-1 text-sm opacity-70">
                Unused → not used yet. Downloaded → installer taken. Activated → PC licensed.
                Off → revoked / spent. Trial phrases stay on this list so you can see who
                requested them. Unused trial codes turn off after 5 minutes.
              </p>

              {(() => {
                const q = phraseQuery.trim().toLowerCase();
                const filtered = phrases
                  .filter((p) => {
                    const status = phraseUseStatus(p, downloads);
                    if (phraseStatusFilter !== "all" && status !== phraseStatusFilter) {
                      return false;
                    }
                    if (!q) return true;
                    return (
                      p.code.toLowerCase().includes(q) ||
                      p.company.toLowerCase().includes(q) ||
                      p.note.toLowerCase().includes(q) ||
                      (p.batchId || "").toLowerCase().includes(q)
                    );
                  })
                  .sort((a, b) => {
                    const statusA = phraseUseStatus(a, downloads);
                    const statusB = phraseUseStatus(b, downloads);
                    switch (phraseSort) {
                      case "when-asc":
                        return a.createdAt.localeCompare(b.createdAt);
                      case "code-asc":
                        return a.code.localeCompare(b.code);
                      case "code-desc":
                        return b.code.localeCompare(a.code);
                      case "company-asc":
                        return (a.company || "").localeCompare(b.company || "") || a.code.localeCompare(b.code);
                      case "status-asc":
                        return statusA.localeCompare(statusB) || a.code.localeCompare(b.code);
                      case "when-desc":
                      default:
                        return b.createdAt.localeCompare(a.createdAt);
                    }
                  });
                const visibleIds = filtered.map((p) => p.id);
                const allVisibleSelected =
                  visibleIds.length > 0 && visibleIds.every((id) => selectedPhraseIds.includes(id));

                return (
                  <>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <input
                        className="h-10 min-w-[12rem] flex-1 rounded-xl border px-3 text-sm"
                        placeholder="Search code, company, note…"
                        value={phraseQuery}
                        onChange={(e) => setPhraseQuery(e.target.value)}
                      />
                      <select
                        className="h-10 rounded-xl border px-3 text-sm"
                        value={phraseStatusFilter}
                        onChange={(e) =>
                          setPhraseStatusFilter(e.target.value as typeof phraseStatusFilter)
                        }
                      >
                        <option value="all">All statuses</option>
                        <option value="unused">Unused</option>
                        <option value="downloaded">Downloaded</option>
                        <option value="activated">Activated</option>
                        <option value="off">Off</option>
                      </select>
                      <select
                        className="h-10 rounded-xl border px-3 text-sm"
                        value={phraseSort}
                        onChange={(e) => setPhraseSort(e.target.value as typeof phraseSort)}
                      >
                        <option value="when-desc">Newest first</option>
                        <option value="when-asc">Oldest first</option>
                        <option value="code-asc">Code A–Z</option>
                        <option value="code-desc">Code Z–A</option>
                        <option value="company-asc">Company A–Z</option>
                        <option value="status-asc">Status</option>
                      </select>
                      <button
                        type="button"
                        className="h-10 px-4 rounded-xl border text-sm"
                        onClick={() => {
                          if (allVisibleSelected) {
                            setSelectedPhraseIds((prev) =>
                              prev.filter((id) => !visibleIds.includes(id)),
                            );
                          } else {
                            setSelectedPhraseIds((prev) => [
                              ...new Set([...prev, ...visibleIds]),
                            ]);
                          }
                        }}
                      >
                        {allVisibleSelected ? "Unselect visible" : "Select visible"}
                      </button>
                      <button
                        type="button"
                        className="h-10 px-4 rounded-xl bg-[#152238] text-white text-sm disabled:opacity-40"
                        disabled={selectedPhraseIds.length === 0}
                        onClick={() => {
                          const codes = phrases
                            .filter((p) => selectedPhraseIds.includes(p.id))
                            .map((p) => p.code);
                          void navigator.clipboard.writeText(codes.join("\n"));
                          flashNotice(
                            `${codes.length} phrase${codes.length === 1 ? "" : "s"} copied.`,
                          );
                        }}
                      >
                        Copy selected ({selectedPhraseIds.length})
                      </button>
                      <button
                        type="button"
                        className="h-10 px-4 rounded-xl border border-red-300 text-red-700 text-sm disabled:opacity-40"
                        disabled={selectedPhraseIds.length === 0}
                        onClick={() => {
                          const count = selectedPhraseIds.length;
                          if (
                            !window.confirm(
                              `Delete ${count} selected phrase${count === 1 ? "" : "s"}? This cannot be undone.`,
                            )
                          ) {
                            return;
                          }
                          const ids = [...selectedPhraseIds];
                          void withBusy(`Deleting ${ids.length}…`, async () => {
                            await deletePhrases(ids);
                            setSelectedPhraseIds([]);
                            await refresh({ quiet: true });
                            return true;
                          }).then((ok) => {
                            if (ok) {
                              flashNotice(
                                `${ids.length} phrase${ids.length === 1 ? "" : "s"} deleted.`,
                              );
                            }
                          });
                        }}
                      >
                        Delete selected ({selectedPhraseIds.length})
                      </button>
                    </div>

                    <table className="mt-4 w-full text-sm">
                      <thead>
                        <tr className="text-left border-b">
                          <th className="py-2 w-10">
                            <input
                              type="checkbox"
                              aria-label="Select all visible phrases"
                              checked={allVisibleSelected}
                              onChange={() => {
                                if (allVisibleSelected) {
                                  setSelectedPhraseIds((prev) =>
                                    prev.filter((id) => !visibleIds.includes(id)),
                                  );
                                } else {
                                  setSelectedPhraseIds((prev) => [
                                    ...new Set([...prev, ...visibleIds]),
                                  ]);
                                }
                              }}
                            />
                          </th>
                          <th>Code</th>
                          <th>Company</th>
                          <th>Status</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-4 text-sm opacity-60">
                              No phrases match this filter.
                            </td>
                          </tr>
                        )}
                        {filtered.map((p) => {
                          const status = phraseUseStatus(p, downloads);
                          const statusTone =
                            status === "unused"
                              ? "text-emerald-800"
                              : status === "activated"
                                ? "text-blue-800"
                                : status === "downloaded"
                                  ? "text-amber-800"
                                  : "text-red-700";
                          const checked = selectedPhraseIds.includes(p.id);
                          return (
                            <tr key={p.id} className="border-b border-black/5">
                              <td className="py-2">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  aria-label={`Select ${p.code}`}
                                  onChange={() =>
                                    setSelectedPhraseIds((prev) =>
                                      checked
                                        ? prev.filter((id) => id !== p.id)
                                        : [...prev, p.id],
                                    )
                                  }
                                />
                              </td>
                              <td className="font-mono text-xs sm:text-sm">
                                {p.code}
                                {p.trial ? (
                                  <span className="ml-1 text-[10px] uppercase tracking-wide opacity-50">
                                    Trial
                                  </span>
                                ) : null}
                                {p.renewal ? (
                                  <span className="ml-1 text-[10px] uppercase tracking-wide opacity-50">
                                    This PC
                                  </span>
                                ) : null}
                              </td>
                              <td>{p.company || "—"}</td>
                              <td className={statusTone}>
                                {phraseStatusLabel(status)}
                                {p.singleUse !== false ? (
                                  <span className="ml-1 text-[10px] uppercase tracking-wide opacity-50">
                                    1×
                                  </span>
                                ) : null}
                              </td>
                              <td className="text-right space-x-2 whitespace-nowrap">
                                <button
                                  type="button"
                                  className="underline"
                                  onClick={() => {
                                    void navigator.clipboard.writeText(p.code);
                                    flashNotice("Phrase copied.");
                                  }}
                                >
                                  Copy
                                </button>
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
                                      quantity: 1,
                                      active: p.active,
                                    })
                                  }
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="underline"
                                  onClick={() =>
                                    void withBusy(
                                      p.active ? "Revoking…" : "Restoring…",
                                      async () => {
                                        await setPhraseActive(p.id, !p.active);
                                        await refresh({ quiet: true });
                                        return true;
                                      },
                                    ).then((ok) => {
                                      if (ok) {
                                        flashNotice(
                                          p.active ? "Phrase revoked." : "Phrase restored.",
                                        );
                                      }
                                    })
                                  }
                                >
                                  {p.active ? "Revoke" : "Restore"}
                                </button>
                                <button
                                  type="button"
                                  className="underline text-red-700"
                                  onClick={() =>
                                    void deletePhrase(p.id)
                                      .then(() => refresh({ quiet: true }))
                                      .then(() => {
                                        setSelectedPhraseIds((prev) =>
                                          prev.filter((id) => id !== p.id),
                                        );
                                        flashNotice("Phrase removed.");
                                      })
                                  }
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </>
                );
              })()}
            </div>
          </section>
        )}

        {tab === "downloads" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm overflow-x-auto">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-lg font-medium">Download log</h2>
                <p className="mt-1 text-sm opacity-70">
                  Filter and sort seats. Remove deletes the log row and frees a phrase seat when it was still valid.
                </p>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <input
                className="h-10 min-w-[12rem] flex-1 rounded-xl border px-3 text-sm"
                placeholder="Search phrase or IP"
                value={downloadQuery}
                onChange={(e) => setDownloadQuery(e.target.value)}
              />
              <select
                className="h-10 rounded-xl border px-3 text-sm"
                value={downloadStatus}
                onChange={(e) => setDownloadStatus(e.target.value as typeof downloadStatus)}
              >
                <option value="all">All statuses</option>
                <option value="ok">OK only</option>
                <option value="revoked">Revoked only</option>
              </select>
              <select
                className="h-10 rounded-xl border px-3 text-sm"
                value={downloadActivated}
                onChange={(e) => setDownloadActivated(e.target.value as typeof downloadActivated)}
              >
                <option value="all">All activation</option>
                <option value="yes">Activated</option>
                <option value="no">Not activated</option>
              </select>
              <select
                className="h-10 rounded-xl border px-3 text-sm"
                value={downloadSort}
                onChange={(e) => setDownloadSort(e.target.value as typeof downloadSort)}
              >
                <option value="when-desc">Newest first</option>
                <option value="when-asc">Oldest first</option>
                <option value="phrase-asc">Phrase A–Z</option>
                <option value="phrase-desc">Phrase Z–A</option>
                <option value="ip-asc">IP A–Z</option>
                <option value="status-asc">Status</option>
              </select>
            </div>

            {(() => {
              const q = downloadQuery.trim().toLowerCase();
              const filtered = downloads
                .filter((d) => {
                  if (downloadStatus === "ok" && d.revoked) return false;
                  if (downloadStatus === "revoked" && !d.revoked) return false;
                  if (downloadActivated === "yes" && !d.activated) return false;
                  if (downloadActivated === "no" && d.activated) return false;
                  if (!q) return true;
                  return (
                    d.phraseCode.toLowerCase().includes(q) ||
                    d.ip.toLowerCase().includes(q) ||
                    d.appId.toLowerCase().includes(q)
                  );
                })
                .sort((a, b) => {
                  switch (downloadSort) {
                    case "when-asc":
                      return a.at.localeCompare(b.at);
                    case "phrase-asc":
                      return a.phraseCode.localeCompare(b.phraseCode);
                    case "phrase-desc":
                      return b.phraseCode.localeCompare(a.phraseCode);
                    case "ip-asc":
                      return a.ip.localeCompare(b.ip);
                    case "status-asc": {
                      const av = `${a.revoked ? 1 : 0}${a.activated ? 1 : 0}`;
                      const bv = `${b.revoked ? 1 : 0}${b.activated ? 1 : 0}`;
                      return av.localeCompare(bv) || b.at.localeCompare(a.at);
                    }
                    case "when-desc":
                    default:
                      return b.at.localeCompare(a.at);
                  }
                });

              return (
                <>
                  <p className="mt-3 text-sm opacity-70">
                    Showing {filtered.length} of {downloads.length}
                  </p>
                  <table className="mt-2 w-full text-sm">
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
                      {filtered.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 opacity-60">
                            No downloads match these filters.
                          </td>
                        </tr>
                      )}
                      {filtered.map((d) => (
                        <tr key={d.id} className="border-b border-black/5">
                          <td className="py-2 whitespace-nowrap">{d.at.slice(0, 19)}</td>
                          <td className="font-mono">{d.phraseCode}</td>
                          <td>{d.ip}</td>
                          <td>{d.activated ? "Yes" : "No"}</td>
                          <td>{d.revoked ? "Revoked" : "OK"}</td>
                          <td className="text-right space-x-3 whitespace-nowrap">
                            <button
                              type="button"
                              className="underline"
                              onClick={() => void revokeDownload(d.id, !d.revoked).then(() => refresh())}
                            >
                              {d.revoked ? "Restore" : "Revoke"}
                            </button>
                            <button
                              type="button"
                              className="underline text-red-700"
                              onClick={() => {
                                if (
                                  !window.confirm(
                                    `Remove download ${d.phraseCode} from ${d.at.slice(0, 19)}? This cannot be undone.`,
                                  )
                                ) {
                                  return;
                                }
                                void deleteDownload(d.id)
                                  .then(() => refresh())
                                  .catch((err) => setError(String(err)));
                              }}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              );
            })()}
          </section>
        )}

        {tab === "payments" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm">
            <h2 className="text-lg font-medium">License payments</h2>
            <p className="mt-1 text-sm opacity-70">
              Check the screenshot. Approve to issue a paid phrase. If the buyer
              sent a PC id, that phrase works only on that computer.
            </p>
            <div className="mt-4 grid gap-4">
              {payments.length === 0 ? (
                <p className="text-sm opacity-60">No payment requests yet.</p>
              ) : (
                payments.map((item) => (
                  <article
                    key={item.id}
                    className="rounded-xl border border-black/10 p-4 grid gap-3 lg:grid-cols-[220px_1fr]"
                  >
                    <div>
                      {receiptUrls[item.id] ? (
                        <a href={receiptUrls[item.id]} target="_blank" rel="noreferrer">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={receiptUrls[item.id]}
                            alt={`Receipt from ${item.name}`}
                            className="w-full rounded-lg border object-contain max-h-56 bg-[#f8fafc]"
                          />
                        </a>
                      ) : (
                        <p className="text-sm opacity-60">Screenshot unavailable</p>
                      )}
                      {item.storagePath || receiptUrls[item.id] ? (
                        <button
                          type="button"
                          className="mt-2 px-4 h-10 rounded-full border text-[12px] tracking-[0.12em] uppercase"
                          onClick={async () => {
                            const ok = window.confirm(
                              "Remove this receipt screenshot from Storage? The payment record will stay.",
                            );
                            if (!ok) return;
                            setBusy(true);
                            setBusyLabel("Removing receipt…");
                            setError("");
                            const result = await removeLicenseReceipt(item.id);
                            setBusy(false);
                            if (!result.ok) {
                              setError(result.error);
                              return;
                            }
                            flashNotice("Receipt removed.");
                            await refresh({ quiet: true });
                          }}
                        >
                          Remove receipt
                        </button>
                      ) : null}
                    </div>
                    <div className="text-sm grid gap-1">
                      <p className="font-medium">
                        {item.name} · {item.status}
                      </p>
                      <p>{item.email}{item.phone ? ` · ${item.phone}` : ""}</p>
                      <p>App: {item.appId}</p>
                      <p>Method: {item.method || "—"}</p>
                      <p className="font-mono text-xs break-all">
                        PC id: {item.machineId || "not sent — phrase can download"}
                      </p>
                      {item.note ? <p>Note: {item.note}</p> : null}
                      {item.phraseCode ? (
                        <p className="font-mono">Phrase: {item.phraseCode}</p>
                      ) : null}
                      {item.rejectReason ? <p>Rejected: {item.rejectReason}</p> : null}
                      <p className="opacity-60">{item.createdAt}</p>
                      {item.status === "pending" ? (
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            className="px-4 h-10 rounded-full bg-[#152238] text-white text-[12px] tracking-[0.12em] uppercase"
                            onClick={async () => {
                              setBusy(true);
                              setBusyLabel("Approving payment…");
                              setError("");
                              const result = await approveLicensePayment(item.id);
                              setBusy(false);
                              if (!result.ok) {
                                setError(result.error);
                                return;
                              }
                              flashNotice(`Issued phrase ${result.phraseCode}`);
                              await refresh({ quiet: true });
                            }}
                          >
                            Approve and issue phrase
                          </button>
                          <button
                            type="button"
                            className="px-4 h-10 rounded-full border text-[12px] tracking-[0.12em] uppercase"
                            onClick={async () => {
                              setBusy(true);
                              setBusyLabel("Rejecting payment…");
                              setError("");
                              const result = await rejectLicensePayment(item.id);
                              setBusy(false);
                              if (!result.ok) {
                                setError(result.error);
                                return;
                              }
                              flashNotice("Payment request rejected");
                              await refresh({ quiet: true });
                            }}
                          >
                            Reject
                          </button>
                        </div>
                      ) : null}
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
        )}

        {tab === "activations" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm overflow-x-auto">
            <h2 className="text-lg font-medium">PC activations</h2>
            <p className="mt-1 text-sm opacity-70">
              Revoke blocks that PC. Set re-check schedule per PC or in batch
              (minutes → never). The Windows app fetches its own schedule on
              each online check.
            </p>
            <div className="mt-4 flex flex-wrap gap-2 items-end rounded-xl border p-3 bg-[#f8fafc]">
              <label className="grid gap-1 text-xs">
                <span className="opacity-70">Batch schedule amount</span>
                <input
                  type="number"
                  min={1}
                  className="h-10 rounded-xl border px-3 w-28"
                  disabled={batchIntervalUnit === "infinity"}
                  value={batchIntervalUnit === "infinity" ? "" : batchIntervalAmount}
                  onChange={(e) =>
                    setBatchIntervalAmount(Math.max(1, Math.floor(Number(e.target.value) || 1)))
                  }
                />
              </label>
              <label className="grid gap-1 text-xs">
                <span className="opacity-70">Unit</span>
                <select
                  className="h-10 rounded-xl border px-3"
                  value={batchIntervalUnit}
                  onChange={(e) =>
                    setBatchIntervalUnit(e.target.value as LicenseIntervalUnit)
                  }
                >
                  <option value="minute">Minutes</option>
                  <option value="hour">Hours</option>
                  <option value="day">Days</option>
                  <option value="infinity">Never (infinity)</option>
                </select>
              </label>
              <button
                type="button"
                className="h-10 px-4 rounded-xl bg-[#152238] text-white text-sm disabled:opacity-50"
                disabled={busy || selectedActivationIds.length === 0}
                onClick={() =>
                  void withBusy("Updating schedules…", async () => {
                    const minutes = combineLicenseInterval(
                      batchIntervalAmount,
                      batchIntervalUnit,
                    );
                    const n = await setActivationsLicenseInterval(
                      selectedActivationIds,
                      minutes,
                    );
                    await refresh({ quiet: true });
                    setSelectedActivationIds([]);
                    flashNotice(
                      `Updated ${n} activation${n === 1 ? "" : "s"} → ${formatLicenseInterval(minutes)}.`,
                    );
                  })
                }
              >
                Apply to selected ({selectedActivationIds.length})
              </button>
              <button
                type="button"
                className="h-10 px-3 rounded-xl border text-sm"
                onClick={() =>
                  setSelectedActivationIds(activations.map((a) => a.id))
                }
              >
                Select all
              </button>
              <button
                type="button"
                className="h-10 px-3 rounded-xl border text-sm"
                onClick={() => setSelectedActivationIds([])}
              >
                Clear
              </button>
            </div>
            <table className="mt-4 w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="py-2 w-8" />
                  <th>When</th>
                  <th>Phrase</th>
                  <th>Machine</th>
                  <th>Re-check</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {activations.map((a) => {
                  const split = splitLicenseInterval(a.licenseCheckIntervalMinutes);
                  return (
                    <tr key={a.id} className="border-b border-black/5 align-top">
                      <td className="py-2">
                        <input
                          type="checkbox"
                          checked={selectedActivationIds.includes(a.id)}
                          onChange={(e) =>
                            setSelectedActivationIds((prev) =>
                              e.target.checked
                                ? [...prev, a.id]
                                : prev.filter((id) => id !== a.id),
                            )
                          }
                        />
                      </td>
                      <td className="py-2 whitespace-nowrap">
                        {String(a.activatedAt).slice(0, 19)}
                      </td>
                      <td className="font-mono">{a.phraseCode || "—"}</td>
                      <td className="font-mono text-xs">{a.machineId.slice(0, 16)}…</td>
                      <td className="py-2">
                        <div className="flex flex-wrap gap-1 items-center">
                          <input
                            type="number"
                            min={1}
                            className="h-8 rounded-lg border px-2 w-20 text-xs"
                            disabled={split.unit === "infinity"}
                            value={split.unit === "infinity" ? "" : split.amount}
                            onChange={(e) => {
                              const minutes = combineLicenseInterval(
                                Number(e.target.value) || 1,
                                split.unit === "infinity" ? "day" : split.unit,
                              );
                              setActivations((prev) =>
                                prev.map((row) =>
                                  row.id === a.id
                                    ? { ...row, licenseCheckIntervalMinutes: minutes }
                                    : row,
                                ),
                              );
                            }}
                          />
                          <select
                            className="h-8 rounded-lg border px-2 text-xs"
                            value={split.unit}
                            onChange={(e) => {
                              const unit = e.target.value as LicenseIntervalUnit;
                              const minutes = combineLicenseInterval(
                                split.amount || 1,
                                unit,
                              );
                              setActivations((prev) =>
                                prev.map((row) =>
                                  row.id === a.id
                                    ? { ...row, licenseCheckIntervalMinutes: minutes }
                                    : row,
                                ),
                              );
                            }}
                          >
                            <option value="minute">min</option>
                            <option value="hour">hr</option>
                            <option value="day">day</option>
                            <option value="infinity">never</option>
                          </select>
                          <button
                            type="button"
                            className="underline text-xs"
                            onClick={() =>
                              void withBusy("Saving schedule…", async () => {
                                await setActivationLicenseInterval(
                                  a.id,
                                  a.licenseCheckIntervalMinutes,
                                );
                                flashNotice(
                                  `Saved ${formatLicenseInterval(a.licenseCheckIntervalMinutes)}.`,
                                );
                              })
                            }
                          >
                            Save
                          </button>
                        </div>
                      </td>
                      <td>
                        {a.revoked
                          ? "Revoked"
                          : a.trial
                            ? `Trial${a.licenseExpiresAt ? ` until ${a.licenseExpiresAt.slice(0, 10)}` : ""}`
                            : "Active"}
                      </td>
                      <td className="text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          className="underline"
                          onClick={() =>
                            void revokeActivation(a.id, !a.revoked).then(() => refresh())
                          }
                        >
                          {a.revoked ? "Restore" : "Revoke"}
                        </button>
                        <button
                          type="button"
                          className="underline text-red-700"
                          onClick={() =>
                            void deleteActivation(a.id)
                              .then(() => refresh({ quiet: true }))
                              .then(() => flashNotice("Activation removed."))
                              .catch((err) => setError(String(err)))
                          }
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
        )}

        {tab === "interest" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm max-w-3xl">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-medium">Waitlist & interest (private)</h2>
              <button
                type="button"
                className="text-sm underline"
                onClick={() => void refresh({ quiet: true })}
              >
                Refresh
              </button>
            </div>
            <p className="mt-2 text-sm opacity-70">
              Visitors can optionally tap that they are waiting for an in-progress
              product. Counts stay here only — never shown on the public site.
            </p>
            {interestCounts.length === 0 ? (
              <p className="mt-6 text-sm opacity-60">No interest taps yet.</p>
            ) : (
              <div className="mt-5 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left border-b opacity-60">
                      <th className="py-2 pr-3">App</th>
                      <th className="py-2 pr-3">Waiting</th>
                      <th className="py-2 pr-3">Interested</th>
                      <th className="py-2 pr-3">Not for me</th>
                      <th className="py-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {interestCounts.map((row) => {
                      const appName =
                        apps.find((a) => a.id === row.appId)?.name || row.appId;
                      return (
                        <tr key={row.appId} className="border-b border-black/5">
                          <td className="py-3 pr-3 font-medium">{appName}</td>
                          <td className="py-3 pr-3">{row.waiting}</td>
                          <td className="py-3 pr-3">{row.interested}</td>
                          <td className="py-3 pr-3">{row.notNow}</td>
                          <td className="py-3 font-medium">{row.total}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === "apps" && (
          <section className="grid lg:grid-cols-2 gap-6 items-start">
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
                      inProgress: false,
                      requiresPhrase: false,
                      licensePrice: 0,
                      licenseCurrency: "ETB",
                      paymentInstructions: "",
                      licenseCheckIntervalMinutes: 14 * 24 * 60,
                      sortOrder: apps.length,
                      lastUpdatedAt: new Date().toISOString(),
                      screenshots: [],
                      gallery: [],
                      features: [],
                      notes: [],
                      promoVideos: [],
                      extraLinks: [],
                      page: resolveAppPage({
                        id: "new",
                        name: "New app",
                        tagline: "",
                        description: "",
                        version: "1.0.0",
                        category: "Apps",
                        screenshots: [],
                        gallery: [],
                        features: [],
                        notes: [],
                        promoVideos: [],
                        inProgress: false,
                      }),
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
                        onClick={() =>
                          setAppForm({
                            ...app,
                            notes: app.notes || [],
                            promoVideos: app.promoVideos || [],
                            extraLinks: app.extraLinks || [],
                            gallery: app.gallery || [],
                            screenshots: app.screenshots || [],
                            features: app.features || [],
                            page: resolveAppPage(app),
                          })
                        }
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{app.name}</span>
                          <span className="text-xs opacity-60">
                            {app.visible ? "Visible" : "Hidden"}
                            {app.inProgress ? " · In progress" : ""}
                            {app.downloadsPaused ? " · Paused" : ""}
                            {formatAppLastUpdated(app.lastUpdatedAt)
                              ? ` · Updated ${formatAppLastUpdated(app.lastUpdatedAt)}`
                              : ""}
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
                  <div className="grid sm:grid-cols-2 gap-3">
                    <label className="grid gap-1 text-sm">
                      <span className="opacity-70">Category</span>
                      <input
                        className="h-10 rounded-xl border px-3"
                        value={appForm.category}
                        onChange={(e) => setAppForm({ ...appForm, category: e.target.value })}
                        placeholder="e.g. Maps & Navigation"
                      />
                    </label>
                    <label className="grid gap-1 text-sm">
                      <span className="opacity-70">Version</span>
                      <input
                        className="h-10 rounded-xl border px-3"
                        value={appForm.version}
                        onChange={(e) => setAppForm({ ...appForm, version: e.target.value })}
                        placeholder="e.g. 1.0.0"
                      />
                    </label>
                  </div>
                  <label className="grid gap-1 text-sm">
                    <span className="opacity-70">Last updated / uploaded</span>
                    <div className="flex flex-wrap gap-2 items-center">
                      <input
                        type="datetime-local"
                        className="h-10 rounded-xl border px-3 flex-1 min-w-[220px]"
                        value={toDateTimeLocalValue(appForm.lastUpdatedAt)}
                        onChange={(e) =>
                          setAppForm({
                            ...appForm,
                            lastUpdatedAt: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : undefined,
                          })
                        }
                      />
                      <button
                        type="button"
                        className="h-10 px-3 rounded-xl border text-sm"
                        onClick={() =>
                          setAppForm({
                            ...appForm,
                            lastUpdatedAt: new Date().toISOString(),
                          })
                        }
                      >
                        Set to now
                      </button>
                    </div>
                    <span className="text-xs opacity-60">
                      Shown on the home page and app page. Uploading a Windows
                      installer also sets this automatically — save the app after
                      upload.
                    </span>
                  </label>
                  <p className="text-xs opacity-60 -mt-1">
                    Shown as “{appForm.category || "Category"} ·{" "}
                    {appForm.version || "Version"}
                    {formatAppLastUpdated(appForm.lastUpdatedAt)
                      ? ` · Updated ${formatAppLastUpdated(appForm.lastUpdatedAt)}`
                      : ""}
                    ”.
                  </p>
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
                    placeholder="Windows installer is private — upload the .exe above"
                  />
                  <div className="rounded-xl border p-3 grid gap-2">
                    <p className="text-sm font-medium">Platforms</p>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={appForm.platforms.includes("windows")}
                        onChange={(e) => {
                          const next = new Set(appForm.platforms);
                          if (e.target.checked) next.add("windows");
                          else next.delete("windows");
                          setAppForm({
                            ...appForm,
                            platforms: Array.from(next) as typeof appForm.platforms,
                          });
                        }}
                      />
                      Windows PC
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={appForm.platforms.includes("android")}
                        onChange={(e) => {
                          const next = new Set(appForm.platforms);
                          if (e.target.checked) next.add("android");
                          else next.delete("android");
                          setAppForm({
                            ...appForm,
                            platforms: Array.from(next) as typeof appForm.platforms,
                          });
                        }}
                      />
                      Android / Google Play
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={appForm.platforms.includes("web")}
                        onChange={(e) => {
                          const next = new Set(appForm.platforms);
                          if (e.target.checked) next.add("web");
                          else next.delete("web");
                          setAppForm({
                            ...appForm,
                            platforms: Array.from(next) as typeof appForm.platforms,
                          });
                        }}
                      />
                      Web / Online
                    </label>
                    {appForm.platforms.includes("web") ? (
                      <input
                        className="h-10 rounded-xl border px-3"
                        value={appForm.webAppUrl || ""}
                        onChange={(e) =>
                          setAppForm({ ...appForm, webAppUrl: e.target.value })
                        }
                        placeholder="Web app URL or path (/apps/…/web/)"
                      />
                    ) : null}
                  </div>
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
                      checked={appForm.inProgress}
                      onChange={(e) => setAppForm({ ...appForm, inProgress: e.target.checked })}
                    />
                    In progress (show app, gray download, “coming soon” notice)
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
                  {(appForm.requiresPhrase || appForm.id === "landplot-mapper") && (
                    <div className="grid gap-2 text-sm rounded-xl border p-3">
                      <span className="opacity-70 font-medium">Paid license price</span>
                      <p className="text-xs opacity-60">
                        Shown on the download popup and payment wall for this app.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          min={0}
                          step="1"
                          className="h-10 rounded-xl border px-3 w-32"
                          value={appForm.licensePrice ?? 0}
                          onChange={(e) =>
                            setAppForm({
                              ...appForm,
                              licensePrice: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                        />
                        <input
                          className="h-10 rounded-xl border px-3 w-24"
                          value={appForm.licenseCurrency || "ETB"}
                          onChange={(e) =>
                            setAppForm({ ...appForm, licenseCurrency: e.target.value.toUpperCase() })
                          }
                          maxLength={8}
                        />
                      </div>
                      <textarea
                        className="min-h-20 rounded-xl border px-3 py-2 text-sm"
                        placeholder="Payment instructions: Telebirr number, bank account, Telegram…"
                        value={appForm.paymentInstructions || ""}
                        onChange={(e) =>
                          setAppForm({ ...appForm, paymentInstructions: e.target.value })
                        }
                      />
                    </div>
                  )}
                  {(appForm.requiresPhrase || appForm.id === "landplot-mapper") && (
                    <div className="grid gap-1 text-sm rounded-xl border p-3">
                      <span className="opacity-70 font-medium">
                        Default license re-check schedule
                      </span>
                      <p className="text-xs opacity-60">
                        Applied to new PC activations. Change existing PCs under
                        the Activations tab (one-by-one or batch). Use Never for
                        no forced online re-check.
                      </p>
                      {(() => {
                        const split = splitLicenseInterval(
                          appForm.licenseCheckIntervalMinutes ?? 14 * 24 * 60,
                        );
                        return (
                          <div className="flex flex-wrap gap-2 items-center mt-1">
                            <input
                              type="number"
                              min={1}
                              className="h-10 rounded-xl border px-3 w-28"
                              disabled={split.unit === "infinity"}
                              value={split.unit === "infinity" ? "" : split.amount}
                              onChange={(e) =>
                                setAppForm({
                                  ...appForm,
                                  licenseCheckIntervalMinutes: combineLicenseInterval(
                                    Number(e.target.value) || 1,
                                    split.unit === "infinity" ? "day" : split.unit,
                                  ),
                                })
                              }
                            />
                            <select
                              className="h-10 rounded-xl border px-3"
                              value={split.unit}
                              onChange={(e) => {
                                const unit = e.target.value as LicenseIntervalUnit;
                                setAppForm({
                                  ...appForm,
                                  licenseCheckIntervalMinutes: combineLicenseInterval(
                                    split.amount || 1,
                                    unit,
                                  ),
                                });
                              }}
                            >
                              <option value="minute">Minutes</option>
                              <option value="hour">Hours</option>
                              <option value="day">Days</option>
                              <option value="infinity">Never (infinity)</option>
                            </select>
                            <span className="text-xs opacity-70">
                              {formatLicenseInterval(
                                appForm.licenseCheckIntervalMinutes ?? 14 * 24 * 60,
                              )}
                            </span>
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  <textarea
                    className="min-h-24 rounded-xl border px-3 py-2 text-sm"
                    value={(appForm.features || []).join("\n")}
                    onChange={(e) =>
                      setAppForm({
                        ...appForm,
                        features: e.target.value
                          .split("\n")
                          .map((line) => line.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Features — one per line"
                  />
                  <textarea
                    className="min-h-24 rounded-xl border px-3 py-2 text-sm"
                    value={(appForm.notes || []).join("\n\n")}
                    onChange={(e) =>
                      setAppForm({
                        ...appForm,
                        notes: e.target.value
                          .split(/\n\s*\n/)
                          .map((p) => p.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Detail-page notes — separate paragraphs with a blank line"
                  />

                  <div className="rounded-xl border p-3 grid gap-2">
                    <p className="text-sm font-medium">Extra links</p>
                    {(appForm.extraLinks || []).map((link, index) => (
                      <div key={`link-${index}`} className="grid sm:grid-cols-[1fr_1.4fr_auto] gap-2">
                        <input
                          className="h-9 rounded-lg border px-2 text-sm"
                          value={link.label}
                          placeholder="Label"
                          onChange={(e) => {
                            const extraLinks = [...(appForm.extraLinks || [])];
                            extraLinks[index] = { ...link, label: e.target.value };
                            setAppForm({ ...appForm, extraLinks });
                          }}
                        />
                        <input
                          className="h-9 rounded-lg border px-2 text-sm"
                          value={link.url}
                          placeholder="https://"
                          onChange={(e) => {
                            const extraLinks = [...(appForm.extraLinks || [])];
                            extraLinks[index] = { ...link, url: e.target.value };
                            setAppForm({ ...appForm, extraLinks });
                          }}
                        />
                        <button
                          type="button"
                          className="text-sm text-red-700 underline"
                          onClick={() =>
                            setAppForm({
                              ...appForm,
                              extraLinks: (appForm.extraLinks || []).filter((_, i) => i !== index),
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="text-sm underline justify-self-start"
                      onClick={() =>
                        setAppForm({
                          ...appForm,
                          extraLinks: [...(appForm.extraLinks || []), { label: "Resource", url: "" }],
                        })
                      }
                    >
                      Add link
                    </button>
                  </div>

                  <AppPageEditor
                    app={appForm}
                    onChange={(page) => setAppForm({ ...appForm, page })}
                  />

                  <div id="app-media-section" className="rounded-xl border border-[#152238]/15 bg-[#f7fafc] p-4 grid gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-medium">Media</p>
                        <p className="text-xs opacity-60">
                          Videos and pictures for this app. Upload, then click Save app.
                        </p>
                      </div>
                      <a href="#app-save-actions" className="text-xs underline opacity-70">
                        Jump to Save
                      </a>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border bg-white p-3">
                        <p className="text-xs font-medium mb-2">Icon</p>
                        {appForm.icon ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={appForm.icon} alt="" className="w-16 h-16 object-cover rounded-lg mb-2" />
                        ) : (
                          <p className="text-xs opacity-50 mb-2">No icon yet</p>
                        )}
                        <label className="text-sm underline cursor-pointer">
                          Upload icon
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void uploadAppFile(file, "icon");
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {renderSlotStatus("app-icon")}
                      </div>
                      <div className="rounded-xl border bg-white p-3">
                        <p className="text-xs font-medium mb-2">Cover</p>
                        {appForm.cover ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={appForm.cover} alt="" className="w-full h-24 object-cover rounded-lg mb-2" />
                        ) : (
                          <p className="text-xs opacity-50 mb-2">No cover yet</p>
                        )}
                        <label className="text-sm underline cursor-pointer">
                          Upload cover
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void uploadAppFile(file, "cover");
                              e.target.value = "";
                            }}
                          />
                        </label>
                        {renderSlotStatus("app-cover")}
                      </div>
                    </div>

                    <div className="rounded-xl border bg-white p-3 grid gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">
                          Videos ({(appForm.promoVideos || []).length})
                        </p>
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            className="text-sm underline"
                            onClick={() =>
                              setAppForm({
                                ...appForm,
                                promoVideos: [
                                  ...(appForm.promoVideos || []),
                                  { title: "Promo video", url: "" },
                                ],
                              })
                            }
                          >
                            Add video URL
                          </button>
                          <label className="text-sm underline cursor-pointer">
                            Upload video / GIF
                            <input
                              type="file"
                              accept="video/*,image/gif,.gif"
                              className="hidden"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) void uploadAppFile(file, "video");
                                e.target.value = "";
                              }}
                            />
                          </label>
                        </div>
                      </div>
                      {renderSlotStatus("app-video")}
                      {(appForm.promoVideos || []).length === 0 && (
                        <p className="text-xs opacity-50">No videos yet. Upload a file or paste a YouTube / MP4 URL.</p>
                      )}
                      {(appForm.promoVideos || []).map((video, index) => {
                        const isGif = /\.gif(\?|$)/i.test(video.url);
                        const isFile =
                          !isGif &&
                          (/\.(mp4|webm|mov|m4v)(\?|$)/i.test(video.url) ||
                            video.url.includes("firebasestorage"));
                        return (
                          <div key={`video-${index}`} className="rounded-lg border p-3 grid gap-2">
                            <div className="grid sm:grid-cols-[1fr_1.4fr_auto] gap-2">
                              <input
                                className="h-9 rounded-lg border px-2 text-sm"
                                value={video.title}
                                placeholder="Title"
                                onChange={(e) => {
                                  const promoVideos = [...(appForm.promoVideos || [])];
                                  promoVideos[index] = { ...video, title: e.target.value };
                                  setAppForm({ ...appForm, promoVideos });
                                }}
                              />
                              <input
                                className="h-9 rounded-lg border px-2 text-sm"
                                value={video.url}
                                placeholder="https://youtube.com/... or uploaded file URL"
                                onChange={(e) => {
                                  const promoVideos = [...(appForm.promoVideos || [])];
                                  promoVideos[index] = { ...video, url: e.target.value };
                                  setAppForm({ ...appForm, promoVideos });
                                }}
                              />
                              <button
                                type="button"
                                className="text-sm text-red-700 underline"
                                onClick={() =>
                                  setAppForm({
                                    ...appForm,
                                    promoVideos: (appForm.promoVideos || []).filter(
                                      (_, i) => i !== index,
                                    ),
                                  })
                                }
                              >
                                Remove
                              </button>
                            </div>
                            {video.url ? (
                              isGif ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={video.url}
                                  alt={video.title}
                                  className="w-full max-h-48 object-contain rounded-lg bg-black"
                                />
                              ) : isFile ? (
                                <video
                                  src={video.url}
                                  controls
                                  preload="metadata"
                                  className="w-full max-h-48 rounded-lg bg-black"
                                />
                              ) : (
                                <a
                                  href={video.url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-xs underline break-all opacity-80"
                                >
                                  Open video link
                                </a>
                              )
                            ) : null}
                          </div>
                        );
                      })}
                    </div>

                    <div className="rounded-xl border bg-white p-3 grid gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">
                          Screenshots ({(appForm.screenshots || []).length})
                        </p>
                        <label className="text-sm underline cursor-pointer">
                          Upload screenshot
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void uploadAppFile(file, "screenshot");
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      {renderSlotStatus("app-screenshot")}
                      {(appForm.screenshots || []).length === 0 ? (
                        <p className="text-xs opacity-50">No screenshots yet.</p>
                      ) : (
                        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {(appForm.screenshots || []).map((src) => (
                            <li key={src} className="relative group">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt="" className="w-full h-28 object-cover rounded-lg" />
                              <button
                                type="button"
                                className="absolute top-1 right-1 rounded bg-white/90 px-2 py-0.5 text-[11px] text-red-700"
                                onClick={() =>
                                  setAppForm({
                                    ...appForm,
                                    screenshots: (appForm.screenshots || []).filter((s) => s !== src),
                                  })
                                }
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="rounded-xl border bg-white p-3 grid gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-medium">
                          Gallery ({(appForm.gallery || []).length})
                        </p>
                        <label className="text-sm underline cursor-pointer">
                          Upload gallery photo
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) void uploadAppFile(file, "gallery");
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      {renderSlotStatus("app-gallery")}
                      {(appForm.gallery || []).length === 0 ? (
                        <p className="text-xs opacity-50">No gallery photos yet.</p>
                      ) : (
                        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {(appForm.gallery || []).map((src) => (
                            <li key={src} className="relative">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt="" className="w-full h-28 object-cover rounded-lg" />
                              <button
                                type="button"
                                className="absolute top-1 right-1 rounded bg-white/90 px-2 py-0.5 text-[11px] text-red-700"
                                onClick={() =>
                                  setAppForm({
                                    ...appForm,
                                    gallery: (appForm.gallery || []).filter((s) => s !== src),
                                  })
                                }
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div>
                      <label className="text-sm flex flex-wrap items-center gap-2">
                        Upload Windows installer (.exe / .zip)
                        <input
                          type="file"
                          accept=".exe,.zip"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (file) void uploadAppFile(file, "exe");
                            e.target.value = "";
                          }}
                        />
                      </label>
                      {renderSlotStatus("app-exe")}
                    </div>
                  </div>

                  <div id="app-save-actions" className="flex flex-wrap gap-2 rounded-2xl bg-[#f7fafc] border p-3">
                    <button
                      type="button"
                      className="h-11 px-5 rounded-[60px] bg-[#152238] text-white text-[12px] tracking-[0.15em] uppercase"
                      onClick={() => void runSaveApp()}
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
                        void withBusy("Removing app…", async () => {
                          await deleteSiteApp(appForm.id);
                          setAppForm(null);
                          await refresh({ quiet: true });
                          return true;
                        }).then((ok) => {
                          if (ok) flashNotice("App removed.");
                        })
                      }
                    >
                      <Icon icon="mdi:delete-outline" className="inline w-4 h-4 mr-1" />
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl p-5 shadow-sm grid gap-4 content-start">
              <div>
                <h2 className="text-lg font-medium">Home page apps & hero</h2>
                <p className="mt-1 text-sm opacity-70">
                  “Apps shown on home” controls the featured list. The top hero uses that same set —
                  if fewer than 5 apps, they rotate to fill 5 slides; if 5 or more, each featured app
                  gets a slide.
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3 content-start">
                <label className="grid gap-1 text-sm content-start">
                  <span className="opacity-70">Apps shown on home</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    className="h-10 rounded-xl border px-3"
                    value={homeForm.homeAppsLimit}
                    onChange={(e) =>
                      setHomeForm({
                        ...homeForm,
                        homeAppsLimit: Number(e.target.value),
                      })
                    }
                  />
                  <span className="text-xs opacity-60">0 = show all visible apps</span>
                </label>
                <label className="grid gap-1 text-sm content-start">
                  <span className="opacity-70">Hero seconds per slide</span>
                  <input
                    type="number"
                    min={2}
                    max={30}
                    className="h-10 rounded-xl border px-3"
                    value={homeForm.heroSecondsPerSlide}
                    onChange={(e) =>
                      setHomeForm({
                        ...homeForm,
                        heroSecondsPerSlide: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm content-start">
                  <span className="opacity-70">Max hero slides</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    className="h-10 rounded-xl border px-3"
                    value={homeForm.heroMaxSlides}
                    onChange={(e) =>
                      setHomeForm({
                        ...homeForm,
                        heroMaxSlides: Number(e.target.value),
                      })
                    }
                  />
                  <span className="text-xs opacity-60">0 = no cap</span>
                </label>
                <label className="grid gap-1 text-sm content-start">
                  <span className="opacity-70">Extra screenshots per app</span>
                  <input
                    type="number"
                    min={0}
                    max={6}
                    className="h-10 rounded-xl border px-3"
                    value={homeForm.heroExtraScreenshotsPerApp}
                    onChange={(e) =>
                      setHomeForm({
                        ...homeForm,
                        heroExtraScreenshotsPerApp: Number(e.target.value),
                      })
                    }
                  />
                  <span className="text-xs opacity-60">
                    0 = one slide per app (cover/icon). Higher adds more screenshot slides.
                  </span>
                </label>
              </div>

              <button
                type="button"
                className="h-10 w-fit px-4 rounded-[60px] bg-[#152238] text-white text-[11px] tracking-[0.12em] uppercase"
                onClick={() => void runSaveHomeSettings()}
              >
                Save home settings
              </button>

              <div className="border-t pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Catalog order</h3>
                    <p className="mt-1 text-sm opacity-70">
                      Up/Down sets sort order for home, Apps page, and hero slides.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="h-10 px-4 rounded-[60px] bg-[#152238] text-white text-[11px] tracking-[0.12em] uppercase"
                    onClick={() => void runSaveAppsOrder()}
                  >
                    Save order
                  </button>
                </div>
              </div>
              <ul className="space-y-3">
                {apps.map((app, index) => (
                  <li key={app.id} className="rounded-xl border p-3 text-sm">
                    <div className="flex items-start gap-3">
                      <div className="flex flex-col gap-1 shrink-0">
                        <button
                          type="button"
                          className="h-8 w-8 rounded-lg border disabled:opacity-30"
                          disabled={index === 0}
                          aria-label={`Move ${app.name} up`}
                          onClick={() => {
                            if (index === 0) return;
                            setApps((prev) => {
                              const next = [...prev];
                              const tmp = next[index - 1];
                              next[index - 1] = next[index];
                              next[index] = tmp;
                              return next.map((item, i) => ({ ...item, sortOrder: i }));
                            });
                          }}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="h-8 w-8 rounded-lg border disabled:opacity-30"
                          disabled={index === apps.length - 1}
                          aria-label={`Move ${app.name} down`}
                          onClick={() => {
                            if (index >= apps.length - 1) return;
                            setApps((prev) => {
                              const next = [...prev];
                              const tmp = next[index + 1];
                              next[index + 1] = next[index];
                              next[index] = tmp;
                              return next.map((item, i) => ({ ...item, sortOrder: i }));
                            });
                          }}
                        >
                          ↓
                        </button>
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-medium">
                            <span className="opacity-50 mr-2">{index + 1}.</span>
                            {app.name}
                          </div>
                          {(homeForm.homeAppsLimit <= 0 ||
                            index < homeForm.homeAppsLimit) &&
                            app.visible !== false && (
                              <span className="text-[10px] tracking-[0.12em] uppercase opacity-60">
                                Home
                              </span>
                            )}
                        </div>
                        <div className="opacity-70 mt-1">
                          {app.category || "Apps"} · {app.version || "—"}
                        </div>
                        <div className="opacity-70 mt-1">
                          {app.visible ? "Listed" : "Hidden"} ·{" "}
                          {app.inProgress ? "In progress" : "Ready"} ·{" "}
                          {[
                            app.platforms.includes("windows") ? "Windows" : "",
                            app.platforms.includes("android") ? "Android" : "",
                            app.platforms.includes("web") ? "Web" : "",
                          ]
                            .filter(Boolean)
                            .join(" + ") || "No platform"}{" "}
                          ·{" "}
                          {app.downloadsPaused ? "Downloads paused" : "Downloads open"} ·{" "}
                          {app.requiresPhrase ? "Phrase required" : "Open download"}
                        </div>
                        <div className="opacity-60 mt-1 break-all">
                          {app.windowsDownloadUrl || "No Windows URL"}
                        </div>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {tab === "about" && (
          <section className="bg-white rounded-2xl p-5 shadow-sm max-w-3xl">
            <h2 className="text-lg font-medium">Edit About page</h2>
            <p className="mt-2 text-sm opacity-70">
              Changes show on the public About page after you save. Email, phone, and Telegram also
              drive the site footer and Contact page. Use a fixed profile picture plus multiple
              slideshow photos (same slide style as the home page).
            </p>
            <div className="mt-4 grid gap-3">
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.eyebrow}
                onChange={(e) => setAboutForm({ ...aboutForm, eyebrow: e.target.value })}
                placeholder="Eyebrow"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.title}
                onChange={(e) => setAboutForm({ ...aboutForm, title: e.target.value })}
                placeholder="Hero title"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.subtitle}
                onChange={(e) => setAboutForm({ ...aboutForm, subtitle: e.target.value })}
                placeholder="Hero subtitle"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.nameLabel}
                onChange={(e) => setAboutForm({ ...aboutForm, nameLabel: e.target.value })}
                placeholder="Name label"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.headline}
                onChange={(e) => setAboutForm({ ...aboutForm, headline: e.target.value })}
                placeholder="Headline"
              />
              <textarea
                className="min-h-36 rounded-xl border px-3 py-2"
                value={aboutForm.paragraphs.join("\n\n")}
                onChange={(e) =>
                  setAboutForm({
                    ...aboutForm,
                    paragraphs: e.target.value
                      .split(/\n\s*\n/)
                      .map((p) => p.trim())
                      .filter(Boolean),
                  })
                }
                placeholder="Paragraphs — separate with a blank line"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.email}
                onChange={(e) => setAboutForm({ ...aboutForm, email: e.target.value })}
                placeholder="Email"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.phone}
                onChange={(e) => setAboutForm({ ...aboutForm, phone: e.target.value })}
                placeholder="Phone"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.telegram}
                onChange={(e) => setAboutForm({ ...aboutForm, telegram: e.target.value })}
                placeholder="Telegram (@dremu)"
              />
              <input
                className="h-10 rounded-xl border px-3"
                value={aboutForm.location}
                onChange={(e) => setAboutForm({ ...aboutForm, location: e.target.value })}
                placeholder="Location"
              />

              <div className="rounded-xl border p-4 grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Profile picture</h3>
                    <p className="text-xs opacity-60">
                      Optional. Large fixed portrait on About (same size as the photo
                      frame). You can leave this empty, replace, or remove anytime.
                    </p>
                  </div>
                  <label className="text-sm underline cursor-pointer">
                    {aboutForm.profilePhoto?.url
                      ? "Replace profile picture"
                      : "Upload profile picture"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        const safeName = file.name.replace(/[^\w.\-]+/g, "_");
                        setError("");
                        void uploadToStorage(
                          `site_about/profile-${Date.now()}-${safeName}`,
                          file,
                          `profile: ${file.name}`,
                          "about-profile",
                        )
                          .then((url) => {
                            setAboutForm((prev) => ({
                              ...prev,
                              profilePhoto: { url, alt: prev.nameLabel || file.name },
                            }));
                            flashNotice("Profile picture uploaded. Click Save About.");
                          })
                          .catch((err) => {
                            const cancelled =
                              err && typeof err === "object" && "code" in err
                                ? String((err as { code?: string }).code || "").includes("canceled")
                                : false;
                            if (!cancelled) {
                              setError(err instanceof Error ? err.message : String(err));
                            }
                          });
                      }}
                    />
                  </label>
                </div>
                {aboutForm.profilePhoto?.url ? (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={aboutForm.profilePhoto.url}
                      alt={aboutForm.profilePhoto.alt}
                      className="w-20 h-20 rounded-full object-cover"
                    />
                    <button
                      type="button"
                      className="text-sm text-red-700 underline cursor-pointer"
                      onClick={() =>
                        setAboutForm({ ...aboutForm, profilePhoto: null })
                      }
                    >
                      Remove profile picture
                    </button>
                  </div>
                ) : (
                  <p className="text-sm opacity-60">
                    No profile picture — About still works without one.
                  </p>
                )}
                {renderSlotStatus("about-profile")}
              </div>

              <div className="rounded-xl border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Slideshow photos</h3>
                    <p className="text-xs opacity-60">
                      Slow background slideshow behind the About page.
                    </p>
                  </div>
                  <label className="text-sm underline cursor-pointer">
                    Upload photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        const files = Array.from(e.target.files || []);
                        e.target.value = "";
                        if (!files.length) return;
                        setError("");
                        void Promise.all(
                          files.map(async (file, index) => {
                            const safeName = file.name.replace(/[^\w.\-]+/g, "_");
                            const url = await uploadToStorage(
                              `site_about/slide-${Date.now()}-${index}-${safeName}`,
                              file,
                              `slide: ${file.name}`,
                              "about-slides",
                            );
                            return { url, alt: file.name };
                          }),
                        )
                          .then((uploaded) => {
                            setAboutForm((prev) => ({
                              ...prev,
                              photos: [...prev.photos, ...uploaded],
                            }));
                            flashNotice(
                              `${uploaded.length} photo${uploaded.length === 1 ? "" : "s"} uploaded. Click Save About.`,
                            );
                          })
                          .catch((err) => {
                            const cancelled =
                              err && typeof err === "object" && "code" in err
                                ? String((err as { code?: string }).code || "").includes("canceled")
                                : false;
                            if (!cancelled) {
                              setError(err instanceof Error ? err.message : String(err));
                            }
                          });
                      }}
                    />
                  </label>
                </div>
                <div className="mt-4 rounded-lg border border-[#d7e0ea] bg-[#f6f9fc] p-3">
                  <div className="flex items-center justify-between gap-3">
                    <label htmlFor="about-slide-overlay" className="text-sm font-medium">
                      Background cover
                    </label>
                    <span className="text-sm tabular-nums opacity-70">
                      {aboutForm.slideOverlay}%
                    </span>
                  </div>
                  <input
                    id="about-slide-overlay"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    className="mt-2 w-full accent-[#152238]"
                    value={aboutForm.slideOverlay}
                    onChange={(e) =>
                      setAboutForm({
                        ...aboutForm,
                        slideOverlay: Number(e.target.value),
                      })
                    }
                  />
                  <p className="mt-1 text-xs opacity-60">
                    Lower = clearer sliding photos. Higher = stronger wash so text stays easy to
                    read. Default is 40.
                  </p>
                </div>
                {renderSlotStatus("about-slides")}
                <ul className="mt-3 space-y-3">
                  {aboutForm.photos.length === 0 && (
                    <li className="text-sm opacity-60">No slideshow photos yet.</li>
                  )}
                  {aboutForm.photos.map((photo, index) => (
                    <li key={`${photo.url}-${index}`} className="flex gap-3 items-start">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.url} alt={photo.alt} className="w-16 h-20 object-cover rounded" />
                      <div className="flex-1 grid gap-2">
                        <input
                          className="h-9 rounded-lg border px-2 text-sm"
                          value={photo.alt}
                          onChange={(e) => {
                            const photos = [...aboutForm.photos];
                            photos[index] = { ...photo, alt: e.target.value };
                            setAboutForm({ ...aboutForm, photos });
                          }}
                          placeholder="Alt text"
                        />
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            className="text-sm underline disabled:opacity-30"
                            disabled={index === 0}
                            onClick={() => {
                              if (index === 0) return;
                              const photos = [...aboutForm.photos];
                              const tmp = photos[index - 1];
                              photos[index - 1] = photos[index];
                              photos[index] = tmp;
                              setAboutForm({ ...aboutForm, photos });
                            }}
                          >
                            Up
                          </button>
                          <button
                            type="button"
                            className="text-sm underline disabled:opacity-30"
                            disabled={index === aboutForm.photos.length - 1}
                            onClick={() => {
                              if (index >= aboutForm.photos.length - 1) return;
                              const photos = [...aboutForm.photos];
                              const tmp = photos[index + 1];
                              photos[index + 1] = photos[index];
                              photos[index] = tmp;
                              setAboutForm({ ...aboutForm, photos });
                            }}
                          >
                            Down
                          </button>
                          <button
                            type="button"
                            className="text-sm text-red-700 underline"
                            onClick={() =>
                              setAboutForm({
                                ...aboutForm,
                                photos: aboutForm.photos.filter((_, i) => i !== index),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border p-4 grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Our team</h3>
                    <p className="text-xs opacity-60">
                      Horizontal cards on the About page. Photos are optional — you can
                      create a profile with only name/title/description, then add, replace,
                      or remove a picture later.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-sm underline cursor-pointer"
                    onClick={() =>
                      setAboutForm({
                        ...aboutForm,
                        team: [
                          ...aboutForm.team,
                          {
                            id: `member-${Date.now()}`,
                            name: "",
                            title: "",
                            description: "",
                            photoUrl: "",
                          },
                        ],
                      })
                    }
                  >
                    Add team member
                  </button>
                </div>
                {aboutForm.team.length === 0 && (
                  <p className="text-sm opacity-60">No team members yet.</p>
                )}
                <ul className="space-y-4">
                  {aboutForm.team.map((member, index) => (
                    <li key={member.id} className="rounded-lg border p-3 grid gap-3">
                      <div className="flex gap-3 items-start">
                        {member.photoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={member.photoUrl}
                            alt={member.name || "Team member"}
                            className="w-16 h-16 object-cover rounded"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded bg-[#e8eef5] text-[10px] flex items-center justify-center opacity-60 text-center px-1">
                            No photo
                          </div>
                        )}
                        <div className="flex-1 grid gap-2">
                          <div className="flex flex-wrap gap-3 items-center">
                            <label className="text-sm underline cursor-pointer w-fit">
                              {member.photoUrl ? "Replace photo" : "Upload photo"}
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  e.target.value = "";
                                  if (!file) return;
                                  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
                                  setError("");
                                  void uploadToStorage(
                                    `site_about/team-${Date.now()}-${safeName}`,
                                    file,
                                    `team: ${file.name}`,
                                    `about-team-${member.id}`,
                                  )
                                    .then((url) => {
                                      setAboutForm((prev) => {
                                        const team = [...prev.team];
                                        team[index] = { ...team[index], photoUrl: url };
                                        return { ...prev, team };
                                      });
                                      flashNotice("Team photo uploaded. Click Save About.");
                                    })
                                    .catch((err) => {
                                      const cancelled =
                                        err && typeof err === "object" && "code" in err
                                          ? String((err as { code?: string }).code || "").includes(
                                              "canceled",
                                            )
                                          : false;
                                      if (!cancelled) {
                                        setError(err instanceof Error ? err.message : String(err));
                                      }
                                    });
                                }}
                              />
                            </label>
                            {member.photoUrl ? (
                              <button
                                type="button"
                                className="text-sm text-red-700 underline cursor-pointer"
                                onClick={() => {
                                  setAboutForm((prev) => {
                                    const team = [...prev.team];
                                    team[index] = { ...team[index], photoUrl: "" };
                                    return { ...prev, team };
                                  });
                                  flashNotice("Team photo removed. Click Save About.");
                                }}
                              >
                                Remove photo
                              </button>
                            ) : null}
                          </div>
                          {renderSlotStatus(`about-team-${member.id}`)}
                        </div>
                      </div>
                      <input
                        className="h-10 rounded-lg border px-3 text-sm"
                        placeholder="Name"
                        value={member.name}
                        onChange={(e) => {
                          const team = [...aboutForm.team];
                          team[index] = { ...member, name: e.target.value };
                          setAboutForm({ ...aboutForm, team });
                        }}
                      />
                      <input
                        className="h-10 rounded-lg border px-3 text-sm"
                        placeholder="Title"
                        value={member.title}
                        onChange={(e) => {
                          const team = [...aboutForm.team];
                          team[index] = { ...member, title: e.target.value };
                          setAboutForm({ ...aboutForm, team });
                        }}
                      />
                      <textarea
                        className="rounded-lg border px-3 py-2 text-sm min-h-[72px]"
                        placeholder="Description"
                        value={member.description}
                        onChange={(e) => {
                          const team = [...aboutForm.team];
                          team[index] = { ...member, description: e.target.value };
                          setAboutForm({ ...aboutForm, team });
                        }}
                      />
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          className="text-sm underline disabled:opacity-30"
                          disabled={index === 0}
                          onClick={() => {
                            if (index === 0) return;
                            const team = [...aboutForm.team];
                            const tmp = team[index - 1];
                            team[index - 1] = team[index];
                            team[index] = tmp;
                            setAboutForm({ ...aboutForm, team });
                          }}
                        >
                          Left
                        </button>
                        <button
                          type="button"
                          className="text-sm underline disabled:opacity-30"
                          disabled={index === aboutForm.team.length - 1}
                          onClick={() => {
                            if (index >= aboutForm.team.length - 1) return;
                            const team = [...aboutForm.team];
                            const tmp = team[index + 1];
                            team[index + 1] = team[index];
                            team[index] = tmp;
                            setAboutForm({ ...aboutForm, team });
                          }}
                        >
                          Right
                        </button>
                        <button
                          type="button"
                          className="text-sm text-red-700 underline"
                          onClick={() =>
                            setAboutForm({
                              ...aboutForm,
                              team: aboutForm.team.filter((_, i) => i !== index),
                            })
                          }
                        >
                          Remove
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                className="h-11 rounded-[60px] bg-[#152238] text-white text-[12px] tracking-[0.15em] uppercase"
                onClick={() => void runSaveAbout()}
              >
                Save About
              </button>
              <Link href="/about/" className="text-sm underline opacity-80">
                Open public About page
              </Link>
            </div>
          </section>
        )}

        {tab === "partners" && (
          <section className="admin-partners max-w-4xl w-full min-w-0">
            <div className="bg-white rounded-2xl p-5 shadow-sm grid gap-4 content-start overflow-hidden">
              <h2 className="text-lg font-medium">Home partners strip</h2>
              <p className="text-sm opacity-70">
                Controls the sliding company logos under Platforms on the home page. Save to update
                the live site.
              </p>

              <input
                className="h-11 rounded-xl border px-3"
                value={partnersForm.eyebrow}
                onChange={(e) => setPartnersForm({ ...partnersForm, eyebrow: e.target.value })}
                placeholder="Eyebrow (e.g. Partners)"
              />
              <input
                className="h-11 rounded-xl border px-3"
                value={partnersForm.title}
                onChange={(e) => setPartnersForm({ ...partnersForm, title: e.target.value })}
                placeholder="Title (e.g. Companies we work alongside)"
              />

              <div className="grid sm:grid-cols-3 gap-3">
                <label className="grid gap-1 text-sm">
                  <span className="opacity-70">Tile width (px)</span>
                  <input
                    type="number"
                    min={64}
                    max={420}
                    className="h-11 rounded-xl border px-3"
                    value={partnersForm.tileWidth}
                    onChange={(e) =>
                      setPartnersForm({
                        ...partnersForm,
                        tileWidth: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="opacity-70">Tile height (px)</span>
                  <input
                    type="number"
                    min={64}
                    max={420}
                    className="h-11 rounded-xl border px-3"
                    value={partnersForm.tileHeight}
                    onChange={(e) =>
                      setPartnersForm({
                        ...partnersForm,
                        tileHeight: Number(e.target.value),
                      })
                    }
                  />
                </label>
                <label className="grid gap-1 text-sm">
                  <span className="opacity-70">Loop speed (seconds)</span>
                  <input
                    type="number"
                    min={8}
                    max={120}
                    className="h-11 rounded-xl border px-3"
                    value={partnersForm.speedSeconds}
                    onChange={(e) =>
                      setPartnersForm({
                        ...partnersForm,
                        speedSeconds: Number(e.target.value),
                      })
                    }
                  />
                  <span className="text-xs opacity-60">Lower = faster slide</span>
                </label>
              </div>

              <div className="rounded-xl border p-4 grid gap-3 w-full max-w-full min-w-0 overflow-hidden box-border">
                <div>
                  <h3 className="font-medium">Default partner name style</h3>
                  <p className="text-xs opacity-60">
                    Applies under every logo unless that partner has its own overrides.
                  </p>
                </div>
                {(() => {
                  const style =
                    partnersForm.nameStyleDefaults || defaultPartnerNameStyle;
                  const setDefaults = (patch: Partial<PartnerNameStyle>) =>
                    setPartnersForm({
                      ...partnersForm,
                      nameStyleDefaults: { ...style, ...patch },
                    });
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                      <label className="grid gap-1 text-sm min-w-0">
                        <span className="opacity-70">Size (px)</span>
                        <input
                          type="number"
                          min={10}
                          max={28}
                          className="h-10 w-full min-w-0 rounded-xl border px-3"
                          value={style.fontSize}
                          onChange={(e) =>
                            setDefaults({ fontSize: Number(e.target.value) })
                          }
                        />
                      </label>
                      <label className="grid gap-1 text-sm min-w-0">
                        <span className="opacity-70">Boldness</span>
                        <select
                          className="h-10 w-full min-w-0 rounded-xl border px-3"
                          value={style.fontWeight}
                          onChange={(e) =>
                            setDefaults({
                              fontWeight: e.target
                                .value as PartnerNameStyle["fontWeight"],
                            })
                          }
                        >
                          <option value="400">Regular</option>
                          <option value="500">Medium</option>
                          <option value="600">Semibold</option>
                          <option value="700">Bold</option>
                          <option value="800">Extra bold</option>
                        </select>
                      </label>
                      <label className="grid gap-1 text-sm min-w-0">
                        <span className="opacity-70">Style</span>
                        <select
                          className="h-10 w-full min-w-0 rounded-xl border px-3"
                          value={style.fontStyle}
                          onChange={(e) =>
                            setDefaults({
                              fontStyle: e.target
                                .value as PartnerNameStyle["fontStyle"],
                            })
                          }
                        >
                          <option value="normal">Normal</option>
                          <option value="italic">Italic</option>
                        </select>
                      </label>
                      <label className="grid gap-1 text-sm min-w-0">
                        <span className="opacity-70">Transform</span>
                        <select
                          className="h-10 w-full min-w-0 rounded-xl border px-3"
                          value={style.textTransform}
                          onChange={(e) =>
                            setDefaults({
                              textTransform: e.target
                                .value as PartnerNameStyle["textTransform"],
                            })
                          }
                        >
                          <option value="none">As typed</option>
                          <option value="uppercase">UPPERCASE</option>
                          <option value="capitalize">Capitalize</option>
                        </select>
                      </label>
                      <label className="grid gap-1 text-sm w-full max-w-full min-w-0 sm:col-span-2">
                        <span className="opacity-70">Text color</span>
                        <div className="grid w-full max-w-full grid-cols-[2.75rem_minmax(0,1fr)] gap-2 items-center overflow-hidden">
                          <input
                            type="color"
                            className="h-10 w-11 rounded border bg-white p-1"
                            value={
                              /^#([0-9a-fA-F]{6})$/.test(style.color)
                                ? style.color
                                : "#d7e0ea"
                            }
                            onChange={(e) => setDefaults({ color: e.target.value })}
                          />
                          <input
                            className="h-10 w-full max-w-full rounded-xl border px-3 font-mono text-xs box-border"
                            style={{ minWidth: 0, width: "100%", maxWidth: "100%" }}
                            value={style.color}
                            onChange={(e) => setDefaults({ color: e.target.value })}
                            placeholder="#d7e0ea"
                          />
                        </div>
                      </label>
                    </div>
                  );
                })()}
                <p
                  className="text-sm break-words"
                  style={{
                    fontSize: `${(partnersForm.nameStyleDefaults || defaultPartnerNameStyle).fontSize}px`,
                    fontWeight: (partnersForm.nameStyleDefaults || defaultPartnerNameStyle)
                      .fontWeight,
                    fontStyle: (partnersForm.nameStyleDefaults || defaultPartnerNameStyle)
                      .fontStyle,
                    color: (partnersForm.nameStyleDefaults || defaultPartnerNameStyle).color,
                    textTransform: (partnersForm.nameStyleDefaults || defaultPartnerNameStyle)
                      .textTransform,
                  }}
                >
                  Preview: Sample Partner Name
                </p>
              </div>

              <div className="rounded-xl border p-4 grid gap-3 w-full max-w-full min-w-0 overflow-hidden box-border">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-medium">Company logos</h3>
                    <p className="text-xs opacity-60">
                      Upload icons, set names, and use Visible to show or hide each
                      partner on the home strip.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3 items-center">
                    <label className="text-sm underline cursor-pointer">
                      Upload logos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => {
                          const files = Array.from(e.target.files || []);
                          e.target.value = "";
                          if (!files.length) return;
                          setError("");
                          void Promise.all(
                            files.map(async (file, index) => {
                              const safeName = file.name.replace(/[^\w.\-]+/g, "_");
                              const url = await uploadToStorage(
                                `site_partners/logo-${Date.now()}-${index}-${safeName}`,
                                file,
                                `partner: ${file.name}`,
                                "partners-logos",
                              );
                              const base = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
                              return {
                                id: `partner-${Date.now()}-${index}`,
                                name: base || `Partner ${index + 1}`,
                                logo: url,
                                visible: true,
                              };
                            }),
                          )
                            .then((uploaded) => {
                              setPartnersForm((prev) => ({
                                ...prev,
                                logos: [...prev.logos, ...uploaded],
                              }));
                              flashNotice(
                                `${uploaded.length} logo${uploaded.length === 1 ? "" : "s"} uploaded. Click Save Partners.`,
                              );
                            })
                            .catch((err) => {
                              const cancelled =
                                err && typeof err === "object" && "code" in err
                                  ? String((err as { code?: string }).code || "").includes(
                                      "canceled",
                                    )
                                  : false;
                              if (!cancelled) {
                                setError(err instanceof Error ? err.message : String(err));
                              }
                            });
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      className="text-sm underline"
                      onClick={() =>
                        setPartnersForm({
                          ...partnersForm,
                          logos: [
                            ...partnersForm.logos,
                            {
                              id: `partner-${Date.now()}`,
                              name: "",
                              logo: "",
                              visible: true,
                            },
                          ],
                        })
                      }
                    >
                      Add empty slot
                    </button>
                  </div>
                </div>
                {renderSlotStatus("partners-logos")}
                {partnersForm.logos.length === 0 && (
                  <p className="text-sm opacity-60">No logos yet.</p>
                )}
                <ul className="space-y-3 min-w-0">
                  {partnersForm.logos.map((logo, index) => (
                    <li
                      key={logo.id}
                      className={`rounded-lg border p-3 flex flex-col sm:flex-row gap-3 items-stretch sm:items-start min-w-0 overflow-hidden ${
                        logo.visible === false ? "opacity-60 border-dashed" : ""
                      }`}
                    >
                      {logo.logo ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={logo.logo}
                          alt={logo.name || "Partner"}
                          className="w-16 h-16 shrink-0 object-contain rounded bg-[#0f1a2a]"
                        />
                      ) : (
                        <div className="w-16 h-16 shrink-0 rounded bg-[#e8eef5] text-[10px] flex items-center justify-center opacity-60">
                          No icon
                        </div>
                      )}
                      <div className="flex-1 min-w-0 grid gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                          <input
                            className="h-9 flex-1 min-w-[10rem] rounded-lg border px-2 text-sm"
                            placeholder="Company name"
                            value={logo.name}
                            onChange={(e) => {
                              const logos = [...partnersForm.logos];
                              logos[index] = { ...logo, name: e.target.value };
                              setPartnersForm({ ...partnersForm, logos });
                            }}
                          />
                          <label className="inline-flex items-center gap-2 text-sm shrink-0 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              className="h-4 w-4 accent-[#3d7ea6]"
                              checked={logo.visible !== false}
                              onChange={(e) => {
                                const logos = [...partnersForm.logos];
                                logos[index] = {
                                  ...logo,
                                  visible: e.target.checked,
                                };
                                setPartnersForm({ ...partnersForm, logos });
                              }}
                            />
                            <span>
                              {logo.visible !== false ? "Visible" : "Hidden"}
                            </span>
                          </label>
                        </div>
                        {(() => {
                          const defaults =
                            partnersForm.nameStyleDefaults || defaultPartnerNameStyle;
                          const resolved = resolvePartnerNameStyle(
                            defaults,
                            logo.nameStyle,
                          );
                          const patchStyle = (patch: Partial<PartnerNameStyle>) => {
                            const logos = [...partnersForm.logos];
                            logos[index] = {
                              ...logo,
                              nameStyle: {
                                ...resolved,
                                ...patch,
                              },
                            };
                            setPartnersForm({ ...partnersForm, logos });
                          };
                          return (
                            <div className="rounded-lg bg-[#f7f9fc] border border-[#e2e8f0] p-3 grid gap-2 min-w-0 overflow-hidden">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs uppercase tracking-[0.12em] opacity-60">
                                  Name style for this partner
                                </p>
                                {logo.nameStyle ? (
                                  <button
                                    type="button"
                                    className="text-xs underline opacity-70"
                                    onClick={() => {
                                      const logos = [...partnersForm.logos];
                                      const next = { ...logo };
                                      delete next.nameStyle;
                                      logos[index] = next;
                                      setPartnersForm({ ...partnersForm, logos });
                                    }}
                                  >
                                    Use defaults
                                  </button>
                                ) : (
                                  <span className="text-xs opacity-50">Using defaults</span>
                                )}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                                <label className="grid gap-1 text-xs min-w-0">
                                  <span className="opacity-70">Size</span>
                                  <input
                                    type="number"
                                    min={10}
                                    max={28}
                                    className="h-9 w-full min-w-0 rounded-lg border px-2"
                                    value={resolved.fontSize}
                                    onChange={(e) =>
                                      patchStyle({ fontSize: Number(e.target.value) })
                                    }
                                  />
                                </label>
                                <label className="grid gap-1 text-xs min-w-0">
                                  <span className="opacity-70">Boldness</span>
                                  <select
                                    className="h-9 w-full min-w-0 rounded-lg border px-2"
                                    value={resolved.fontWeight}
                                    onChange={(e) =>
                                      patchStyle({
                                        fontWeight: e.target
                                          .value as PartnerNameStyle["fontWeight"],
                                      })
                                    }
                                  >
                                    <option value="400">Regular</option>
                                    <option value="500">Medium</option>
                                    <option value="600">Semibold</option>
                                    <option value="700">Bold</option>
                                    <option value="800">Extra bold</option>
                                  </select>
                                </label>
                                <label className="grid gap-1 text-xs min-w-0">
                                  <span className="opacity-70">Style</span>
                                  <select
                                    className="h-9 w-full min-w-0 rounded-lg border px-2"
                                    value={resolved.fontStyle}
                                    onChange={(e) =>
                                      patchStyle({
                                        fontStyle: e.target
                                          .value as PartnerNameStyle["fontStyle"],
                                      })
                                    }
                                  >
                                    <option value="normal">Normal</option>
                                    <option value="italic">Italic</option>
                                  </select>
                                </label>
                                <label className="grid gap-1 text-xs min-w-0">
                                  <span className="opacity-70">Transform</span>
                                  <select
                                    className="h-9 w-full min-w-0 rounded-lg border px-2"
                                    value={resolved.textTransform}
                                    onChange={(e) =>
                                      patchStyle({
                                        textTransform: e.target
                                          .value as PartnerNameStyle["textTransform"],
                                      })
                                    }
                                  >
                                    <option value="none">As typed</option>
                                    <option value="uppercase">UPPERCASE</option>
                                    <option value="capitalize">Capitalize</option>
                                  </select>
                                </label>
                                <label className="grid gap-1 text-xs w-full max-w-full min-w-0 sm:col-span-2">
                                  <span className="opacity-70">Color</span>
                                  <div className="grid w-full max-w-full grid-cols-[2.5rem_minmax(0,1fr)] gap-2 items-center overflow-hidden">
                                    <input
                                      type="color"
                                      className="h-9 w-10 rounded border bg-white p-1"
                                      value={
                                        /^#([0-9a-fA-F]{6})$/.test(resolved.color)
                                          ? resolved.color
                                          : "#d7e0ea"
                                      }
                                      onChange={(e) =>
                                        patchStyle({ color: e.target.value })
                                      }
                                    />
                                    <input
                                      className="h-9 w-full max-w-full rounded-lg border px-2 font-mono text-[11px] box-border"
                                      style={{ minWidth: 0, width: "100%", maxWidth: "100%" }}
                                      value={resolved.color}
                                      onChange={(e) =>
                                        patchStyle({ color: e.target.value })
                                      }
                                    />
                                  </div>
                                </label>
                              </div>
                              <p
                                className="text-sm break-words"
                                style={{
                                  fontSize: `${resolved.fontSize}px`,
                                  fontWeight: resolved.fontWeight,
                                  fontStyle: resolved.fontStyle,
                                  color: resolved.color,
                                  textTransform: resolved.textTransform,
                                }}
                              >
                                {logo.name || "Partner name preview"}
                              </p>
                            </div>
                          );
                        })()}
                        <label className="text-sm underline cursor-pointer w-fit">
                          Replace icon
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              e.target.value = "";
                              if (!file) return;
                              const safeName = file.name.replace(/[^\w.\-]+/g, "_");
                              setError("");
                              void uploadToStorage(
                                `site_partners/logo-${Date.now()}-${safeName}`,
                                file,
                                `partner: ${file.name}`,
                                `partners-logo-${logo.id}`,
                              )
                                .then((url) => {
                                  setPartnersForm((prev) => {
                                    const logos = [...prev.logos];
                                    logos[index] = { ...logos[index], logo: url };
                                    return { ...prev, logos };
                                  });
                                  flashNotice("Logo uploaded. Click Save Partners.");
                                })
                                .catch((err) => {
                                  const cancelled =
                                    err && typeof err === "object" && "code" in err
                                      ? String((err as { code?: string }).code || "").includes(
                                          "canceled",
                                        )
                                      : false;
                                  if (!cancelled) {
                                    setError(err instanceof Error ? err.message : String(err));
                                  }
                                });
                            }}
                          />
                        </label>
                        {renderSlotStatus(`partners-logo-${logo.id}`)}
                        <div className="flex flex-wrap gap-3">
                          <button
                            type="button"
                            className="text-sm underline disabled:opacity-30"
                            disabled={index === 0}
                            onClick={() => {
                              if (index === 0) return;
                              const logos = [...partnersForm.logos];
                              const tmp = logos[index - 1];
                              logos[index - 1] = logos[index];
                              logos[index] = tmp;
                              setPartnersForm({ ...partnersForm, logos });
                            }}
                          >
                            Left
                          </button>
                          <button
                            type="button"
                            className="text-sm underline disabled:opacity-30"
                            disabled={index === partnersForm.logos.length - 1}
                            onClick={() => {
                              if (index >= partnersForm.logos.length - 1) return;
                              const logos = [...partnersForm.logos];
                              const tmp = logos[index + 1];
                              logos[index + 1] = logos[index];
                              logos[index] = tmp;
                              setPartnersForm({ ...partnersForm, logos });
                            }}
                          >
                            Right
                          </button>
                          <button
                            type="button"
                            className="text-sm text-red-700 underline"
                            onClick={() =>
                              setPartnersForm({
                                ...partnersForm,
                                logos: partnersForm.logos.filter((_, i) => i !== index),
                              })
                            }
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                className="h-11 rounded-[60px] bg-[#152238] text-white text-[12px] tracking-[0.15em] uppercase"
                onClick={() => void runSavePartners()}
              >
                Save Partners
              </button>
              <Link href="/" className="text-sm underline opacity-80">
                Open home page
              </Link>
            </div>
          </section>
        )}
      </div>

      {showSaveDock ? (
        <div className="fixed inset-x-0 bottom-0 z-[90] border-t border-[#152238]/15 bg-[#0f1a2a]/95 text-[#f4f7fb] backdrop-blur-md shadow-[0_-8px_30px_rgba(15,26,42,0.18)]">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <p className="text-[11px] tracking-[0.14em] uppercase opacity-70">
              {tab === "apps" && appForm
                ? `Editing · ${appForm.name || appForm.id}`
                : tab === "apps"
                  ? "Apps · home & order"
                  : tab === "about"
                    ? "About page"
                    : "Partners strip"}
              <span className="ml-2 opacity-50 normal-case tracking-normal">
                Ctrl+S to save
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {tab === "apps" && appForm ? (
                <>
                  <button
                    type="button"
                    className="h-10 px-4 rounded-[60px] border border-white/25 text-[11px] tracking-[0.12em] uppercase"
                    onClick={() => setAppForm(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="h-10 px-5 rounded-[60px] bg-white text-[#152238] text-[11px] tracking-[0.12em] uppercase disabled:opacity-50"
                    onClick={() => void runSaveApp()}
                  >
                    Save app
                  </button>
                </>
              ) : null}
              {tab === "apps" && !appForm ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    className="h-10 px-4 rounded-[60px] border border-white/25 text-[11px] tracking-[0.12em] uppercase disabled:opacity-50"
                    onClick={() => void runSaveAppsOrder()}
                  >
                    Save order
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    className="h-10 px-5 rounded-[60px] bg-white text-[#152238] text-[11px] tracking-[0.12em] uppercase disabled:opacity-50"
                    onClick={() => void runSaveHomeSettings()}
                  >
                    Save home settings
                  </button>
                </>
              ) : null}
              {tab === "about" ? (
                <button
                  type="button"
                  disabled={busy}
                  className="h-10 px-5 rounded-[60px] bg-white text-[#152238] text-[11px] tracking-[0.12em] uppercase disabled:opacity-50"
                  onClick={() => void runSaveAbout()}
                >
                  Save About
                </button>
              ) : null}
              {tab === "partners" ? (
                <button
                  type="button"
                  disabled={busy}
                  className="h-10 px-5 rounded-[60px] bg-white text-[#152238] text-[11px] tracking-[0.12em] uppercase disabled:opacity-50"
                  onClick={() => void runSavePartners()}
                >
                  Save Partners
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      </div>
    </InnerPageShell>
  );
}
