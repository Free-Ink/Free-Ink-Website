import { Lead, P, H2, A, Code, CodeBlock } from '../prose.jsx'

export default function RepositoryLayout() {
  return (
    <>
      <Lead>
        Every library is a self-contained PlatformIO library under <Code>libs/</Code>, grouped by
        domain. You depend on each one by symlink in your <Code>platformio.ini</Code>.
      </Lead>

      <CodeBlock>{`CMakeLists.txt                 registers the SDK as an ESP-IDF component
idf/                           Arduino API shim (Arduino.h, SPI.h, Wire.h) for ESP-IDF builds
libs/
  assets/Icons/                freeink::Icon format + vendored Lucide SVGs + generator
  assets/ProgressiveJpeg/      progressive (SOF2) JPEG decoder — grayscale rows, PSRAM store
  display/FreeInkDisplay/      facade + EInkDisplay shim + per-controller drivers + LUTs
  hardware/BoardConfig/        board profiles & capability descriptors
  hardware/BoardT5S3/          LilyGo T5 S3 board support (PCA9535 expander, TPS65185 PMIC)
  hardware/BoardPaperS3/       M5 PaperS3 board support (plain-GPIO EPD rails, PMS150G latch)
  hardware/XteinkDetect/       runtime X3/X4 + display-controller detection (bus fingerprint)
  hardware/InputManager/       buttons + capacitive touch (CHSC6x, GT911, FT6336, GSLX680, CST816S, TMA525C)
  hardware/BatteryMonitor/     ADC / I²C gauge (BQ27220, CW2017, CW2015) / AXP2101 + M5PM1 PMIC telemetry
  hardware/SDCardManager/      SD storage (SdFat-over-SPI or native SDMMC)
  hardware/UsbMassStorage/     expose the SD card over USB (mass storage or serial)
  hardware/MemoryManager/      on-demand RAM reclaim (cache sinks, pressure watermarks)
  hardware/PowerManager/       per-SoC deep-sleep wake-on-power-button
  hardware/RecoveryBoot/       boot-time OTA recovery hatch (Back+Up combo)
  hardware/FrontlightManager/  frontlight — LEDC PWM (Silkscreen) or LM3630A I²C (EEGO A4)
  hardware/AudioManager/       WAV-over-I2S audio (Murphy M3 ES8388, M5 ES8311)
  hardware/LedManager/         addressable RGB LEDs (M5 PaperColor, WS2812-compatible)
  hardware/Buzzer/             LEDC PWM tone buzzer (Sticky, Murphy)
  hardware/HapticManager/      PWM vibration motor — pulses + patterns (Metalio)
  hardware/Microphone/         PDM mic capture (Sticky)
  hardware/Rtc/                PCF8563 / DS3231 real-time clock (Sticky, X3)
  hardware/EnvironmentSensor/  SHT40 temperature + humidity (Sticky)
  hardware/Imu/                LSM6DS3TR-C / QMI8658 / BMI270 / SC7A20H motion sensors
  network/SecureNet/           wolfSSL TLS 1.3 client + HTTP shim + resumable fetch (opt-in)
  network/Opds/                OPDS 1.x/2.0 catalog client (browse + download books)
  network/CatalogList/         streaming WebDAV / JSON directory-listing parsers
  network/JsonSax/             SAX-style streaming JSON parser (shared primitive)
  network/BleKeyboardHost/     BLE HID host — keyboards, page turners (opt-in)
  ui/FreeInkUI/                immediate-mode UI framework (opt-in, host-tested)
  book/FreeInkBook/            EPUB reading engine (layout, cache, fonts, i18n)
  book/ContentProtection/      encrypt-at-rest EPUBs + Readium LCP (decrypt-on-read)
  font/FreeInkFont/            shared font stack — arena + stb_truetype + FreeType (FtFont)`}</CodeBlock>

      <P>
        The display package holds the facade (<Code>FreeInkDisplay</Code>), the <Code>EInkDisplay</Code>{' '}
        compatibility shim, each controller's <Code>PanelDriver</Code> in its own file under{' '}
        <Code>src/driver/</Code>, the shared <Code>EpdBus</Code>, and the waveform LUTs under{' '}
        <Code>src/lut/</Code>. For how these layers relate, see <A href="/docs/architecture">Architecture</A>;
        for the public surface of each library, see the <A href="/docs/api">Libraries</A> overview.
      </P>

      <H2>Repository &amp; contributing</H2>
      <P>
        The SDK lives at{' '}
        <A href="https://github.com/Free-Ink/freeink-sdk">github.com/Free-Ink/freeink-sdk</A>. If your
        work is part of the upstream lineage and you'd like your credit corrected or a link added, open
        an issue or email <Code>hello@freeink.org</Code>.
      </P>
    </>
  )
}
