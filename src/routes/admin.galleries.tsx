import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FolderOpen,
  Info,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import logoAsset from "@/assets/logo.png";
import cocoonLogoAsset from "@/assets/cocoon/cocoon-logo.png";
import {
  extractDriveFolderId,
  normalizeSlug,
  type AdminGallerySummary,
  type GalleryBrand,
} from "@/lib/galleryHelpers";
import {
  createAdminGallery,
  deleteAdminGallery,
  listAdminGalleries,
  updateAdminGallery,
  verifyAdminPassword,
} from "@/lib/galleryServerFns";

const ADMIN_SESSION_KEY = "tp_gallery_admin_password";
const SITE_ORIGIN = "https://www.photocrafters.in";

const SUPABASE_SETUP_SQL = `create table if not exists public.client_galleries (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  client_name text not null,
  slug text not null unique,
  drive_folder_id text not null,
  brand text not null default 'weddings' check (brand in ('weddings', 'cocoon')),
  pin_code text,
  event_date text
);
alter table public.client_galleries enable row level security;`;

export const Route = createFileRoute("/admin/galleries")({
  head: () => ({
    meta: [
      { title: "Client Gallery Admin | The Photocrafters" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminGalleriesPage,
});

function formatDisplayDate(dateStr: string | null): string | null {
  if (!dateStr) return null;
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function AdminGalleriesPage() {
  const [adminPassword, setAdminPassword] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [galleries, setGalleries] = useState<AdminGallerySummary[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // Create / Edit Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [clientName, setClientName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [driveInput, setDriveInput] = useState("");
  const [brand, setBrand] = useState<GalleryBrand>("weddings");
  const [pinCode, setPinCode] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const extractedFolderId = extractDriveFolderId(driveInput);

  const loadGalleries = async (password: string) => {
    setListLoading(true);
    setListError(null);
    try {
      const items = await listAdminGalleries({ data: { password } });
      setGalleries(items);
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to load galleries.",
      );
    } finally {
      setListLoading(false);
    }
  };

  useEffect(() => {
    const saved = window.sessionStorage.getItem(ADMIN_SESSION_KEY);
    if (!saved) return;
    setAuthLoading(true);
    verifyAdminPassword({ data: { password: saved } })
      .then((res) => {
        if (res.ok) {
          setAdminPassword(saved);
          setIsAuthenticated(true);
          return loadGalleries(saved);
        }
        window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
        return undefined;
      })
      .finally(() => setAuthLoading(false));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await verifyAdminPassword({
        data: { password: passwordInput },
      });
      if (!res.ok) {
        setAuthError(res.error ?? "Incorrect admin password.");
        return;
      }
      window.sessionStorage.setItem(ADMIN_SESSION_KEY, passwordInput);
      setAdminPassword(passwordInput);
      setIsAuthenticated(true);
      setPasswordInput("");
      await loadGalleries(passwordInput);
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : "Unable to verify password.",
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    setAdminPassword("");
    setIsAuthenticated(false);
    setGalleries([]);
  };

  const handleClientNameChange = (value: string) => {
    setClientName(value);
    if (!slugTouched && !editingId) {
      setSlug(normalizeSlug(value));
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setClientName("");
    setSlug("");
    setSlugTouched(false);
    setDriveInput("");
    setBrand("weddings");
    setPinCode("");
    setEventDate("");
    setFormError(null);
  };

  const handleEditStart = (item: AdminGallerySummary) => {
    setEditingId(item.id);
    setClientName(item.client_name);
    setSlug(item.slug);
    setSlugTouched(true);
    setDriveInput(item.drive_folder_id);
    setBrand(item.brand);
    setPinCode(item.pin_code ?? "");
    setEventDate(item.event_date ?? "");
    setFormError(null);
    setFormSuccess(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFormError(null);
    setFormSuccess(null);

    try {
      if (editingId) {
        const updated = await updateAdminGallery({
          data: {
            password: adminPassword,
            id: editingId,
            clientName,
            slug,
            driveFolderInput: driveInput,
            brand,
            pinCode: pinCode || undefined,
            eventDate: eventDate || undefined,
          },
        });
        setGalleries((prev) =>
          prev.map((g) => (g.id === updated.id ? updated : g)),
        );
        setFormSuccess(`Updated gallery "${updated.client_name}".`);
        resetForm();
      } else {
        const created = await createAdminGallery({
          data: {
            password: adminPassword,
            clientName,
            slug,
            driveFolderInput: driveInput,
            brand,
            pinCode: pinCode || undefined,
            eventDate: eventDate || undefined,
          },
        });
        setGalleries((prev) => [created, ...prev]);
        setFormSuccess(
          `Gallery created! Client link ready at ${SITE_ORIGIN}/g/${created.slug}`,
        );
        resetForm();
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save gallery.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyLink = async (item: AdminGallerySummary) => {
    const url = `${SITE_ORIGIN}/g/${item.slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(item.id);
      setTimeout(() => {
        setCopiedId((current) => (current === item.id ? null : current));
      }, 2200);
    } catch {
      window.prompt("Copy client gallery URL:", url);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteAdminGallery({ data: { password: adminPassword, id } });
      setGalleries((prev) => prev.filter((g) => g.id !== id));
      setConfirmDeleteId(null);
      if (editingId === id) {
        resetForm();
      }
    } catch (err) {
      setListError(
        err instanceof Error ? err.message : "Failed to delete gallery.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#faf8f5] px-4 text-[#2c3530]">
        <div className="w-full max-w-md rounded-3xl border border-[#3f5246]/15 bg-white p-8 shadow-xl shadow-[#3f5246]/5">
          <div className="flex items-center justify-center gap-3">
            <img
              src={logoAsset}
              alt="The Photocrafters"
              className="h-10 w-10 object-contain"
            />
            <span className="font-display text-xl font-semibold text-[#3f5246]">
              the photocrafters
            </span>
          </div>

          <div className="mt-6 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#eef2ef] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#3f5246]">
              <Lock className="h-3 w-3" />
              Studio Portal
            </span>
            <h1 className="mt-3 font-display text-2xl font-semibold text-[#2c3530]">
              Client Gallery Admin
            </h1>
            <p className="mt-1.5 text-sm text-[#2c3530]/65">
              Sign in with your studio admin password to create and manage client Drive galleries.
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
              >
                Admin Password
              </label>
              <div className="relative mt-2">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  required
                  autoFocus
                  placeholder="Enter GALLERY_ADMIN_PASSWORD"
                  className="w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] py-3 pr-11 pl-4 text-sm text-[#2c3530] outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer p-1 text-[#5f7367] transition-colors hover:text-[#3f5246]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {authError && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full cursor-pointer rounded-2xl bg-[#3f5246] px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/15 transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {authLoading ? "Verifying..." : "Unlock Gallery Portal →"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf8f5] text-[#2c3530]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#3f5246]/10 bg-[#faf8f5]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src={logoAsset}
              alt="The Photocrafters"
              className="h-9 w-9 object-contain"
            />
            <div>
              <div className="font-display text-base font-semibold text-[#2c3530] sm:text-lg">
                Client Gallery Admin
              </div>
              <div className="text-[11px] text-[#5f7367]">
                Google Drive Live Sync · Weddings &amp; Cocoon
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => loadGalleries(adminPassword)}
              disabled={listLoading}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3f5246]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${listLoading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#3f5246]/20 bg-white px-3.5 py-2 text-xs font-semibold text-[#2c3530]/75 transition-colors hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Drive Sharing Reminder Banner */}
        <div className="flex items-start gap-3.5 rounded-2xl border border-[#c5b49b]/60 bg-[#eef2ef] px-5 py-4 text-sm text-[#2c3530]">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-[#3f5246]" />
          <div>
            <div className="font-semibold text-[#3f5246]">
              Google Drive Sharing Reminder
            </div>
            <p className="mt-0.5 text-xs leading-relaxed text-[#2c3530]/80 sm:text-sm">
              Every Google Drive folder must be set to{" "}
              <strong>&ldquo;Anyone with the link can view&rdquo;</strong>{" "}
              (Viewer access). Any sub-folders inside (e.g.,{" "}
              <em>Engagement</em>, <em>Haldi</em>, <em>Wedding</em>,{" "}
              <em>Baptism</em>) automatically become Event Category tabs, and
              photos added or removed in Drive update live.
            </p>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Create / Edit Gallery Form */}
          <section className="lg:col-span-5">
            <div className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-[#2c3530]">
                  {editingId ? "Edit Client Gallery" : "Create Client Gallery"}
                </h2>
                {editingId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="cursor-pointer text-xs font-semibold text-[#5f7367] underline underline-offset-4 hover:text-[#3f5246]"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="client-name"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                  >
                    Client Name *
                  </label>
                  <input
                    id="client-name"
                    type="text"
                    required
                    value={clientName}
                    onChange={(e) => handleClientNameChange(e.target.value)}
                    placeholder="e.g., Philip Wedding"
                    className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                  />
                </div>

                <div>
                  <label
                    htmlFor="gallery-slug"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                  >
                    Custom URL Slug *
                  </label>
                  <div className="mt-1.5 flex items-center overflow-hidden rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] focus-within:border-[#3f5246] focus-within:bg-white">
                    <span className="border-r border-[#3f5246]/12 bg-[#eef2ef]/60 px-3 py-2.5 text-xs font-medium text-[#5f7367]">
                      /g/
                    </span>
                    <input
                      id="gallery-slug"
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => {
                        setSlugTouched(true);
                        setSlug(normalizeSlug(e.target.value));
                      }}
                      placeholder="philip-wedding"
                      className="w-full bg-transparent px-3 py-2.5 text-sm outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="drive-folder"
                    className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                  >
                    Google Drive Folder Link or ID *
                  </label>
                  <input
                    id="drive-folder"
                    type="text"
                    required
                    value={driveInput}
                    onChange={(e) => setDriveInput(e.target.value)}
                    placeholder="https://drive.google.com/drive/folders/..."
                    className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                  />
                  {driveInput.trim() && (
                    <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                      <FolderOpen className="h-3.5 w-3.5 text-[#5f7367]" />
                      {extractedFolderId ? (
                        <span className="text-[#3f5246]">
                          Folder ID:{" "}
                          <code className="rounded bg-[#eef2ef] px-1.5 py-0.5 font-mono text-[11px]">
                            {extractedFolderId}
                          </code>
                        </span>
                      ) : (
                        <span className="text-amber-700">
                          Could not detect a valid Drive folder ID yet.
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]">
                    Brand Theme *
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setBrand("weddings")}
                      className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all ${
                        brand === "weddings"
                          ? "border-[#3f5246] bg-[#eef2ef] ring-1 ring-[#3f5246]"
                          : "border-[#3f5246]/15 bg-[#faf8f5] hover:border-[#3f5246]/40"
                      }`}
                    >
                      <img
                        src={logoAsset}
                        alt="The Photocrafters"
                        className="h-7 w-auto object-contain"
                      />
                      <span className="text-[11px] font-semibold text-[#2c3530]">
                        The Photocrafters
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBrand("cocoon")}
                      className={`flex cursor-pointer flex-col items-center gap-2 rounded-2xl border p-3 text-center transition-all ${
                        brand === "cocoon"
                          ? "border-[#3f5246] bg-[#faf8f5] ring-1 ring-[#3f5246]"
                          : "border-[#3f5246]/15 bg-[#faf8f5] hover:border-[#3f5246]/40"
                      }`}
                    >
                      <img
                        src={cocoonLogoAsset}
                        alt="Cocoon by The Crafters"
                        className="h-7 w-auto object-contain"
                      />
                      <span className="text-[11px] font-semibold text-[#2c3530]">
                        Cocoon by The Crafters
                      </span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="client-pin"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                    >
                      4-Digit PIN (Optional)
                    </label>
                    <input
                      id="client-pin"
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={pinCode}
                      onChange={(e) =>
                        setPinCode(e.target.value.replace(/\D/g, "").slice(0, 4))
                      }
                      placeholder="Leave blank = open"
                      className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-2.5 text-sm tracking-widest outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="event-date"
                      className="block text-xs font-semibold uppercase tracking-wider text-[#5f7367]"
                    >
                      Event Date (Optional)
                    </label>
                    <input
                      id="event-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => setEventDate(e.target.value)}
                      className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-2.5 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                    />
                  </div>
                </div>

                {formError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                    {formError}
                  </p>
                )}

                {formSuccess && (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                    {formSuccess}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#3f5246] px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/15 transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {submitting
                    ? "Saving..."
                    : editingId
                      ? "Save Gallery Changes"
                      : "Create Client Gallery"}
                </button>
              </form>
            </div>
          </section>

          {/* Active Galleries List */}
          <section className="lg:col-span-7">
            <div className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 shadow-sm sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-xl font-semibold text-[#2c3530]">
                  Active Client Galleries ({galleries.length})
                </h2>
              </div>

              {listError && (
                <div className="mt-4 space-y-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-xs text-red-800">
                  <p className="font-semibold">{listError}</p>
                  {listError.toLowerCase().includes("client_galleries") && (
                    <div>
                      <p className="mb-2 text-red-700">
                        Run this SQL once in your Supabase SQL Editor to create the table:
                      </p>
                      <pre className="overflow-x-auto rounded-xl bg-white p-3 font-mono text-[11px] text-[#2c3530]">
                        {SUPABASE_SETUP_SQL}
                      </pre>
                    </div>
                  )}
                </div>
              )}

              {listLoading && galleries.length === 0 ? (
                <div className="py-16 text-center text-sm text-[#5f7367]">
                  Loading client galleries...
                </div>
              ) : galleries.length === 0 && !listError ? (
                <div className="mt-6 rounded-2xl border border-dashed border-[#3f5246]/25 bg-[#faf8f5] px-6 py-14 text-center">
                  <p className="font-display text-base font-semibold text-[#2c3530]">
                    No client galleries yet
                  </p>
                  <p className="mt-1 text-xs text-[#5f7367]">
                    Create your first Google Drive gallery using the form on the left.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-3.5">
                  {galleries.map((item) => {
                    const isCopied = copiedId === item.id;
                    const isConfirmingDelete = confirmDeleteId === item.id;
                    const formattedDate = formatDisplayDate(item.event_date);

                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl border border-[#3f5246]/12 bg-[#faf8f5]/70 p-4 transition-colors hover:border-[#3f5246]/30"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                                  item.brand === "cocoon"
                                    ? "bg-[#c5b49b]/40 text-[#2c3530]"
                                    : "bg-[#3f5246] text-white"
                                }`}
                              >
                                {item.brand === "cocoon"
                                  ? "Cocoon by The Crafters"
                                  : "The Photocrafters Weddings"}
                              </span>
                              {item.has_pin ? (
                                <span className="inline-flex items-center gap-1 rounded-full border border-[#3f5246]/20 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#3f5246]">
                                  <Lock className="h-2.5 w-2.5" />
                                  PIN: {item.pin_code}
                                </span>
                              ) : (
                                <span className="rounded-full bg-[#eef2ef] px-2.5 py-0.5 text-[10px] font-semibold text-[#5f7367]">
                                  Open Link
                                </span>
                              )}
                              {formattedDate && (
                                <span className="text-xs text-[#5f7367]">
                                  {formattedDate}
                                </span>
                              )}
                            </div>

                            <h3 className="mt-2 font-display text-lg font-semibold text-[#2c3530]">
                              {item.client_name}
                            </h3>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5f7367]">
                              <span className="font-mono text-[#3f5246]">
                                /g/{item.slug}
                              </span>
                              <span>•</span>
                              <span className="truncate font-mono text-[11px]">
                                Drive: {item.drive_folder_id}
                              </span>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopyLink(item)}
                              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#3f5246]/20 bg-white px-3 py-2 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#eef2ef]"
                            >
                              {isCopied ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Copied!
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Client Link
                                </>
                              )}
                            </button>

                            <a
                              href={`/g/${item.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3f5246] px-3 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-90"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Preview
                            </a>

                            <button
                              type="button"
                              onClick={() => handleEditStart(item)}
                              title="Edit gallery"
                              className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#3f5246]/20 bg-white px-2.5 py-2 text-xs font-semibold text-[#2c3530]/80 transition-colors hover:bg-[#eef2ef]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>

                            {isConfirmingDelete ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => handleDelete(item.id)}
                                  className="cursor-pointer rounded-xl bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                                >
                                  {deletingId === item.id
                                    ? "Deleting..."
                                    : "Confirm"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="cursor-pointer rounded-xl border border-black/15 bg-white px-2.5 py-2 text-xs font-semibold text-[#2c3530]/70"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(item.id)}
                                title="Delete gallery"
                                className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-red-200 bg-white px-2.5 py-2 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
