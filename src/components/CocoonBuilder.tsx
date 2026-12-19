import { useEffect, useMemo, useRef, useState } from "react";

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
}

interface SharedDeliverablesState {
  album: number;
}

interface AddOnsState {
  extraFrame: number;
  miniBook: number;
  wallCalendar: number;
  usb: number;
  fullVideo: number;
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
  },
  deliverables: {
    album: 10000,
  },
  addons: {
    extraFrame: 600,
    miniBook: 500,
    wallCalendar: 500,
    usb: 1400,
    fullVideo: 2500,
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

  const [sharedDeliverables, setSharedDeliverables] =
    useState<SharedDeliverablesState>({
      album: 0,
    });

  const [addons, setAddons] = useState<AddOnsState>({
    extraFrame: 0,
    miniBook: 0,
    wallCalendar: 0,
    usb: 0,
    fullVideo: 0,
  });

  const [isQuoteCalculated, setIsQuoteCalculated] = useState(false);
  const [hasCalculatedOnce, setHasCalculatedOnce] = useState(false);
  const [isCalculatorInView, setIsCalculatorInView] = useState(false);
  const calculatorRef = useRef<HTMLElement>(null);

  const handleClearAll = () => {
    setNewbornThemes(2);
    setSessions({
      Maternity: createInitialSession(),
      Newborn: createInitialSession(),
      Birthday: createInitialSession(),
    });
    setEvents({
      Baptism: createInitialEvent(),
      "Holy Communion": createInitialEvent(),
    });
    setSharedDeliverables({ album: 0 });
    setAddons({
      extraFrame: 0,
      miniBook: 0,
      wallCalendar: 0,
      usb: 0,
      fullVideo: 0,
    });
    setIsQuoteCalculated(false);
  };

  useEffect(() => {
    const el = calculatorRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsCalculatorInView(entry.isIntersecting);
      },
      { threshold: 0, rootMargin: "-72px 0px -80px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const hasSelectedEvent =
    selectedMilestones.includes("Baptism") ||
    selectedMilestones.includes("Holy Communion");

  const hasTwoPlusEventVideographers = useMemo(() => {
    return (["Baptism", "Holy Communion"] as const).some((m) => {
      if (!selectedMilestones.includes(m)) return false;
      const ev = events[m];
      return ev.video + ev.candidVideo >= 2;
    });
  }, [selectedMilestones, events]);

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
      return { ...prev, [m]: next };
    });
  };

  // Reset event-only paid add-ons when gating conditions are no longer met
  useEffect(() => {
    setAddons((prev) => {
      let changed = false;
      const next = { ...prev };
      if (!hasSelectedEvent && next.usb > 0) {
        next.usb = 0;
        changed = true;
      }
      if (!hasTwoPlusEventVideographers && next.fullVideo > 0) {
        next.fullVideo = 0;
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [hasSelectedEvent, hasTwoPlusEventVideographers]);

  useEffect(() => {
    setIsQuoteCalculated(false);
  }, [
    selectedMilestones,
    newbornThemes,
    sessions,
    events,
    sharedDeliverables,
    addons,
  ]);

  const showMaternityNewbornNote =
    selectedMilestones.includes("Maternity") ||
    selectedMilestones.includes("Newborn");

  const {
    total,
    hasService,
    selectedItemCount,
    coverageGroups,
    deliverableLines,
    addonLines,
    complimentaryLines,
  } = useMemo(() => {
    let baseSum = 0;
    let hasAnyService = false;
    let itemCount = 0;
    let qualifiedSessions = 0;
    let qualifiedEvents = 0;
    let hasUnqualifiedEventService = false;

    const covGroups: { title: string; lines: string[] }[] = [];
    const delivLines: string[] = [];

    for (const m of selectedMilestones) {
      if (!isEventMilestone(m)) {
        const s = sessions[m];
        const lines: string[] = [];

        if (s.photo > 0) {
          hasAnyService = true;
          itemCount += s.photo;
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
          itemCount += s.video;
          baseSum += s.video * RATES.session.video;
          lines.push(`${s.video}× Videography`);
        }

        if (s.video > 0 && s.reel > 0) {
          hasAnyService = true;
          itemCount += s.reel;
          baseSum += s.reel * RATES.session.reel;
          delivLines.push(`${s.reel}× ${m} Social Reel`);
        }

        if (lines.length > 0) {
          covGroups.push({ title: m, lines });
        }
      } else {
        const ev = events[m];
        const lines: string[] = [];
        const hasPhotoInEvent = ev.photo > 0 || ev.candidPhoto > 0;
        const totalVideographers = ev.video + ev.candidVideo;
        let eventHadAny = false;

        if (ev.photo > 0) {
          eventHadAny = true;
          itemCount += ev.photo;
          const photoRate = ev.prePostShoot
            ? RATES.event.photoWithPrePost
            : RATES.event.photoBase;
          baseSum += ev.photo * photoRate;
          lines.push(`${ev.photo}× Photography`);
        }

        if (ev.video > 0) {
          eventHadAny = true;
          itemCount += ev.video;
          baseSum += ev.video * RATES.event.video;
          lines.push(`${ev.video}× Videography`);
        }

        if (ev.candidPhoto > 0) {
          eventHadAny = true;
          itemCount += ev.candidPhoto;
          baseSum += ev.candidPhoto * RATES.event.candidPhoto;
          lines.push(`${ev.candidPhoto}× Candid Photography`);
        }

        if (ev.candidVideo > 0) {
          eventHadAny = true;
          itemCount += ev.candidVideo;
          baseSum += ev.candidVideo * RATES.event.candidVideo;
          lines.push(`${ev.candidVideo}× Candid Videography`);
        }

        if (ev.prePostShoot) {
          eventHadAny = true;
          itemCount += 1;
          baseSum += RATES.event.prePostShoot;
          lines.push(`1× ${getPrePostLabel(m)}`);
        }

        if (totalVideographers >= 1 && ev.highlights > 0) {
          eventHadAny = true;
          itemCount += ev.highlights;
          baseSum += ev.highlights * RATES.event.highlights;
          delivLines.push(`${ev.highlights}× ${m} 3–5 Min Highlights Video`);
        }

        if (totalVideographers >= 1 && ev.reels > 0) {
          eventHadAny = true;
          itemCount += ev.reels;
          baseSum += ev.reels * RATES.event.reel;
          delivLines.push(`${ev.reels}× ${m} Event Reels`);
        }

        if (lines.length > 0) {
          covGroups.push({ title: m, lines });
        }

        if (eventHadAny) {
          hasAnyService = true;
          if (hasPhotoInEvent) {
            qualifiedEvents += 1;
          } else {
            hasUnqualifiedEventService = true;
          }
        }
      }
    }

    if (sharedDeliverables.album > 0) {
      hasAnyService = true;
      itemCount += sharedDeliverables.album;
      baseSum += sharedDeliverables.album * RATES.deliverables.album;
      delivLines.push(
        `${sharedDeliverables.album}× 18×12 60-Page Premium Album${
          selectedMilestones.length > 1 ? " (Combined)" : ""
        }`,
      );
    }

    // Paid Add-Ons (default 0)
    const addLines: string[] = [];
    if (addons.extraFrame > 0) {
      hasAnyService = true;
      itemCount += addons.extraFrame;
      baseSum += addons.extraFrame * RATES.addons.extraFrame;
      addLines.push(`${addons.extraFrame}× Extra Photo Frame`);
    }
    if (addons.miniBook > 0) {
      hasAnyService = true;
      itemCount += addons.miniBook;
      baseSum += addons.miniBook * RATES.addons.miniBook;
      addLines.push(`${addons.miniBook}× Mini Book`);
    }
    if (addons.wallCalendar > 0) {
      hasAnyService = true;
      itemCount += addons.wallCalendar;
      baseSum += addons.wallCalendar * RATES.addons.wallCalendar;
      addLines.push(`${addons.wallCalendar}× Wall Calendar`);
    }
    if (hasSelectedEvent && addons.usb > 0) {
      hasAnyService = true;
      itemCount += addons.usb;
      baseSum += addons.usb * RATES.addons.usb;
      addLines.push(`${addons.usb}× Full Photos in USB`);
    }
    if (hasTwoPlusEventVideographers && addons.fullVideo > 0) {
      hasAnyService = true;
      itemCount += addons.fullVideo;
      baseSum += addons.fullVideo * RATES.addons.fullVideo;
      addLines.push(`${addons.fullVideo}× Full-Length Traditional Video`);
    }

    // Complimentary rules:
    // - Photography booking (>= 1 Photography): 1x Photo Frame
    // - Album booking (>= 1 Premium Album): 1x Mini Book + 1x Wall Calendar (no extra A4 frames)
    const hasPhotographyService = qualifiedSessions + qualifiedEvents > 0;
    const compLines: string[] = [];
    if (hasPhotographyService) {
      compLines.push("1× Photo Frame");
    }
    if (sharedDeliverables.album > 0) {
      compLines.push("1× Mini Book", "1× Wall Calendar");
    }

    // Progressive Hidden Margin Cap (Max ₹15,000 ceiling)
    let hiddenMargin = 0;
    if (hasAnyService) {
      const totalQualified = qualifiedSessions + qualifiedEvents;
      if (qualifiedEvents > 0) {
        if (totalQualified >= 3) {
          hiddenMargin = 15000;
        } else if (totalQualified === 2) {
          hiddenMargin = 14500;
        } else {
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
        hiddenMargin = hasUnqualifiedEventService ? 13500 : 5000;
      }
    }

    return {
      total: baseSum + hiddenMargin,
      hasService: hasAnyService,
      selectedItemCount: itemCount,
      coverageGroups: covGroups,
      deliverableLines: delivLines,
      addonLines: addLines,
      complimentaryLines: compLines,
    };
  }, [
    selectedMilestones,
    newbornThemes,
    sessions,
    events,
    sharedDeliverables,
    addons,
    hasSelectedEvent,
    hasTwoPlusEventVideographers,
  ]);

  const handleSendQuote = () => {
    if (!hasService) return;

    const sections: string[] = [];

    if (coverageGroups.length > 0) {
      sections.push("\n*MILESTONE COVERAGE*");
      coverageGroups.forEach((g) => {
        sections.push(`_${g.title}_`);
        g.lines.forEach((l) => sections.push(`- ${l}`));
      });
    }

    if (deliverableLines.length > 0) {
      sections.push(
        `\n*DELIVERABLES*\n${deliverableLines.map((l) => `- ${l}`).join("\n")}`,
      );
    }

    if (addonLines.length > 0) {
      sections.push(
        `\n*ADD-ONS*\n${addonLines.map((l) => `- ${l}`).join("\n")}`,
      );
    }

    if (complimentaryLines.length > 0) {
      sections.push(
        `\n*COMPLIMENTARY*\n${complimentaryLines.map((c) => `- ${c}`).join("\n")}`,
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

  const sessionDeliverablesSelected = selectedMilestones.filter(
    (m): m is "Maternity" | "Newborn" | "Birthday" => !isEventMilestone(m),
  );
  const eventDeliverablesSelected = selectedMilestones.filter(
    (m): m is "Baptism" | "Holy Communion" => isEventMilestone(m),
  );

  const hasSelectedMilestone = selectedMilestones.length > 0;
  const showMobileStickyBar = hasSelectedMilestone && isCalculatorInView;
  const quoteCtaLabel = hasCalculatedOnce
    ? "Get Updated Quote →"
    : "Get Quote →";
  const itemCountLabel = `${selectedItemCount} ${
    selectedItemCount === 1 ? "item" : "items"
  } selected`;

  const handleRevealQuote = () => {
    if (!hasService) return;
    setIsQuoteCalculated(true);
    setHasCalculatedOnce(true);
  };

  return (
    <section
      id="builder"
      ref={calculatorRef}
      className="bg-[#eef2ef]/65 py-16 sm:py-24 lg:py-32"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-[#5f7367]">
            Design your milestones
          </span>
          <h2 className="mt-3 font-display text-3xl font-semibold text-[#2c3530] sm:mt-4 sm:text-4xl lg:text-5xl">
            Build your custom milestone package
          </h2>
          <p className="mt-3 text-sm text-[#2c3530]/70 sm:mt-4 sm:text-base">
            Select one or multiple milestones and combine films, albums, and add-ons into one seamless quote.
          </p>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:mt-14 sm:gap-8 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-3 sm:space-y-6 lg:col-span-8">
            {/* Step 1: 5 Multi-Select Milestone Checkboxes */}
            <div className="rounded-2xl border border-[#3f5246]/12 bg-white p-4 sm:rounded-3xl sm:p-8">
              <StepHeader n={1} title="Select your milestones" />
              <p className="mt-2 text-xs text-[#2c3530]/60">
                Choose one milestone or bundle multiple chapters together for automatic combo savings.
              </p>
              <div className="mt-4 flex flex-wrap gap-2 sm:mt-5 sm:gap-3">
                {MILESTONE_ORDER.map((m) => {
                  const checked = selectedMilestones.includes(m);
                  return (
                    <label
                      key={m}
                      className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-all sm:gap-2.5 sm:rounded-2xl sm:px-4 sm:py-3 sm:text-sm ${
                        checked
                          ? "border-[#3f5246] bg-[#3f5246] text-white shadow-sm"
                          : "border-[#3f5246]/20 bg-[#faf8f5] text-[#2c3530]/85 hover:border-[#3f5246]/45"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleMilestone(m)}
                        className="h-4 w-4 shrink-0 rounded accent-[#c5b49b]"
                      />
                      <span>{m}</span>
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

            {/* Dynamic Milestone Coverage Blocks */}
            {selectedMilestones.map((m, idx) => {
              const stepNum = idx + 2;
              if (!isEventMilestone(m)) {
                const s = sessions[m];
                const isNewborn = m === "Newborn";
                return (
                  <div
                    key={m}
                    className="rounded-2xl border border-[#3f5246]/12 bg-white p-4 sm:rounded-3xl sm:p-8"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <StepHeader n={stepNum} title={`${m} Session Coverage`} />
                      <span className="rounded-full bg-[#eef2ef] px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#5f7367]">
                        Session
                      </span>
                    </div>

                    {isNewborn && (
                      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-2xl border border-[#c5b49b]/35 bg-[#faf8f5] p-4">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[#5f7367]">
                          Themes / Setups:
                        </span>
                        <div className="flex flex-wrap gap-2">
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
                          isNewborn
                            ? `${newbornThemes} Themes setup (1× Photo Frame complimentary)`
                            : "Includes 1× complimentary Photo Frame"
                        }
                        count={s.photo}
                        onCount={(count) =>
                          updateSession(m, { photo: Math.max(0, count) })
                        }
                      />
                      <CounterItem
                        label="Videography"
                        sublabel="Unlocks Social Reel in Deliverables"
                        count={s.video}
                        onCount={(count) =>
                          updateSession(m, { video: Math.max(0, count) })
                        }
                      />
                    </div>
                  </div>
                );
              }

              // Event Milestone (Baptism / Holy Communion)
              const ev = events[m];
              return (
                <div
                  key={m}
                  className="rounded-2xl border border-[#3f5246]/12 bg-white p-4 sm:rounded-3xl sm:p-8"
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
                          : "Includes 1× complimentary Photo Frame"
                      }
                      count={ev.photo}
                      onCount={(count) =>
                        updateEvent(m, { photo: Math.max(0, count) })
                      }
                    />
                    <CounterItem
                      label="Videography"
                      sublabel="Unlocks Highlights & Event Reels"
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
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-4 rounded-2xl border p-4 transition-all ${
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
                </div>
              );
            })}

            {/* Deliverables Section */}
            <div className="rounded-2xl border border-[#3f5246]/12 bg-white p-4 sm:rounded-3xl sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StepHeader
                  n={selectedMilestones.length + 2}
                  title="Deliverables"
                />
                {selectedMilestones.length > 1 && (
                  <span className="rounded-full bg-[#c5b49b]/30 px-3 py-1 text-[11px] font-semibold text-[#2c3530]">
                    Album combines all selected milestones
                  </span>
                )}
              </div>
              <p className="mt-2 text-xs text-[#2c3530]/60">
                Select films, reels, and heirloom album deliverables for your chosen milestones.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {sessionDeliverablesSelected.map((m) => {
                  const s = sessions[m];
                  return (
                    <CounterItem
                      key={`${m}-reel`}
                      label={`${m} Social Reel`}
                      sublabel={
                        s.video > 0
                          ? "1 Vertical Highlight Reel"
                          : `Requires ${m} Videography`
                      }
                      count={s.reel}
                      disabled={s.video <= 0}
                      onCount={(count) =>
                        updateSession(m, { reel: Math.max(0, count) })
                      }
                    />
                  );
                })}

                {eventDeliverablesSelected.map((m) => {
                  const ev = events[m];
                  const totalVideographers = ev.video + ev.candidVideo;
                  return (
                    <div key={`${m}-deliv`} className="contents">
                      <CounterItem
                        label={`${m} 3–5 Min Highlights Video`}
                        sublabel={
                          totalVideographers >= 1
                            ? "Cinematic highlight edit"
                            : `Requires ${m} Videography`
                        }
                        count={ev.highlights}
                        disabled={totalVideographers < 1}
                        onCount={(count) =>
                          updateEvent(m, { highlights: Math.max(0, count) })
                        }
                      />
                      <CounterItem
                        label={`${m} Event Reels`}
                        sublabel={
                          totalVideographers >= 1
                            ? "Short vertical edits"
                            : `Requires ${m} Videography`
                        }
                        count={ev.reels}
                        disabled={totalVideographers < 1}
                        onCount={(count) =>
                          updateEvent(m, { reels: Math.max(0, count) })
                        }
                      />
                    </div>
                  );
                })}

                <CounterItem
                  label="18×12 60-Page Premium Album"
                  sublabel={
                    selectedMilestones.length > 1
                      ? "Combines photos from all selected milestones · Includes complimentary 1× Mini Book & 1× Wall Calendar"
                      : "Includes complimentary 1× Mini Book & 1× Wall Calendar"
                  }
                  count={sharedDeliverables.album}
                  onCount={(count) =>
                    setSharedDeliverables({ album: Math.max(0, count) })
                  }
                />
              </div>
            </div>

            {/* Paid Add-Ons Section */}
            <div className="rounded-2xl border border-[#3f5246]/12 bg-white p-4 sm:rounded-3xl sm:p-8">
              <StepHeader
                n={selectedMilestones.length + 3}
                title="Paid Add-Ons"
              />
              <p className="mt-2 text-xs text-[#2c3530]/60">
                Optional physical prints and extra media — all default to 0 and are charged only if added.
              </p>

              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <CounterItem
                  label="Extra Photo Frame"
                  sublabel="Additional framed print"
                  count={addons.extraFrame}
                  onCount={(count) =>
                    setAddons((a) => ({ ...a, extraFrame: Math.max(0, count) }))
                  }
                />
                <CounterItem
                  label="Mini Book"
                  sublabel="Compact keepsake copy"
                  count={addons.miniBook}
                  onCount={(count) =>
                    setAddons((a) => ({ ...a, miniBook: Math.max(0, count) }))
                  }
                />
                <CounterItem
                  label="Wall Calendar"
                  sublabel="Custom printed family calendar"
                  count={addons.wallCalendar}
                  onCount={(count) =>
                    setAddons((a) => ({
                      ...a,
                      wallCalendar: Math.max(0, count),
                    }))
                  }
                />
                {hasSelectedEvent && (
                  <CounterItem
                    label="Full Photos in USB"
                    sublabel="Complete high-resolution ceremony gallery"
                    count={addons.usb}
                    onCount={(count) =>
                      setAddons((a) => ({ ...a, usb: Math.max(0, count) }))
                    }
                  />
                )}
                {hasSelectedEvent && (
                  <CounterItem
                    label="Full-Length Traditional Video"
                    sublabel={
                      hasTwoPlusEventVideographers
                        ? "Unlocked with 2+ event videographers"
                        : "Requires 2+ videographers on Baptism or Holy Communion"
                    }
                    count={addons.fullVideo}
                    disabled={!hasTwoPlusEventVideographers}
                    onCount={(count) =>
                      setAddons((a) => ({
                        ...a,
                        fullVideo: Math.max(0, count),
                      }))
                    }
                  />
                )}
              </div>
            </div>
          </div>

          {/* Right Column: Sticky Summary */}
          <div id="cocoon-summary-card" className="scroll-mt-24 lg:col-span-4">
            <div className="sticky top-24 space-y-6">
              <div className="rounded-2xl border border-[#3f5246]/12 bg-white p-4 shadow-sm sm:rounded-3xl sm:p-6">
                <div className="flex items-center justify-between gap-3 border-b border-[#3f5246]/10 pb-2.5">
                  <div>
                    <h3 className="font-display text-lg font-semibold text-[#2c3530]">
                      Your Custom Package
                    </h3>
                    <p className="mt-0.5 text-xs font-medium text-[#5f7367]">
                      {itemCountLabel}
                    </p>
                  </div>
                  {hasService && (
                    <button
                      type="button"
                      onClick={handleClearAll}
                      className="inline-flex min-h-[40px] shrink-0 cursor-pointer items-center justify-center rounded-lg px-2 text-xs font-medium text-[#5f7367] underline decoration-[#5f7367]/30 underline-offset-4 transition-colors hover:text-[#3f5246] hover:decoration-[#3f5246]"
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {!hasService ? (
                  <p className="mt-4 text-sm italic text-[#2c3530]/55">
                    No services selected yet. Toggle photography, films, or add-ons on the left to build your package.
                  </p>
                ) : (
                  <div className="mt-4 space-y-5">
                    {coverageGroups.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5f7367]">
                          Milestone Coverage
                        </h4>
                        <div className="mt-2 space-y-3">
                          {coverageGroups.map((group) => (
                            <div key={group.title}>
                              <div className="text-xs font-semibold text-[#2c3530]">
                                {group.title}
                              </div>
                              <ul className="mt-1 space-y-1">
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
                        </div>
                      </div>
                    )}

                    {deliverableLines.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5f7367]">
                          DELIVERABLES
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {deliverableLines.map((line, i) => (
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
                    )}

                    {addonLines.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5f7367]">
                          ADD-ONS
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {addonLines.map((line, i) => (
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
                    )}

                    {complimentaryLines.length > 0 && (
                      <div>
                        <h4 className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#5f7367]">
                          COMPLIMENTARY
                        </h4>
                        <ul className="mt-2 space-y-1.5">
                          {complimentaryLines.map((item, i) => (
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
                        <div className="space-y-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-semibold text-[#2c3530]/75">
                              Total Quote:
                            </span>
                            <span className="font-display text-2xl font-bold text-[#3f5246] sm:text-3xl">
                              ₹{total.toLocaleString("en-IN")}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={handleSendQuote}
                            className="w-full cursor-pointer rounded-2xl bg-[#3f5246] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.01]"
                          >
                            Book / Enquire on WhatsApp →
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={handleRevealQuote}
                          className="w-full cursor-pointer rounded-2xl bg-[#3f5246] px-5 py-3 text-sm font-semibold text-white shadow-sm transition-transform hover:scale-[1.01]"
                        >
                          {quoteCtaLabel}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Desktop Sticky Bottom Quote Bar */}
        <div className="sticky bottom-4 z-30 mt-10 hidden lg:block">
          <div className="mx-auto flex flex-col items-center justify-between gap-4 rounded-3xl border border-[#3f5246]/15 bg-white/95 p-6 shadow-2xl shadow-[#3f5246]/10 backdrop-blur-md sm:flex-row sm:p-7">
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#5f7367]">
                {isQuoteCalculated
                  ? "Total Quote"
                  : `Your Custom Package · ${itemCountLabel}`}
              </div>
              <div className="mt-1">
                {hasService ? (
                  isQuoteCalculated ? (
                    <div className="font-display text-3xl font-semibold text-[#3f5246] sm:text-4xl">
                      ₹{total.toLocaleString("en-IN")}
                    </div>
                  ) : (
                    <span className="text-sm italic text-[#2c3530]/60">
                      Click &quot;{quoteCtaLabel.replace(" →", "")}&quot; to reveal your custom total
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
                  handleRevealQuote();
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
              {isQuoteCalculated ? "Book / Enquire on WhatsApp →" : quoteCtaLabel}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Compact Fixed Sticky Bottom Quote Bar (scoped to active calculator viewport + selected milestone) */}
      <div
        aria-hidden={!showMobileStickyBar}
        className={`fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-black/10 bg-[#faf8f5]/95 px-4 py-3 shadow-[0_-8px_24px_rgba(44,53,48,0.08)] backdrop-blur-md transition-all duration-300 ease-out lg:hidden ${
          showMobileStickyBar
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-full opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={() =>
            document
              .getElementById("cocoon-summary-card")
              ?.scrollIntoView({ behavior: "smooth" })
          }
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          {hasService && isQuoteCalculated ? (
            <>
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5f7367]">
                Total Quote · View Summary ↑
              </div>
              <div className="font-display text-lg font-bold text-[#3f5246]">
                ₹{total.toLocaleString("en-IN")}
              </div>
            </>
          ) : (
            <>
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#5f7367]">
                Your Custom Package
              </div>
              <div className="text-sm font-semibold text-[#2c3530]">
                {itemCountLabel}
              </div>
            </>
          )}
        </button>
        <button
          type="button"
          disabled={!hasService}
          onClick={() => {
            if (!hasService) return;
            if (!isQuoteCalculated) {
              handleRevealQuote();
            } else {
              handleSendQuote();
            }
          }}
          className={`shrink-0 rounded-xl px-4 py-2.5 text-xs font-semibold transition-all ${
            hasService
              ? "cursor-pointer bg-[#3f5246] text-white shadow-sm"
              : "cursor-not-allowed bg-[#3f5246]/35 text-white/80"
          }`}
        >
          {isQuoteCalculated ? "Book / Enquire on WhatsApp →" : quoteCtaLabel}
        </button>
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
      className={`rounded-2xl border p-3 transition-all sm:p-4 ${
        disabled
          ? "border-[#2c3530]/10 bg-[#faf8f5] opacity-60"
          : active
            ? "border-[#3f5246]/45 bg-[#eef2ef]/80"
            : "border-[#3f5246]/12 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 basis-44">
          <div className="text-sm leading-snug font-semibold text-[#2c3530]">
            {label}
          </div>
          {sublabel && (
            <div className="mt-1 text-xs leading-snug text-[#5f7367]">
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
          <span className="w-6 text-center text-sm font-semibold text-[#2c3530]">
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
