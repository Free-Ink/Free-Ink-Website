import { Lead, P, H2, A, Code, CodeBlock, ApiTable } from '../../prose.jsx'

export default function BatteryMonitor() {
  return (
    <>
      <Lead>
        Battery state behind one API, across three backends: an ADC gauge (default), an I²C fuel gauge,
        or the M5PM1 PMIC. The backend is chosen from the board profile, so construction and the public
        methods are identical everywhere.
      </Lead>

      <CodeBlock lang="cpp">{`BatteryMonitor(uint8_t adcPin, float dividerMultiplier = 2.0f,
               int8_t chargeStatusPin = PIN_NONE);`}</CodeBlock>

      <P>
        The <strong>ADC</strong> backend reads a divided LiPo voltage off an ADC pin; an optional
        charge-status pin (MCP73832 <Code>/STAT</Code>, active-LOW) drives <Code>isCharging()</Code>.
        The <strong>I²C fuel-gauge</strong> backend (<Code>-DFREEINK_BATTERY_I2C_GAUGE=1</Code>) reads
        SoC / voltage / charge from the gauge selected by <Code>GaugeType</Code> — a{' '}
        <strong>BQ27220</strong> (+ optional BQ25896 charger) on X3, the LilyGo T5 S3 and the Metalio E-Ink 4, a{' '}
        <strong>CW2017</strong> on the X4 Pro and X4 Classic (which re-uploads its 80-byte BATINFO profile
        if the gauge has lost it), or an <strong>AXP2101</strong> PMIC on the Waveshare 3.97″ (whose
        fuel-gauge block reports SoC directly, and which also owns the board's EPD rail) — and ignores the
        ADC pin/divider. Config comes from <Code>BoardConfig::ACTIVE.batteryGauge</Code>, and gauge-vs-ADC
        is chosen at <em>runtime</em> (gauge address non-zero), so X3 (gauge) and X4 (ADC) work from one
        C3 binary. The EEGO A4's <strong>CW2015</strong> is probed once at runtime: when it answers, the
        gauge is woken and its battery profile checked (and re-uploaded if empty or different); when it
        doesn't, the ADC pin is used.
      </P>
      <P>
        On the Boox Picco, ADC readings pass through a small retained estimate that filters isolated
        voltage spikes and smooths the jump when power is connected or removed, while keeping low-battery
        readings responsive. Sampling stays caller-driven, with no timers or allocations, and levels are
        reported in one-percent steps.
      </P>
      <P>
        The charge-status pin's polarity is configurable per board
        (<Code>batteryChargeStatusActiveHigh</Code>) — active-LOW open-drain by default, active-HIGH for
        boards that push-pull it (X4 Pro). A board can also name a <strong>charger-enable</strong> pin
        (<Code>PowerConfig.chargeEnable</Code> + polarity), which the SDK latches through deep sleep; the
        Sticky uses it to hold its BQ25616 charger enabled.
      </P>
      <P>
        A board can also name a <strong>charger IC</strong> (<Code>BatteryGaugeConfig.chargerType</Code>):
        the BQ25896, or the <strong>SGM41562</strong> (Boox Picco), whose status register backs{' '}
        <Code>isCharging()</Code> and <Code>isExternalPowerPresent()</Code> on an ADC board with no
        charge-status pin (it also exposes <Code>enterShipMode()</Code> for a true-off ship state). And a
        BQ27220 board sets its real cell capacity in <Code>designCapacityMah</Code> — the gauge silently
        resets Design Capacity to TI's 3000&nbsp;mAh default on power loss, skewing the percentage, so{' '}
        <Code>loadDesignCapacity()</Code> rewrites the true value (and corrects a drifted full-charge
        capacity) only when it detects the default.
      </P>
      <P>
        The <strong>M5PM1</strong> backend is <strong>auto-detected</strong> on the M5{' '}
        <A href="/docs/devices">PaperColor</A> (no flag) — the same PMIC that owns the board's rails also
        reports battery state over the internal I²C bus. It reads <Code>VBAT</Code> for voltage and
        percentage, and watches both the DC input rail (<Code>VIN</Code>) and the bidirectional USB-C
        rail (<Code>5VINOUT</Code>) for external power. The PM1 is a PY32 MCU emulating an I²C slave, so
        reads are bursts with a 500 µs settle between the pointer write and the data phase (skip it and
        the slave serves stale samples — e.g. VBAT at 150 mV). It exposes no separate charge-phase bit,
        so <Code>charging</Code> stays unknown there.
      </P>

      <H2>API</H2>
      <ApiTable
        rows={[
          ['readStatus() → Status', 'Read every battery field the active board can report, in one call. Per-field validity flags distinguish a valid false/zero from unsupported or failed I/O (see below).'],
          ['readPercentage()', 'Estimated charge, 0–100.'],
          ['readPercentageChecked(uint16_t& out) → bool', 'Like readPercentage(), but returns false on a transient I²C-gauge / PMIC failure and leaves out unchanged (caller keeps its last good value). The Picco also rejects a missing or implausible ADC voltage rather than reading it as empty.'],
          ['readMillivolts() / readVolts()', 'Battery voltage in mV / volts (ADC paths account for the divider).'],
          ['isCharging()', 'Charge state: the ADC charge-status pin, or a charger IC (BQ25896 CHRG_STAT), or — on a gauge board with no charger IC (e.g. X3) — the sign of the gauge’s Current() (BQ27220, positive = charging).'],
          ['isExternalPowerPresent(bool* known = nullptr) → bool', 'Whether the external/USB rail is physically present (BQ25896 VBUS_STAT + PG_STAT) — distinct from isCharging(). known reports whether the board can observe it at all; charger-IC-dependent.'],
          ['percentageFromMillivolts(mv)', 'Static mV → percentage curve.'],
        ]}
      />

      <H2>Status</H2>
      <P>
        <Code>readStatus()</Code> returns a unified <Code>Status</Code> that spans every backend. Because
        some boards can't report some fields — and an I²C read can fail transiently — each value carries
        a <Code>…Known</Code> validity flag, so a valid <Code>false</Code> / <Code>0</Code> is never
        confused with unsupported or failed I/O. <Code>supported</Code> is <Code>false</Code> when the
        board profile has no battery telemetry path at all.
      </P>
      <ApiTable
        rows={[
          ['supported', 'The board has a battery-telemetry path.'],
          ['percentage / percentageKnown', 'Estimated charge 0–100, and whether it was read.'],
          ['millivolts / millivoltsKnown', 'Battery voltage in mV, and whether it was read.'],
          ['charging / chargingKnown', 'Active-charge state, and whether it is reportable (unknown on the PM1 — no charge-phase bit).'],
          ['externalPower / externalPowerKnown', 'Whether a USB/DC supply is present (PM1: VIN or 5VINOUT above threshold, or the PWR_SRC report).'],
          ['chargeComplete / chargeCompleteKnown', 'Whether the charger reports a finished charge, and whether the board can observe it.'],
          ['chargerStatus', 'The raw charger status register, or −1 when not sampled or unknown.'],
          ['pm1VinMv / pm1VinOutMv / pm1PowerSource', 'Raw M5PM1 diagnostics — DC input mV, USB-C rail mV, and the PWR_SRC field; −1 on non-PM1 boards or failed I/O.'],
        ]}
      />
    </>
  )
}
