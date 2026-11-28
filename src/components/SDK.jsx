import { Link } from 'react-router-dom'
import { Section, TextLink } from './ui.jsx'
import { SDK_REPO } from './repos.js'
import {
  CpuChipIcon,
  CodeBracketIcon,
  CubeIcon,
  PuzzleIcon,
  ShieldIcon,
  LightBulbIcon,
} from './icons.jsx'

const FEATURES = [
  {
    icon: CpuChipIcon,
    title: 'Hardware-independent by design',
    body: 'Every device-specific detail lives behind small injectable interfaces: the display controller, waveforms and LUTs, GPIOs, bus speeds, touch, frontlight and audio. The firmware calls one generic API and gets device-specific behavior.',
  },
  {
    icon: CodeBracketIcon,
    title: 'Clean, stable API',
    body: 'A small, consistent surface across EInkDisplay, InputManager, BatteryMonitor, SDCardManager and BoardConfig. Firmware targets one library path and stays decoupled from the hardware underneath it.',
  },
  {
    icon: CubeIcon,
    title: 'New devices are data, not code',
    body: 'Adding a board means adding a profile and a driver config, supplying pins, geometry, waveforms and voltages as values rather than editing the generic driver. Per-device tuning stays out of the shared code path.',
  },
  {
    icon: PuzzleIcon,
    title: 'Composable builds',
    body: 'A build is composed along two axes: devices and capabilities. Touch, frontlight, color and audio are gated by flags and default on only when a device needs them, so each binary stays as tight as possible.',
  },
  {
    icon: LightBulbIcon,
    title: 'Touch and frontlight built in',
    body: 'Capacitive touch across six controller families, with multi-touch gestures, plus PWM and I²C frontlights with warm / cool control. The InputManager exposes raw touch points and the app owns rotation.',
  },
  {
    icon: ShieldIcon,
    title: 'TLS 1.3 networking',
    body: 'SecureNet bundles wolfSSL compiled from source for TLS 1.3 + PSA, bypassing the stubbed system mbedTLS so the reader can reach TLS-1.3-only servers like KOReader sync.',
  },
]

// Supported devices, pulled from the SDK README's device matrix.
const DEVICES = [
  { name: 'Xteink X4', mcu: 'ESP32-C3', controller: 'SSD1677', panel: '800×480 B/W + 4-level gray' },
  { name: 'Xteink X4 Pro', mcu: 'ESP32-S3', controller: 'SSD1677 / UC8179 / UC8279', panel: '800×480 B/W, GT911 touch, warm/cool frontlight' },
  { name: 'Xteink X4 Classic', mcu: 'ESP32-S3', controller: 'SSD1677 / UC8179 / UC8279', panel: '800×480 B/W, 7-key nav, CW2017 gauge, SDMMC' },
  { name: 'Xteink X3', mcu: 'ESP32-C3', controller: 'UC8253 / UC8279', panel: '792×528 B/W + 4-level gray' },
  { name: 'Silkscreen', mcu: 'ESP32-S3', controller: 'SSD1677', panel: '800×480 B/W + gray, frontlight' },
  { name: 'M5Stack PaperColor', mcu: 'ESP32-S3', controller: 'ED2208', panel: '400×600 Spectra-6 color' },
  { name: 'Murphy M3', mcu: 'ESP32-S3', controller: 'UC8253', panel: '240×416 B/W, touch + frontlight' },
  { name: 'Murphy M4', mcu: 'ESP32-S3', controller: 'SSD1677', panel: '800×480 B/W, FT6336U touch, 5-key, warm/cool frontlight' },
  { name: 'LilyGo T5 S3', mcu: 'ESP32-S3', controller: 'ED047TC1', panel: '960×540 16-gray, touch, I²C gauge' },
  { name: 'Sticky', mcu: 'ESP32-S3', controller: 'SSD1677 / SSD2677', panel: '3.97″ 800×480 B/W + 4-gray, GT911 touch, sensor suite' },
  { name: 'M5Paper v1.1', mcu: 'ESP32 (classic)', controller: 'IT8951E', panel: '540×960 16-gray, GT911 touch' },
  { name: 'M5 Paper Mono', mcu: 'ESP32-S3', controller: 'SSD1677', panel: '800×480 B/W + 3-gray, FT6336 touch, frontlight, mic' },
  { name: 'M5 PaperS3', mcu: 'ESP32-S3', controller: 'ED047TC1', panel: '4.7″ 960×540 16-gray, GT911 touch (raw parallel)' },
  { name: 'EEGO A4', mcu: 'ESP32-S3', controller: 'UC8279C', panel: '768×552 4-gray, GSLX680 touch, warm/cool frontlight' },
  { name: 'Seeed reTerminal E1001', mcu: 'ESP32-S3', controller: 'UC8179', panel: '7.5″ 800×480 B/W, 3-key nav' },
  { name: 'Waveshare 3.97″', mcu: 'ESP32-S3', controller: 'SSD1677', panel: '800×480 B/W, AXP2101 PMIC, RTC + IMU' },
  { name: 'Metalio E-Ink 4', mcu: 'ESP32-S3', controller: 'SSD1677', panel: '800×480 B/W, CST816S touch, audio + mic, haptics, 4G modem' },
  { name: 'OnePage', mcu: 'ESP32-C61', controller: 'SSD1677', panel: '800×480 B/W, key nav' },
  { name: 'Boox Picco', mcu: 'ESP32-S3', controller: 'SSD1677 / SSD2677', panel: '800×480 B/W + 4-gray, TMA525C touch, warm/cool frontlight' },
]

export default function SDK() {
  return (
    <Section id="sdk" className="border-t border-stone-200 dark:border-white/10">
      <h2 className="max-w-[20ch] font-display text-4xl font-semibold tracking-tight text-balance text-stone-900 sm:text-5xl dark:text-white">
        One firmware API. Any e-paper device.
      </h2>
      <p className="mt-6 max-w-[62ch] text-lg text-pretty text-stone-600 dark:text-stone-300">
        FreeInk is a hardware-independent SDK for building e-paper reader firmware. It abstracts the
        controller, waveforms, pins and peripherals behind a stable facade, so one generic codebase
        drives many devices, and a new board is a profile and a config, not a rewrite.
      </p>

      <dl className="mt-14 grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f) => (
          <div key={f.title} className="border-t border-stone-200 pt-6 dark:border-white/10">
            <dt className="flex items-center gap-x-3">
              <f.icon className="size-6 shrink-0 stroke-flame-600 dark:stroke-flame-500" />
              <span className="font-display text-base font-semibold text-stone-900 dark:text-white">
                {f.title}
              </span>
            </dt>
            <dd className="mt-3 text-base/7 text-stone-600 sm:text-sm/6 dark:text-stone-400">{f.body}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-16">
        <h3 className="font-mono text-xs tracking-wide text-flame-600 uppercase dark:text-flame-500">
          Supported devices
        </h3>

        <div className="mt-5 overflow-x-auto rounded-2xl border border-stone-200 dark:border-white/10">
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-100/50 dark:border-white/10 dark:bg-white/[0.02]">
                {['Device', 'MCU', 'Controller', 'Panel'].map((h) => (
                  <th
                    key={h}
                    className="px-5 py-3 font-mono text-xs tracking-wide text-stone-400 uppercase dark:text-stone-500"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {DEVICES.map((d) => (
                <tr
                  key={d.name}
                  className="border-b border-stone-200 last:border-0 dark:border-white/10"
                >
                  <td className="px-5 py-4 font-display text-sm font-semibold text-stone-900 dark:text-white">
                    {d.name}
                  </td>
                  <td className="px-5 py-4 font-mono text-xs text-stone-600 dark:text-stone-400">{d.mcu}</td>
                  <td className="px-5 py-4 font-mono text-xs text-stone-600 dark:text-stone-400">{d.controller}</td>
                  <td className="px-5 py-4 text-sm text-stone-700 dark:text-stone-300">{d.panel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-4 max-w-[62ch] text-sm/6 text-stone-500 dark:text-stone-400">
          Related devices can share a single firmware build, detected and configured at runtime,
          while new controllers slot in as a standalone driver behind the facade.
        </p>
      </div>

      <div className="mt-12 flex flex-wrap items-center gap-x-8 gap-y-3">
        <Link
          to="/docs"
          className="group inline-flex items-center gap-x-1.5 text-sm font-medium text-flame-600 hover:text-flame-700 dark:text-flame-500 dark:hover:text-flame-400"
        >
          Read the docs
          <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
            &rarr;
          </span>
        </Link>
        <TextLink href={SDK_REPO} target="_blank" rel="noreferrer" className="text-stone-500 hover:text-stone-700 dark:text-stone-400 dark:hover:text-stone-200">
          View on GitHub
        </TextLink>
      </div>
    </Section>
  )
}
