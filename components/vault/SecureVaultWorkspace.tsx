"use client";

import React, { useEffect, useState } from "react";
import {
  Folder,
  FolderPlus,
  Upload,
  Search,
  Star,
  Trash2,
  RotateCcw,
  Download,
  Eye,
  Share2,
  Edit3,
  Grid,
  List,
  HardDrive,
  Loader2,
  Lock,
} from "lucide-react";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDate } from "@/lib/utils";

interface VaultFolderItem {
  id: string;
  name: string;
  isDefault: boolean;
}

interface VaultFileItem {
  id: string;
  folderId: string;
  originalName: string;
  mimeType: string;
  fileSize: number;
  category: string;
  verificationStatus: string;
  isFavourite: boolean;
  isTrashed: boolean;
  retentionHold: boolean;
  currentVersion: number;
  createdAt: string;
  folder: { id: string; name: string };
}

interface QuotaInfo {
  usedBytes: number;
  maxBytes: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function SecureVaultWorkspace({ title }: { title: string }) {
  const { pushToast } = useToast();
  const [folders, setFolders] = useState<VaultFolderItem[]>([]);
  const [files, setFiles] = useState<VaultFileItem[]>([]);
  const [quota, setQuota] = useState<QuotaInfo | null>(null);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [showTrash, setShowTrash] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Share modal state
  const [shareFile, setShareFile] = useState<VaultFileItem | null>(null);
  const [shareRecipient, setShareRecipient] = useState("");
  const [sharePurpose, setSharePurpose] = useState("Document verification");
  const [shareDuration, setShareDuration] = useState("7_DAYS");
  const [shareAllowDownload, setShareAllowDownload] = useState(false);
  const [sharePassword, setSharePassword] = useState("");
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null);

  const loadVault = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (activeFolderId && !showTrash) params.set("folderId", activeFolderId);
      if (showTrash) params.set("trash", "true");
      if (search) params.set("q", search);
      if (categoryFilter) params.set("category", categoryFilter);

      const res = await fetch(`/api/vault?${params.toString()}`);
      if (res.ok) {
        const d = await res.json();
        setFolders(d.folders || []);
        setFiles(d.files || []);
        setQuota(d.quota || null);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      void loadVault();
    });
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFolderId, showTrash, categoryFilter]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    let successCount = 0;
    try {
      for (const f of Array.from(fileList)) {
        const fd = new FormData();
        fd.append("file", f);
        if (activeFolderId && !showTrash) fd.append("folderId", activeFolderId);
        const res = await fetch("/api/vault", { method: "POST", body: fd });
        const d = await res.json();
        if (!res.ok) {
          pushToast({
            type: "error",
            title: `Failed: ${f.name}`,
            description: d.error || "Upload rejected.",
          });
        } else {
          successCount += 1;
        }
      }
      if (successCount > 0) {
        pushToast({
          type: "success",
          title: `Uploaded ${successCount} encrypted file(s)`,
          description: "Encrypted with AES-256-GCM in private storage.",
        });
        void loadVault();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleCreateFolder = async () => {
    const name = window.prompt("Enter new folder name:");
    if (!name || name.trim().length < 2) return;
    const res = await fetch("/api/vault", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_FOLDER", name }),
    });
    if (res.ok) {
      pushToast({ type: "success", title: "Folder created" });
      void loadVault();
    }
  };

  const handleRename = async (f: VaultFileItem) => {
    const next = window.prompt("Rename file:", f.originalName);
    if (!next || !next.trim()) return;
    const res = await fetch(`/api/vault/${f.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ originalName: next.trim() }),
    });
    if (res.ok) void loadVault();
  };

  const handleToggleFav = async (f: VaultFileItem) => {
    const res = await fetch(`/api/vault/${f.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isFavourite: !f.isFavourite }),
    });
    if (res.ok) void loadVault();
  };

  const handleTrashRestore = async (f: VaultFileItem, action: "TRASH" | "RESTORE") => {
    const res = await fetch(`/api/vault/${f.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Operation failed" });
    } else {
      pushToast({
        type: "success",
        title: action === "TRASH" ? "Moved to Trash" : "File restored",
      });
      void loadVault();
    }
  };

  const handlePermanentDelete = async (f: VaultFileItem) => {
    if (!window.confirm(`Permanently delete "${f.originalName}"? This cannot be undone.`)) {
      return;
    }
    const res = await fetch(`/api/vault/${f.id}`, { method: "DELETE" });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Delete failed" });
    } else {
      pushToast({ type: "success", title: "Permanently deleted" });
      void loadVault();
    }
  };

  const handleCreateShare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shareFile) return;
    const res = await fetch("/api/vault/shares", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fileId: shareFile.id,
        recipientEmail: shareRecipient || null,
        purpose: sharePurpose,
        duration: shareDuration,
        allowDownload: shareAllowDownload,
        requireAuth: true,
        password: sharePassword || null,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      pushToast({ type: "error", title: d.error || "Share failed" });
    } else {
      setGeneratedShareUrl(d.shareUrl);
      pushToast({ type: "success", title: "Secure share link created" });
    }
  };

  const usagePct = quota
    ? Math.min(100, Math.round((quota.usedBytes / quota.maxBytes) * 100))
    : 0;

  return (
    <div className="space-y-6">
      {/* Header & Quota */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <Lock className="h-6 w-6 text-[#2563EB]" />
            {title}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            AES-256-GCM encrypted private document storage with folder organization, version history, and revocable sharing.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCreateFolder}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-color)] bg-[var(--bg-card)] px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FolderPlus className="h-4 w-4" /> New Folder
          </button>
          <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 cursor-pointer shadow-sm">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            <span>{uploading ? "Encrypting..." : "Upload Files"}</span>
            <input
              type="file"
              multiple
              accept=".pdf,.png,.jpg,.jpeg,.docx,.txt,.csv"
              className="hidden"
              onChange={(e) => handleUploadFiles(e.target.files)}
            />
          </label>
        </div>
      </div>

      {/* Quota Bar */}
      {quota && (
        <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <HardDrive className="h-5 w-5 text-[#0D9488]" />
            <div className="text-xs">
              <p className="font-bold text-[var(--text-primary)]">
                Storage Used: {formatBytes(quota.usedBytes)} / {formatBytes(quota.maxBytes)}
              </p>
              <p className="text-[var(--text-secondary)]">
                {files.length} document(s) in current view • Max 25 MB per file
              </p>
            </div>
          </div>
          <div className="w-full sm:w-64 h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div className="h-full bg-[#0D9488]" style={{ width: `${Math.max(2, usagePct)}%` }} />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Folders Sidebar */}
        <div className="lg:col-span-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 shadow-sm space-y-1.5 h-fit">
          <button
            type="button"
            onClick={() => {
              setShowTrash(false);
              setActiveFolderId(null);
            }}
            className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
              !activeFolderId && !showTrash
                ? "bg-[#2563EB] text-white"
                : "hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Folder className="h-4 w-4" /> All Documents
          </button>

          {folders
            .filter((f) => f.name !== "Trash")
            .map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setShowTrash(false);
                  setActiveFolderId(f.id);
                }}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-left ${
                  activeFolderId === f.id && !showTrash
                    ? "bg-[#2563EB] text-white"
                    : "text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Folder className="h-4 w-4 shrink-0" />
                <span className="truncate">{f.name}</span>
              </button>
            ))}

          <button
            type="button"
            onClick={() => {
              setShowTrash(true);
              setActiveFolderId(null);
            }}
            className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold mt-2 border-t border-[var(--border-color)] pt-3 ${
              showTrash
                ? "text-[#DC2626] bg-red-50 dark:bg-red-950/30"
                : "text-[var(--text-secondary)] hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            <Trash2 className="h-4 w-4" /> Trash
          </button>
        </div>

        {/* Main File Area */}
        <div className="lg:col-span-9 space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-3.5 shadow-sm">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadVault();
              }}
              className="relative flex-1 min-w-[180px]"
            >
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-secondary)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vault filenames..."
                className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] py-1.5 pl-9 pr-3 text-xs"
              />
            </form>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-1.5 text-xs"
            >
              <option value="">All Categories</option>
              <option value="Offer Letter">Offer Letter</option>
              <option value="Resume">Resume</option>
              <option value="Salary Slip">Salary Slip</option>
              <option value="Experience Certificate">Experience Certificate</option>
              <option value="Educational Certificate">Educational Certificate</option>
              <option value="Other">Other</option>
            </select>
            <div className="flex rounded-xl border border-[var(--border-color)] overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode("list")}
                aria-label="List view"
                className={`p-2 ${viewMode === "list" ? "bg-[#2563EB] text-white" : ""}`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                aria-label="Grid view"
                className={`p-2 ${viewMode === "grid" ? "bg-[#2563EB] text-white" : ""}`}
              >
                <Grid className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Drag-drop zone */}
          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              void handleUploadFiles(e.dataTransfer.files);
            }}
            className="rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-card)] p-4 text-center text-xs text-[var(--text-secondary)]"
          >
            Drag &amp; drop PDF, PNG, JPEG, DOCX, TXT, or CSV files here to encrypt and store in your Secure Vault.
          </div>

          {loading ? (
            <div className="h-40 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          ) : files.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-10 text-center text-xs text-[var(--text-secondary)]">
              {showTrash ? "Trash is empty." : "No documents in this folder yet."}
            </div>
          ) : (
            <div
              className={
                viewMode === "grid"
                  ? "grid grid-cols-1 sm:grid-cols-2 gap-4"
                  : "space-y-2.5"
              }
            >
              {files.map((f) => (
                <div
                  key={f.id}
                  className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleToggleFav(f)}
                        aria-label="Toggle favourite"
                        className={f.isFavourite ? "text-[#F59E0B]" : "text-slate-300"}
                      >
                        <Star className="h-4 w-4 fill-current" />
                      </button>
                      <span className="text-sm font-bold truncate">{f.originalName}</span>
                      <StatusBadge status={f.verificationStatus} />
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                      {f.folder.name} • {f.category} • {formatBytes(f.fileSize)} • v{f.currentVersion} •{" "}
                      {formatDate(f.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {!f.isTrashed ? (
                      <>
                        <a
                          href={`/api/vault/${f.id}?mode=preview`}
                          target="_blank"
                          rel="noreferrer"
                          title="Preview"
                          className="rounded-lg border border-[var(--border-color)] p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </a>
                        <a
                          href={`/api/vault/${f.id}?mode=download`}
                          title="Download"
                          className="rounded-lg border border-[var(--border-color)] p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setShareFile(f);
                            setGeneratedShareUrl(null);
                          }}
                          title="Share"
                          className="rounded-lg border border-[var(--border-color)] p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Share2 className="h-3.5 w-3.5 text-[#2563EB]" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRename(f)}
                          title="Rename"
                          className="rounded-lg border border-[var(--border-color)] p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleTrashRestore(f, "TRASH")}
                          title="Move to Trash"
                          className="rounded-lg border border-red-200 p-1.5 text-[#DC2626] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTrashRestore(f, "RESTORE")}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#16A34A] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          <RotateCcw className="h-3 w-3" /> Restore
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePermanentDelete(f)}
                          className="rounded-lg bg-[#DC2626] px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Delete Forever
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Share Document Modal */}
      {shareFile && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)] p-6 shadow-xl space-y-4">
            <h2 className="text-base font-bold">
              Share &ldquo;{shareFile.originalName}&rdquo;
            </h2>
            <p className="text-[11px] text-[var(--text-secondary)]">
              You can revoke this link immediately at any time. Note: disabling downloads cannot prevent recipients from taking screenshots of displayed content.
            </p>
            <form onSubmit={handleCreateShare} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Recipient Email (Recommended)</label>
                <input
                  type="email"
                  value={shareRecipient}
                  onChange={(e) => setShareRecipient(e.target.value)}
                  placeholder="hr@company.in"
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Purpose</label>
                <input
                  type="text"
                  required
                  value={sharePurpose}
                  onChange={(e) => setSharePurpose(e.target.value)}
                  className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Duration</label>
                  <select
                    value={shareDuration}
                    onChange={(e) => setShareDuration(e.target.value)}
                    className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2"
                  >
                    <option value="ONE_TIME">One-Time Access</option>
                    <option value="1_HOUR">1 Hour</option>
                    <option value="24_HOURS">24 Hours</option>
                    <option value="7_DAYS">7 Days</option>
                    <option value="30_DAYS">30 Days</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Optional Password</label>
                  <input
                    type="password"
                    value={sharePassword}
                    onChange={(e) => setSharePassword(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-page)] px-3 py-2"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={shareAllowDownload}
                  onChange={(e) => setShareAllowDownload(e.target.checked)}
                />
                <span>Allow file download (otherwise preview only)</span>
              </label>

              {generatedShareUrl && (
                <div className="rounded-xl bg-blue-50 dark:bg-blue-950/40 p-3 border border-blue-200 dark:border-blue-800">
                  <p className="font-bold text-[#2563EB] mb-1">Generated Share Link:</p>
                  <code className="block break-all select-all font-mono text-[11px]">
                    {generatedShareUrl}
                  </code>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShareFile(null)}
                  className="rounded-xl border border-[var(--border-color)] px-4 py-2 font-semibold"
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#2563EB] px-4 py-2 font-semibold text-white"
                >
                  Create Share Link
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
