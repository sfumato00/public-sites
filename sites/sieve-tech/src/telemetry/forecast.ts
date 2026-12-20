import type {
  AgentCommerceTelemetry,
  ForecastMilestoneSpec,
  ForecastReport,
  MilestoneProjection,
} from "./schema.ts";

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function addUtcDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  if (!y || !m || !d) throw new Error(`invalid ISO date: ${isoDate}`);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Calibrates conservative P50 and P85 calendar-day PR delivery velocities from
 * historical git throughput, explicitly guarding against extrapolating short
 * sprint bursts across multi-week schedules.
 */
export function calibrateVelocity(telemetry: AgentCommerceTelemetry): {
  p50: number;
  p85: number;
} {
  const g = telemetry.git;
  const activeRatio = Math.max(0.15, Math.min(1, g.active_day_ratio));
  const prMedianActive = Math.max(1, g.pr_daily_distribution.median || g.all_time_prs_per_active_day);
  const prP25Active = Math.max(1, g.pr_daily_distribution.p25 || prMedianActive * 0.5);

  const steadyStateFromMedian = activeRatio * prMedianActive;
  const allTimePrRate = Math.max(0.5, g.all_time_prs_per_cal_day);
  const rolling30PrRate = g.rolling_30d.prs > 0 ? g.rolling_30d.prs / 30 : allTimePrRate * 0.6;

  // P50: bounded below all-time rate and median-adjusted steady-state pace (never inflated by 7d sprint spikes)
  const p50 = Math.max(0.5, round2(Math.min(allTimePrRate, steadyStateFromMedian)));

  // P85: conservative lower-quartile pacing, strictly <= 0.75 * P50
  const steadyStateFromP25 = activeRatio * prP25Active;
  const conservativeCandidate = Math.min(rolling30PrRate, steadyStateFromP25, p50 * 0.75);
  const p85 = Math.max(0.35, round2(Math.min(p50, conservativeCandidate)));

  return { p50, p85 };
}

/**
 * Synthesizes critical-path P50 / P85 projections for ordered milestones M1..Mn.
 *
 * Key anti-distortion invariant:
 *   duration(Mi) = max(ceil(engineeringPrs / velocityPrsPerCalDay), externalFloorDays)
 *
 * Even if coding-agent throughput were infinitely fast, exogenous supply-chain,
 * contract, legal, or soak-window floors are NEVER compressed.
 */
export function computeForecast(
  telemetry: AgentCommerceTelemetry,
  specs: ForecastMilestoneSpec[],
): ForecastReport {
  const { p50: velP50, p85: velP85 } = calibrateVelocity(telemetry);
  const anchor = telemetry.snapshot_date;
  const byId = new Map<string, MilestoneProjection>();
  const projections: MilestoneProjection[] = [];

  for (const spec of specs) {
    let startDayP50 = 0;
    let startDayP85 = 0;
    for (const dep of spec.depends_on) {
      const parent = byId.get(dep);
      if (!parent) {
        throw new Error(`milestone ${spec.id} references unknown or unordered dependency ${dep}`);
      }
      if (parent.end_day_p50 > startDayP50) startDayP50 = parent.end_day_p50;
      if (parent.end_day_p85 > startDayP85) startDayP85 = parent.end_day_p85;
    }

    const engDaysP50 = Math.max(1, Math.ceil(spec.engineering_prs_p50 / velP50));
    const engDaysP85 = Math.max(engDaysP50, Math.ceil(spec.engineering_prs_p85 / velP85));

    const durP50 = Math.max(engDaysP50, spec.external_floor_days_p50);
    const durP85 = Math.max(durP50, engDaysP85, spec.external_floor_days_p85);

    const endDayP50 = startDayP50 + durP50;
    const endDayP85 = Math.max(endDayP50, startDayP85 + durP85);

    const proj: MilestoneProjection = {
      id: spec.id,
      code: spec.code,
      title: spec.title,
      scope: spec.scope,
      depends_on: [...spec.depends_on],
      engineering_prs_p50: spec.engineering_prs_p50,
      engineering_prs_p85: spec.engineering_prs_p85,
      external_floor_days_p50: spec.external_floor_days_p50,
      external_floor_days_p85: spec.external_floor_days_p85,
      external_gate_note: spec.external_gate_note,
      eng_days_p50: engDaysP50,
      eng_days_p85: engDaysP85,
      duration_days_p50: durP50,
      duration_days_p85: durP85,
      start_day_p50: startDayP50,
      end_day_p50: endDayP50,
      start_day_p85: startDayP85,
      end_day_p85: endDayP85,
      start_date_p50: addUtcDays(anchor, startDayP50),
      end_date_p50: addUtcDays(anchor, endDayP50),
      start_date_p85: addUtcDays(anchor, startDayP85),
      end_date_p85: addUtcDays(anchor, endDayP85),
      bottleneck_p50: spec.external_floor_days_p50 > engDaysP50 ? "external_gate" : "engineering",
      bottleneck_p85: spec.external_floor_days_p85 > engDaysP85 ? "external_gate" : "engineering",
    };

    byId.set(spec.id, proj);
    projections.push(proj);
  }

  const totalDaysP50 = projections.reduce((acc, m) => Math.max(acc, m.end_day_p50), 0);
  const totalDaysP85 = projections.reduce((acc, m) => Math.max(acc, m.end_day_p85), 0);

  return {
    anchor_date: anchor,
    velocity_prs_per_cal_day_p50: velP50,
    velocity_prs_per_cal_day_p85: velP85,
    velocity_basis: {
      all_time_prs_per_cal_day: telemetry.git.all_time_prs_per_cal_day,
      rolling_30d_prs_per_cal_day: round2(telemetry.git.rolling_30d.prs / 30),
      rolling_7d_prs_per_cal_day: round2(telemetry.git.rolling_7d.prs / 7),
      active_day_ratio: telemetry.git.active_day_ratio,
      pr_daily_median: telemetry.git.pr_daily_distribution.median,
      pr_daily_p25: telemetry.git.pr_daily_distribution.p25,
    },
    total_days_p50: totalDaysP50,
    total_days_p85: totalDaysP85,
    final_date_p50: addUtcDays(anchor, totalDaysP50),
    final_date_p85: addUtcDays(anchor, totalDaysP85),
    milestones: projections,
  };
}
