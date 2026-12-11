import { useEffect, useMemo, useState } from "react";

export type MilestoneId =
  | "Maternity"
  | "Newborn"
  | "Baptism"
  | "Holy Communion"
  | "Birthday";

const MILESTONE_ORDER: MilestoneId[] = [
  "Maternity",
  "Newborn",
  "Baptism",
  "Holy Communion",
  "Birthday",
];

const EVENT_MILESTONES: MilestoneId[] = ["Baptism", "Holy Communion"];

interface SessionState {
  photo: number;
  video: number;
  reel: number;
}

interface EventState {
  photo: number;
  video: number;
  candidPhoto: number;
  candidVideo: number;
  prePostShoot: boolean;
  highlights: number;
  reels: number;
  usb: number;
  fullVideo: number;
}

interface KeepsakesState {
  album: number;
  miniBook: number;
  frame: number;
}

const RATES = {
  session: { photo: 6000, video: 6000, reel: 1000, newbornThreeThemeUpgrade: 1800 },
  event: {
    photoBase: 8000,
    photoWithPrePost: 7000,
    video: 8000,
    candidPhoto: 8000,
    candidVideo: 8000,
    prePostShoot: 4000,
    highlights: 4000,
    reel: 500,
    usb: 1400,
    fullVideo: 2500,
  },
  keepsakes: {
    album: 10000,
    miniBook: 500,
    frame: 600,
  },
} as const;

const createInitialSession = (): SessionState => ({ photo: 0, video: 0, reel: 0 });
const createInitialEvent = (): EventState => ({
  photo: 0,
  video: 0,
  candidPhoto: 0,
  candidVideo: 0,
  prePostShoot: false,
  highlights: 0,
  reels: 0,
  usb: 0,
  fullVideo: 0,
});

function isEventMilestone(m: MilestoneId): m is "Baptism" | "Holy Communion" {
  return EVENT_MILESTONES.includes(m);
}

function getPrePostLabel(m: "Baptism" | "Holy Communion"): string {
  return m === "Baptism"
    ? "Pre/Post-Baptism Baby Shoot"
    : "Pre/Post-Communion Card & Portrait Shoot";
}

export function CocoonBuilder() {
  const [selectedMilestones, setSelectedMilestones] = useState<MilestoneId[]>([
    "Maternity",
  ]);
  const [newbornThemes, setNewbornThemes] = useState<2 | 3>(2);

  const [sessions, setSessions] = useState<
    Record<"Maternity" | "Newborn" | "Birthday", SessionState>
  >({
    Maternity: createInitialSession(),
    Newborn: createInitialSession(),
    Birthday: createInitialSession(),
  });

  const [events, setEvents] = useState<
    Record<"Baptism" | "Holy Communion", EventState>
  >({
    Baptism: createInitialEvent(),
    "Holy Communion": createInitialEvent(),
  });

  const [keepsakes, setKeepsakes] = useState<KeepsakesState>({
    album: 0,
    miniBook: 0,
    frame: 0,
  });

  const [isQuoteCalculated, setIsQuoteCalculated] = useState(false);

  const toggleMilestone = (m: MilestoneId) => {
    setSelectedMilestones((prev) =>
      prev.includes(m)
        ? prev.filter((item) => item !== m)
        : MILESTONE_ORDER.filter((item) => item === m || prev.includes(item)),
    );
  };

  const updateSession = (
    m: "Maternity" | "Newborn" | "Birthday",
    patch: Partial<SessionState>,
  ) => {
    setSessions((prev) => {
      const next = { ...prev[m], ...patch };
      if (next.video <= 0) {
        next.reel = 0;
      }
      return { ...prev, [m]: next };
    });
  };

  const updateEvent = (
    m: "Baptism" | "Holy Communion",
    patch: Partial<EventState>,
  ) => {
    setEvents((prev) => {
      const next = { ...prev[m], ...patch };
      const totalVideographers = next.video + next.candidVideo;
      if (totalVideographers < 1) {
        next.highlights = 0;
        next.reels = 0;
      }
      if (totalVideographers < 2) {
        next.fullVideo = 0;
      }
      return { ...prev, [m]: next };
    });
  };

  useEffect(() => {
    setIsQuoteCalculated(false);
  }, [selectedMilestones, newbornThemes, sessions, events, keepsakes]);

  const showMaternityNewbornNote =
    selectedMilestones.includes("Maternity") ||
    selectedMilestones.includes("Newborn");

  const { total, hasService, activeSummary } = useMemo(() => {
    let baseSum = 0;
    let hasAnyService = false;
    let qualifiedSessions = 0;
    let qualifiedEvents = 0;
    let hasUnqualifiedEventService = false;

    const summaryGroups: {
      title: string;
      lines: string[];
    }[] = [];

    for (const m of selectedMilestones) {
      if (!isEventMilestone(m)) {
        const s = sessions[m];
        const lines: string[] = [];

        if (s.photo > 0) {
          hasAnyService = true;
          qualifiedSessions += 1;
          baseSum += s.photo * RATES.session.photo;
          const themeText =
            m === "Newborn" ? ` (${newbornThemes} Themes)` : "";
          lines.push(`${s.photo}× Photography${themeText}`);

          if (m === "Newborn" && newbornThemes === 3 && s.video === 0) {
            baseSum += RATES.session.newbornThreeThemeUpgrade;
            lines.push("3-Theme Setup & Retouching Upgrade");
          }
        }

        if (s.video > 0) {
          hasAnyService = true;
          baseSum += s.video * RATES.session.video;
          lines.push(`${s.video}× Videography`);
        }

        if (s.video > 0 && s.reel > 0) {
          hasAnyService = true;
          baseSum += s.reel * RATES.session.reel;
          lines.push(`${s.reel}× Social Reel`);
        }

        if (lines.length > 0) {
          summaryGroups.push({ title: m, lines });
        }
      } else {
        const ev = events[m];
        const lines: string[] = [];
        const hasPhotoInEvent = ev.photo > 0 || ev.candidPhoto > 0;
        const totalVideographers = ev.video + ev.candidVideo;
        let eventHadAny = false;

        if (ev.photo > 0) {
          eventHadAny = true;
          const photoRate = ev.prePostShoot
            ? RATES.event.photoWithPrePost
            : RATES.event.photoBase;
          baseSum += ev.photo * photoRate;
          lines.push(`${ev.photo}× Photography`);
        }

        if (ev.video > 0) {
          eventHadAny = true;
          baseSum += ev.video * RATES.event.video;
          lines.push(`${ev.video}× Videography`);
        }

        if (ev.candidPhoto > 0) {
          eventHadAny = true;
          baseSum += ev.candidPhoto * RATES.event.candidPhoto;
          lines.push(`${ev.candidPhoto}× Candid Photography`);
        }

        if (ev.candidVideo > 0) {
          eventHadAny = true;
          baseSum += ev.candidVideo * RATES.event.candidVideo;
          lines.push(`${ev.candidVideo}× Candid Videography`);
        }

        if (ev.prePostShoot) {
          eventHadAny = true;
          baseSum += RATES.event.prePostShoot;
          lines.push(`1× ${getPrePostLabel(m)}`);
        }

        if (totalVideographers >= 1 && ev.highlights > 0) {
          eventHadAny = true;
          baseSum += ev.highlights * RATES.event.highlights;
          lines.push(`${ev.highlights}× 3–5 Min Highlights Video`);
        }

        if (totalVideographers >= 1 && ev.reels > 0) {
          eventHadAny = true;
          baseSum += ev.reels * RATES.event.reel;
          lines.push(`${ev.reels}× Event Reel`);
        }

        if (ev.usb > 0) {
          eventHadAny = true;
          baseSum += ev.usb * RATES.event.usb;
          lines.push(`${ev.usb}× Full Photos in USB`);
        }

        if (totalVideographers >= 2 && ev.fullVideo > 0) {
          eventHadAny = true;
          baseSum += ev.fullVideo * RATES.event.fullVideo;
          lines.push(`${ev.fullVideo}× Full-Length Video`);
        }

        if (eventHadAny) {
          hasAnyService = true;
          if (hasPhotoInEvent) {
            qualifiedEvents += 1;
          } else {
            hasUnqualifiedEventService = true;
          }
          summaryGroups.push({ title: m, lines });
        }
      }
    }

    const keepsakeLines: string[] = [];
    if (keepsakes.album > 0) {
      hasAnyService = true;
      baseSum += keepsakes.album * RATES.keepsakes.album;
      keepsakeLines.push(
        `${keepsakes.album}× 18×12 60-Page Premium Album${selectedMilestones.length > 1 ? " (Combined)" : ""}`,
      );
    }
    if (keepsakes.miniBook > 0) {
      hasAnyService = true;
      baseSum += keepsakes.miniBook * RATES.keepsakes.miniBook;
      keepsakeLines.push(`${keepsakes.miniBook}× Mini Book`);
    }
    if (keepsakes.frame > 0) {
      hasAnyService = true;
      baseSum += keepsakes.frame * RATES.keepsakes.frame;
      keepsakeLines.push(`${keepsakes.frame}× Photo Frame`);
    }
    if (keepsakeLines.length > 0) {
      summaryGroups.push({ title: "Shared Keepsakes", lines: keepsakeLines });
    }

    // Progressive Hidden Margin Cap (Max ₹15,000 ceiling)
    let hiddenMargin = 0;
    if (hasAnyService) {
      const totalQualified = qualifiedSessions + qualifiedEvents;
      if (qualifiedEvents > 0) {
        if (totalQualified >= 3) {
          // Cap total hidden margin at ₹15,000 exact (₹11,500 profit + ₹3,500 travel)
          hiddenMargin = 15000;
        } else if (totalQualified === 2) {
          // 1 Session + 1 Event (or 2 Events): ₹11,000 profit + ₹3,500 travel
          hiddenMargin = 14500;
        } else {
          // 1 Event only: ₹10,000 profit + ₹3,500 travel
          hiddenMargin = 13500;
        }
      } else if (qualifiedSessions > 0) {
        if (qualifiedSessions === 1) {
          hiddenMargin = 5000;
        } else if (qualifiedSessions === 2) {
          hiddenMargin = 7000;
        } else {
          hiddenMargin = 8500;
        }
      } else {
        // Only non-photography items selected
        hiddenMargin = hasUnqualifiedEventService ? 13500 : 5000;
      }
    }

    return {
      total: baseSum + hiddenMargin,
      hasService: hasAnyService,
      activeSummary: summaryGroups,
    };
  }, [selectedMilestones, newbornThemes, sessions, events, keepsakes]);

  const complimentaryItems = useMemo(() => {
    if (!hasService) return [];
    const items: string[] = [];
    if (keepsakes.album > 0) {
      items.push(`${keepsakes.album * 2}× A4 Photo Frames (with Album)`);
      items.push(`${keepsakes.album}× Wall Calendar (with Album)`);
    }
    items.push("Digital Photo Gallery");
    return items;
  }, [hasService, keepsakes.album]);

  const handleSendQuote = () => {
    if (!hasService) return;

    const sections = activeSummary.map(
      (g) => `\n*${g.title.toUpperCase()}*\n${g.lines.map((l) => `- ${l}`).join("\n")}`,
    );

    if (complimentaryItems.length > 0) {
      sections.push(
        `\n*COMPLIMENTARY*\n${complimentaryItems.map((c) => `- ${c}`).join("\n")}`,
      );
    }

    const message = `Hello Cocoon by The Crafters, I would like a custom quote for:
Milestones: ${selectedMilestones.join(", ")}
${sections.join("\n")}

Estimated Total: ₹${total.toLocaleString("en-IN")}`;

    window.open(
      `https://wa.me/916282075839?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <section id="builder" className="bg-[#eef2ef]/65 py-24 sm:py-32">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-[#5f7367]">
            Design your milestones
          </span>
          <h2 className="mt-4 font-display text-4xl font-semibold text-[#2c3530] sm:text-5xl">
            Build your custom milestone package
          </h2>
          <p className="mt-4 text-[#2c3530]/70">
            Select one or multiple milestones and combine keepsakes into one seamless quote.
          </p>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-8">
            {/* Step 1: 5 Multi-Select Milestone Checkboxes */}
            <div className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 sm:p-8">
              <StepHeader n={1} title="Select your milestones" />
              <p className="mt-2 text-xs text-[#2c3530]/60">
                Choose one milestone or bundle multiple chapters together for automatic combo savings.
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
                {MILESTONE_ORDER.map((m) => {
                  const checked = selectedMilestones.includes(m);
                  return (
                    <label
                      key={m}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-semibold transition-all ${
                        checked
                          ? "border-[#3f5246] bg-[#3f5246] text-white shadow-sm"
                          : "border-[#3f5246]/20 bg-[#faf8f5] text-[#2c3530]/80 hover:border-[#3f5246]/45"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMilestone(m)}
                        className="h-4 w-4 shrink-0 rounded accent-[#c5b49b]"
                      />
                      <span className="truncate">{m}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {selectedMilestones.length === 0 && (
              <div className="rounded-3xl border border-dashed border-[#3f5246]/25 bg-white/80 p-8 text-center text-sm text-[#2c3530]/60">
                Tick at least one milestone above to configure photography, films, and keepsakes.
              </div>
            )}

            {/* Dynamic Milestone Blocks */}
            {selectedMilestones.map((m, idx) => {
              const stepNum = idx + 2;
              if (!isEventMilestone(m)) {
                const s = sessions[m];
                const isNewborn = m === "Newborn";
                return (
                  <div
                    key={m}
                    className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 sm:p-8"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <StepHeader
                        n={stepNum}
                        title={`${m} Session Coverage`}
                      />
                      <span className="rounded-full bg-[#eef2ef] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                        Session
                      </span>
                    </div>

                    {isNewborn && (
                      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#c5b49b]/35 bg-[#faf8f5] p-4">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#5f7367]">
                          Themes / Setups:
                        </span>
                        <div className="flex gap-2">
                          {([2, 3] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setNewbornThemes(t)}
                              className={`cursor-pointer rounded-xl px-4 py-1.5 text-xs font-semibold transition-all ${
                                newbornThemes === t
                                  ? "bg-[#3f5246] text-white shadow-sm"
                                  : "border border-[#3f5246]/20 bg-white text-[#2c3530]/75 hover:border-[#3f5246]/45"
                              }`}
                            >
                              {t} Themes
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                      <CounterItem
                        label="Photography"
                        sublabel={
                          isNewborn ? `${newbornThemes} Themes setup` : undefined
                        }
                        count={s.photo}
                        onCount={(count) =>
                          updateSession(m, { photo: Math.max(0, count) })
                        }
                      />
                      <CounterItem
                        label="Videography"
                        count={s.video}
                        onCount={(count) =>
                          updateSession(m, { video: Math.max(0, count) })
                        }
                      />
                      <CounterItem
                        label="Reel"
                        sublabel={
                          s.video > 0
                            ? "1 Vertical Highlight Reel"
                            : "Requires Videography"
                        }
                        count={s.reel}
                        disabled={s.video <= 0}
                        onCount={(count) =>
                          updateSession(m, { reel: Math.max(0, count) })
                        }
                      />
                    </div>
                  </div>
                );
              }

              // Event Milestone (Baptism / Holy Communion)
              const ev = events[m];
              const totalVideographers = ev.video + ev.candidVideo;
              return (
                <div
                  key={m}
                  className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 sm:p-8"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <StepHeader n={stepNum} title={`${m} Event Coverage`} />
                    <span className="rounded-full bg-[#c5b49b]/25 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#2c3530]">
                      Event
                    </span>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <CounterItem
                      label="Photography"
                      sublabel={
                        ev.prePostShoot
                          ? "Combined rate with Pre/Post shoot"
                          : undefined
                      }
                      count={ev.photo}
                      onCount={(count) =>
                        updateEvent(m, { photo: Math.max(0, count) })
                      }
                    />
                    <CounterItem
                      label="Videography"
                      count={ev.video}
                      onCount={(count) =>
                        updateEvent(m, { video: Math.max(0, count) })
                      }
                    />
                    <CounterItem
                      label="Candid Photography"
                      count={ev.candidPhoto}
                      onCount={(count) =>
                        updateEvent(m, { candidPhoto: Math.max(0, count) })
                      }
                    />
                    <CounterItem
                      label="Candid Videography"
                      count={ev.candidVideo}
                      onCount={(count) =>
                        updateEvent(m, { candidVideo: Math.max(0, count) })
                      }
                    />
                  </div>

                  {/* Pre/Post Event Shoot Toggle */}
                  <div className="mt-4">
                    <label
                      className={`flex cursor-pointer items-center justify-between gap-4 rounded-2xl border p-4 transition-all ${
                        ev.prePostShoot
                          ? "border-[#3f5246]/45 bg-[#eef2ef]/75"
                          : "border-[#3f5246]/12 bg-[#faf8f5]"
                      }`}
                    >
                      <div>
                        <div className="text-sm font-semibold text-[#2c3530]">
                          {getPrePostLabel(m)}
                        </div>
                        <div className="mt-0.5 text-xs text-[#2c3530]/60">
                          Dedicated portrait session before or after the ceremony
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        checked={ev.prePostShoot}
                        onChange={(e) =>
                          updateEvent(m, { prePostShoot: e.target.checked })
                        }
                        className="h-5 w-5 shrink-0 accent-[#3f5246]"
                      />
                    </label>
                  </div>

                  {/* Event Deliverables */}
                  <div className="mt-5 border-t border-[#3f5246]/10 pt-5">
                    <div className="text-xs font-semibold uppercase tracking-[0.16em] text-[#5f7367]">
                      {m} Films & Media Deliverables
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                      <CounterItem
                        label="3–5 Min Highlights Video"
                        sublabel={
                          totalVideographers >= 1
                            ? "Cinematic highlight edit"
                            : "Requires Videography"
                        }
                        count={ev.highlights}
                        disabled={totalVideographers < 1}
                        onCount={(count) =>
                          updateEvent(m, { highlights: Math.max(0, count) })
                        }
                      />
                      <CounterItem
                        label="Event Reels"
                        sublabel={
                          totalVideographers >= 1
                            ? "Short vertical edits"
                            : "Requires Videography"
                        }
                        count={ev.reels}
                        disabled={totalVideographers < 1}
                        onCount={(count) =>
                          updateEvent(m, { reels: Math.max(0, count) })
                        }
                      />
                      <CounterItem
                        label="Full Photos in USB"
                        count={ev.usb}
                        onCount={(count) =>
                          updateEvent(m, { usb: Math.max(0, count) })
                        }
                      />
                      <CounterItem
                        label="Full-Length Video"
                        sublabel={
                          totalVideographers >= 2
                            ? "Unlocked with 2+ videographers"
                            : "Requires 2+ videographers"
                        }
                        count={ev.fullVideo}
                        disabled={totalVideographers < 2}
                        onCount={(count) =>
                          updateEvent(m, { fullVideo: Math.max(0, count) })
                        }
                      />
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Shared Keepsakes & Combined Album */}
            <div className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StepHeader
                  n={selectedMilestones.length + 2}
                  title="Shared Keepsakes & Combined Album"
                />
                {selectedMilestones.length > 1 && (
                  <span className="rounded-full bg-[#c5b49b]/30 px-3 py-1 text-[11px] font-semibold text-[#2c3530]">
                    Combines all selected milestones
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs text-[#2c3530]/60">
                18×12 60-Page Premium Album combines photos from all selected milestones into 1 heirloom album (includes 2 A4 Photo Frames + 1 Wall Calendar).
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                <CounterItem
                  label="18×12 60-Page Album"
                  sublabel="Includes 2 A4 Frames + 1 Calendar"
                  count={keepsakes.album}
                  onCount={(count) =>
                    setKeepsakes((k) => ({ ...k, album: Math.max(0, count) }))
                  }
                />
                <CounterItem
                  label="Mini Book"
                  count={keepsakes.miniBook}
                  onCount={(count) =>
                    setKeepsakes((k) => ({ ...k, miniBook: Math.max(0, count) }))
                  }
                />
                <CounterItem
                  label="Photo Frame"
                  count={keepsakes.frame}
                  onCount={(count) =>
                    setKeepsakes((k) => ({ ...k, frame: Math.max(0, count) }))
                  }
                />
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Summary */}
          <div className="lg:col-span-4">
            <div className="sticky top-24 space-y-6">
              <div className="rounded-3xl border border-[#3f5246]/12 bg-white p-6 shadow-sm">
                <h3 className="border-b border-[#3f5246]/10 pb-3 font-display text-lg font-semibold text-[#2c3530]">
                  Your Custom Package
                </h3>

                {!hasService ? (
                  <p className="mt-4 text-sm italic text-[#2c3530]/55">
                    No services selected yet. Toggle photography, films, or keepsakes on the left to build your package.
                  </p>
                ) : (
                  <div className="mt-4 space-y-5">
                    {activeSummary.map((group) => (
                      <div key={group.title}>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5f7367]">
                          {group.title}
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {group.lines.map((line, i) => (
                            <li
                              key={i}
                              className="flex gap-2 text-sm leading-relaxed text-[#2c3530]/80"
                            >
                              <span className="text-[#3f5246]">◆</span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}

                    {complimentaryItems.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5f7367]">
                          COMPLIMENTARY
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {complimentaryItems.map((item, i) => (
                            <li
                              key={i}
                              className="flex gap-2 text-sm leading-relaxed text-[#3f5246]"
                            >
                              <span>◆</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {showMaternityNewbornNote && (
                      <p className="rounded-2xl border border-[#c5b49b]/35 bg-[#faf8f5] px-3.5 py-2.5 text-xs leading-relaxed text-[#2c3530]/75">
                        Maternity studio/outstation travel &amp; Newborn prop rentals billed at actuals.
                      </p>
                    )}

                    <div className="border-t border-[#3f5246]/10 pt-4">
                      {isQuoteCalculated ? (
                        <div className="flex items-baseline justify-between">
                          <span className="text-sm font-semibold text-[#2c3530]/75">
                            Total:
                          </span>
                          <span className="font-display text-2xl font-bold text-[#3f5246] sm:text-3xl">
                            ₹{total.toLocaleString("en-IN")}
                          </span>
                        </div>
                      ) : (
                        <div className="py-1 text-center text-sm italic text-[#2c3530]/50">
                          Pending Quote
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Quote Bar */}
        <div className="sticky bottom-4 z-30 mt-10">
          <div className="mx-auto flex flex-col items-center justify-between gap-4 rounded-3xl border border-[#3f5246]/15 bg-white/95 p-6 shadow-2xl shadow-[#3f5246]/10 backdrop-blur-md sm:flex-row sm:p-7">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5f7367]">
                Estimated custom investment
              </div>
              <div className="mt-1">
                {hasService ? (
                  isQuoteCalculated ? (
                    <div className="font-display text-3xl font-semibold text-[#3f5246] sm:text-4xl">
                      ₹{total.toLocaleString("en-IN")}
                    </div>
                  ) : (
                    <span className="text-sm italic text-[#2c3530]/60">
                      Click &quot;Get Quote&quot; to reveal estimated rate
                    </span>
                  )
                ) : (
                  <span className="text-sm text-[#2c3530]/55">
                    Select at least one service
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!isQuoteCalculated) {
                  setIsQuoteCalculated(true);
                } else {
                  handleSendQuote();
                }
              }}
              disabled={!hasService}
              className={`rounded-2xl px-7 py-4 text-sm font-semibold transition-transform hover:scale-[1.02] ${
                hasService
                  ? "cursor-pointer bg-[#3f5246] text-white shadow-md"
                  : "cursor-not-allowed border border-[#2c3530]/15 text-[#2c3530]/40"
              }`}
            >
              {isQuoteCalculated ? "Send my quote →" : "Get Quote"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function StepHeader({ n, title }: { n: number; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#3f5246] font-display text-sm font-semibold text-white">
        {n}
      </span>
      <h3 className="font-display text-lg font-semibold text-[#2c3530]">
        {title}
      </h3>
    </div>
  );
}

function CounterItem({
  label,
  sublabel,
  count,
  onCount,
  disabled = false,
}: {
  label: string;
  sublabel?: string;
  count: number;
  onCount: (n: number) => void;
  disabled?: boolean;
}) {
  const active = count > 0 && !disabled;
  return (
    <div
      className={`rounded-2xl border p-4 transition-all ${
        disabled
          ? "border-[#2c3530]/10 bg-[#faf8f5] opacity-60"
          : active
            ? "border-[#3f5246]/45 bg-[#eef2ef]/80"
            : "border-[#3f5246]/12 bg-white"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-[#2c3530]">
            {label}
          </div>
          {sublabel && (
            <div className="mt-0.5 truncate text-[11px] text-[#5f7367]">
              {sublabel}
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1 rounded-full border border-[#3f5246]/20 bg-white p-1">
          <button
            type="button"
            aria-label={`decrement ${label}`}
            disabled={disabled || count <= 0}
            onClick={() => onCount(count - 1)}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#3f5246] transition-colors hover:bg-[#eef2ef] disabled:cursor-not-allowed disabled:opacity-40"
          >
            −
          </button>
          <span className="w-5 text-center text-sm font-semibold text-[#2c3530]">
            {count}
          </span>
          <button
            type="button"
            aria-label={`increment ${label}`}
            disabled={disabled}
            onClick={() => onCount(count + 1)}
            className="grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-[#3f5246] text-white transition-transform hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40"
          >
            +
          </button>
        </div>
      </div>
    </div>
  );
}
