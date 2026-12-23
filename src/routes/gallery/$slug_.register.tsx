import { createFileRoute, Link, useLoaderData } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  Mail,
  MessageCircle,
  ScanFace,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import logoAsset from "@/assets/logo.png";
import cocoonLogoAsset from "@/assets/cocoon/cocoon-logo.png";
import { extractSelfieEmbedding } from "@/lib/faceAiBrowser";
import {
  getGalleryRegisterInfo,
  registerGalleryGuest,
} from "@/lib/galleryServerFns";

export const Route = createFileRoute("/gallery/$slug_/register")({
  loader: async ({ params }) => {
    return await getGalleryRegisterInfo({ data: { slug: params.slug } });
  },
  head: ({ loaderData }) => ({
    meta: [
      {
        title:
          loaderData && loaderData.status === "ok"
            ? `Find Your Photos · ${loaderData.clientName}`
            : "Guest Photo Registration | The Photocrafters",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: GuestRegisterPage,
});

function GuestRegisterPage() {
  const { slug } = Route.useParams();
  const info = useLoaderData({ from: "/gallery/$slug_/register" });

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("+91 ");
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(true);

  const [selfiePreviewUrl, setSelfiePreviewUrl] = useState<string | null>(null);
  const [faceEmbedding, setFaceEmbedding] = useState<number[] | null>(null);
  const [scanningFace, setScanningFace] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [registeredResult, setRegisteredResult] = useState<{
    guestId: string;
    matchedCount: number;
  } | null>(null);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (selfiePreviewUrl) {
        URL.revokeObjectURL(selfiePreviewUrl);
      }
    };
  }, [selfiePreviewUrl]);

  const handleSelfieSelected = async (file: File | null) => {
    if (!file) return;
    setScanError(null);
    setFaceEmbedding(null);
    setScanningFace(true);

    const preview = URL.createObjectURL(file);
    setSelfiePreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });

    try {
      const vec = await extractSelfieEmbedding(file);
      setFaceEmbedding(vec);
    } catch (err) {
      setScanError(
        err instanceof Error
          ? err.message
          : "Could not detect a clear face. Please try another selfie.",
      );
    } finally {
      setScanningFace(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!fullName.trim()) {
      setSubmitError("Please enter your full name.");
      return;
    }
    if (!faceEmbedding) {
      setSubmitError("Please take or upload a clear selfie first.");
      return;
    }

    const cleanedPhone = whatsappNumber.replace(/\s+/g, "").trim();
    const hasPhoneDigits = cleanedPhone.replace(/[^\d]/g, "").length >= 10;

    setSubmitting(true);
    try {
      const res = await registerGalleryGuest({
        data: {
          slug,
          fullName: fullName.trim(),
          email: email.trim() || undefined,
          whatsappNumber: hasPhoneDigits ? cleanedPhone : undefined,
          notifyEmail: Boolean(notifyEmail && email.trim()),
          notifyWhatsapp: Boolean(notifyWhatsapp && hasPhoneDigits),
          faceEmbedding,
        },
      });
      setRegisteredResult(res);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : "Unable to complete registration. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (info.status === "not_found") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf8f5] px-6 text-center text-[#2c3530]">
        <img src={logoAsset} alt="The Photocrafters" className="h-12 w-12" />
        <h1 className="mt-6 font-display text-2xl font-semibold">
          Event Gallery Not Found
        </h1>
        <p className="mt-2 max-w-sm text-sm text-[#506459]">
          Please double-check the QR code or link shared at the venue.
        </p>
        <Link
          to="/"
          className="mt-6 rounded-2xl bg-[#3f5246] px-6 py-3 text-sm font-semibold text-white"
        >
          Visit The Photocrafters →
        </Link>
      </div>
    );
  }

  if (info.status === "expired") {
    const isCocoon = info.brand === "cocoon";
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf8f5] px-6 text-center text-[#2c3530]">
        <img
          src={isCocoon ? cocoonLogoAsset : logoAsset}
          alt={isCocoon ? "Cocoon by The Crafters" : "The Photocrafters"}
          className="h-12 w-auto object-contain"
        />
        <h1 className="mt-6 font-display text-2xl font-semibold">
          {info.clientName}
        </h1>
        <p className="mt-2 max-w-sm text-sm text-[#506459]">
          Registration for this gallery link has expired.
        </p>
      </div>
    );
  }

  const isCocoon = info.brand === "cocoon";

  return (
    <div className="min-h-screen bg-[#faf8f5] px-4 py-8 text-[#2c3530] sm:py-12">
      <div className="mx-auto w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          {isCocoon ? (
            <img
              src={cocoonLogoAsset}
              alt="Cocoon by The Crafters"
              className="h-10 w-auto object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <img
                src={logoAsset}
                alt="The Photocrafters"
                className="h-9 w-9 object-contain"
              />
              <span className="font-display text-lg font-semibold text-[#3f5246]">
                the photocrafters
              </span>
            </div>
          )}
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#eef2ef] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#3f5246]">
            <Sparkles className="h-3 w-3" />
            AI Guest Photo Delivery
          </span>
          <h1 className="mt-2.5 font-display text-2xl font-semibold text-[#2c3530] sm:text-3xl">
            {info.clientName}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#506459] sm:text-sm">
            Register once with a quick selfie and receive your personal photos
            automatically.
          </p>
        </div>

        <div className="rounded-3xl border border-[#3f5246]/15 bg-white p-6 shadow-xl shadow-[#3f5246]/6 sm:p-7">
          {registeredResult ? (
            <div className="py-4 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#eef2ef] text-[#3f5246]">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h2 className="mt-4 font-display text-xl font-semibold text-[#2c3530]">
                Registration Complete
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#506459]">
                You&apos;re registered! We&apos;ll send your personal link as
                soon as your photos are uploaded.
              </p>

              {registeredResult.matchedCount > 0 && (
                <div className="mt-5 rounded-2xl border border-[#3f5246]/15 bg-[#eef2ef]/80 p-4">
                  <p className="text-xs font-semibold text-[#3f5246]">
                    Good news — we already found{" "}
                    {registeredResult.matchedCount} photo
                    {registeredResult.matchedCount === 1 ? "" : "s"} with you!
                  </p>
                  <Link
                    to="/gallery/$slug"
                    params={{ slug: info.slug }}
                    search={{ guest: registeredResult.guestId }}
                    className="mt-3 inline-flex w-full items-center justify-center rounded-xl bg-[#3f5246] px-4 py-2.5 text-xs font-semibold text-white shadow-sm"
                  >
                    Open My Photos Now →
                  </Link>
                </div>
              )}

              <Link
                to="/gallery/$slug"
                params={{ slug: info.slug }}
                search={{ mode: "view" }}
                className="mt-5 inline-flex items-center justify-center text-xs font-semibold text-[#3f5246] underline underline-offset-4"
              >
                Browse Full Event Gallery
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="guest-full-name"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#506459]"
                >
                  Full Name *
                </label>
                <input
                  id="guest-full-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-3 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="guest-email"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#506459]"
                >
                  Email (Optional)
                </label>
                <input
                  id="guest-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-3 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="guest-whatsapp"
                  className="block text-xs font-semibold uppercase tracking-wider text-[#506459]"
                >
                  WhatsApp Number (Optional)
                </label>
                <input
                  id="guest-whatsapp"
                  type="tel"
                  value={whatsappNumber}
                  onChange={(e) => setWhatsappNumber(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="mt-1.5 w-full rounded-2xl border border-[#3f5246]/20 bg-[#faf8f5] px-4 py-3 text-sm outline-none transition-colors focus:border-[#3f5246] focus:bg-white"
                />
              </div>

              <div className="space-y-2 rounded-2xl border border-[#3f5246]/12 bg-[#faf8f5] p-3.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#2c3530]">
                  <input
                    type="checkbox"
                    checked={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.checked)}
                    className="h-4 w-4 accent-[#3f5246]"
                  />
                  <Mail className="h-3.5 w-3.5 text-[#3f5246]" />
                  Notify me on Email
                </label>
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#2c3530]">
                  <input
                    type="checkbox"
                    checked={notifyWhatsapp}
                    onChange={(e) => setNotifyWhatsapp(e.target.checked)}
                    className="h-4 w-4 accent-[#3f5246]"
                  />
                  <MessageCircle className="h-3.5 w-3.5 text-[#3f5246]" />
                  Notify me on WhatsApp
                </label>
              </div>

              {/* Selfie Capture / Upload (100% browser-only face embedding) */}
              <div className="rounded-2xl border border-dashed border-[#3f5246]/30 bg-[#eef2ef]/45 p-4 text-center">
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={(e) =>
                    handleSelfieSelected(e.target.files?.[0] ?? null)
                  }
                  className="hidden"
                />
                <input
                  ref={uploadInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleSelfieSelected(e.target.files?.[0] ?? null)
                  }
                  className="hidden"
                />

                {selfiePreviewUrl ? (
                  <div className="flex flex-col items-center gap-2.5">
                    <img
                      src={selfiePreviewUrl}
                      alt="Selfie preview"
                      className="h-24 w-24 rounded-full border-2 border-[#3f5246] object-cover shadow-sm"
                    />
                    {scanningFace ? (
                      <span className="text-xs font-semibold text-[#3f5246]">
                        Scanning face on your device...
                      </span>
                    ) : faceEmbedding ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-semibold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Face Scanned Ready
                      </span>
                    ) : null}
                  </div>
                ) : (
                  <div className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-[#3f5246] shadow-xs">
                    <ScanFace className="h-6 w-6" />
                  </div>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={scanningFace}
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#3f5246] px-3 py-2.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <Camera className="h-3.5 w-3.5" />
                    Take Selfie
                  </button>
                  <button
                    type="button"
                    disabled={scanningFace}
                    onClick={() => uploadInputRef.current?.click()}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#3f5246]/25 bg-white px-3 py-2.5 text-xs font-semibold text-[#3f5246] transition-colors hover:bg-[#faf8f5] disabled:opacity-60"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Upload Photo
                  </button>
                </div>

                <p className="mt-2.5 inline-flex items-center justify-center gap-1 text-[10px] leading-snug text-[#506459]">
                  <ShieldCheck className="h-3 w-3 shrink-0 text-[#3f5246]" />
                  Processed 100% locally in your browser. Your selfie image is
                  never uploaded or stored.
                </p>

                {scanError && (
                  <p className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {scanError}
                  </p>
                )}
              </div>

              {submitError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700">
                  {submitError}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || scanningFace || !faceEmbedding}
                className="w-full cursor-pointer rounded-2xl bg-[#3f5246] px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-[#3f5246]/20 transition-transform hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-55"
              >
                {submitting
                  ? "Registering..."
                  : "Complete Registration →"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
