import { Lead, P, H2, A, Ul, Li, Code, CodeBlock, Callout } from '../prose.jsx'

export default function EspIdf() {
  return (
    <>
      <Lead>
        FreeInk's display (<Code>FreeInkDisplay</Code> + <Code>BoardConfig</Code>),{' '}
        <A href="/docs/lib-ui">FreeInkUI</A> and FreeInkFont's TTF engine build as a plain ESP-IDF
        component, without arduino-esp32. The SDK sources are not modified: a small shim supplies the
        slice of the Arduino API they call.
      </Lead>

      <P>
        The repo root's <Code>CMakeLists.txt</Code> registers the component, and <Code>idf/</Code>{' '}
        provides <Code>Arduino.h</Code>, <Code>SPI.h</Code> and <Code>Wire.h</Code> backed by{' '}
        <Code>driver/gpio</Code>, <Code>spi_master</Code> and <Code>esp_timer</Code>. Arduino and
        PlatformIO builds are not affected — they pull <Code>libs/*</Code> through{' '}
        <Code>lib_deps</Code> (see <A href="/docs/installation">PlatformIO setup</A>) and never see the
        shim, whose headers refuse to compile when <Code>ARDUINO</Code> is defined.
      </P>

      <H2>Adding it to a project</H2>
      <P>
        Point <Code>EXTRA_COMPONENT_DIRS</Code> at the checkout (or vendor it under{' '}
        <Code>components/</Code>), pick the device before <Code>project()</Code>, and require the
        component, which is named after the checkout's directory (<Code>freeink-sdk</Code> by default).
      </P>
      <CodeBlock lang="cmake">{`# top-level CMakeLists.txt
cmake_minimum_required(VERSION 3.16)
list(APPEND EXTRA_COMPONENT_DIRS path/to/freeink-sdk)
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
idf_build_set_property(COMPILE_DEFINITIONS "FREEINK_DEVICE_STICKY=1" APPEND)
idf_build_set_property(CXX_COMPILE_OPTIONS "-std=gnu++2a" APPEND)
project(my_app)`}</CodeBlock>
      <CodeBlock lang="cmake">{`# main/CMakeLists.txt
idf_component_register(SRCS "main.cpp" REQUIRES freeink-sdk)`}</CodeBlock>
      <P>Then use the same API as on Arduino:</P>
      <CodeBlock lang="cpp">{`#include <EInkDisplay.h>
#include <FreeInkApp.h>
#include <FreeInkUIDisplayTarget.h>

EInkDisplay display(0, 0, 0, 0, 0, 0);  // pins come from BoardConfig::ACTIVE

extern "C" void app_main() {
  BoardConfig::holdPowerRails();
  display.begin();
  // ... DisplayTarget + FreeInkApp, render, display.displayBuffer(...)
}`}</CodeBlock>

      <H2>sdkconfig</H2>
      <Ul>
        <Li>
          PSRAM boards need PSRAM on (<Code>CONFIG_SPIRAM=y</Code>, plus{' '}
          <Code>CONFIG_SPIRAM_MODE_OCT=y</Code> on the Sticky's ESP32-S3R8):{' '}
          <Code>display.begin()</Code> puts the framebuffer there.
        </Li>
        <Li>
          Build with <Code>CONFIG_COMPILER_OPTIMIZATION_PERF=y</Code> and at 240&nbsp;MHz. ESP-IDF's
          default <Code>-Og</Code> at 160&nbsp;MHz makes a FreeInkUI render about twice as slow (Sticky,
          full 800×480 screen: 421&nbsp;ms versus 193&nbsp;ms at <Code>-O2</Code> / 240&nbsp;MHz).
        </Li>
      </Ul>

      <H2>What the shim covers</H2>
      <Ul>
        <Li>
          <strong>SPI</strong> — the panel drives <Code>SPI2_HOST</Code> (Arduino's default bus). If the
          firmware already initialized that bus (an SD card on the panel's bus, say), FreeInk adds its
          device to it and holds the bus for each panel transaction. Plane writes go through a 4&nbsp;KB
          DMA bounce buffer, so the framebuffer can live in PSRAM.
        </Li>
        <Li>
          <strong>GPIO and interrupts</strong> — <Code>pinMode</Code>, <Code>digitalRead/Write</Code>{' '}
          and <Code>attachInterrupt</Code> (BUSY-edge refresh waits) via the GPIO ISR service, which
          FreeInk installs unless the firmware already has.
        </Li>
        <Li>
          <strong>Serial</strong> — <Code>Serial</Code> and <Code>Serial0</Code> print to the ESP-IDF
          console.
        </Li>
        <Li>
          <strong>Fonts</strong> — FreeInkFont's stb_truetype engine (<Code>TtfFont</Code>,{' '}
          <Code>FontChain</Code>) is in the component, and <Code>FreeInkUIRasterFont.h</Code> draws a{' '}
          <Code>FontChain</Code> in a <Code>DisplayTarget</Code> font slot.
        </Li>
      </Ul>

      <Callout title="Not covered yet" tone="warn">
        <p>
          <Code>Wire</Code> is declared, not implemented: boards whose display path talks I²C (Paper
          Mono's PMIC, the Waveshare 3.97″'s AXP2101) compile but fail to link on ESP-IDF. FreeInkFont's
          FreeType backend, input, battery, SD, audio and the other managers are still Arduino-only.
        </p>
      </Callout>

      <P>
        Validated on the Sticky with ESP-IDF 5.5.2 (<Code>-O2</Code>, 240&nbsp;MHz): a full refresh in
        1.65&nbsp;s, and a fast refresh in 610&nbsp;ms of waveform plus about 40&nbsp;ms of SPI.
      </P>
    </>
  )
}
