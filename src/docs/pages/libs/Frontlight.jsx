import { Lead, P, H2, A, Code, ApiTable } from '../../prose.jsx'

export default function Frontlight() {
  return (
    <>
      <Lead>
        Frontlight with warm/cool control (e.g. Silkscreen). Gated by{' '}
        <Code>FREEINK_CAP_FRONTLIGHT</Code>; inert on boards without a frontlight. Most boards drive the
        LEDs with LEDC PWM; some drive an <strong>I²C LED controller</strong> instead — an LM3630A on the{' '}
        <A href="/docs/devices">EEGO A4</A>, or the dual warm/cool PiccoDualLed on the Boox Picco —
        selected from the board profile (<Code>I2cFrontlightController</Code>), so the same API works
        either way.
      </Lead>

      <ApiTable
        rows={[
          ['begin()', 'Set up the PWM channel (or bring up the I²C controller).'],
          ['on() / off()', 'Toggle the light.'],
          ['setBrightness(uint8_t percent)', 'Brightness 0–100, mapped through a perceptual gamma curve (≈1.66) so equal steps look evenly spaced rather than crowding at the top.'],
          ['setColorTemperature(uint8_t warmPercent)', 'Warm/cool mix 0–100.'],
          ['present() / brightness()', 'Whether a frontlight exists; current brightness. On the EEGO A4 the backlight is optional per unit, so present() reflects a runtime I²C probe, and a unit the stock firmware lists as unlit reports no frontlight even when the controller answers.'],
          ['prepareForDeepSleep()', 'Park the light for deep sleep on any board: stop the PWM, then drive and latch the output pin(s) at the LED’s inactive level so it survives the sleep (correct on active-low lights too). Call it on the way into deep sleep, before the rails go down; begin() releases the hold on the next boot.'],
        ]}
      />
      <P>
        <Code>off()</Code> alone isn't enough before deep sleep: it writes a zero duty, but the pad is
        still owned by LEDC and sleep entry floats it, so what the light does then depends on an external
        pull. A frontlight left lit is the largest load a sleeping reader can carry, so{' '}
        <Code>prepareForDeepSleep()</Code> drives it off rather than assuming it.
      </P>

      <H2>Light sleep</H2>
      <P>
        Under <Code>-DFREEINK_FRONTLIGHT_LS</Code> the LEDC channel runs off the always-on{' '}
        <Code>RC_FAST</Code> clock so the light can stay lit through a light-sleep tick. For deep sleep,{' '}
        <Code>park()</Code> drives the LED pads low and holds them there across the sleep (cutting leakage
        through the driver), and <Code>releaseOnWake()</Code> releases that hold unconditionally at boot.
      </P>
      <ApiTable
        rows={[
          ['park()', 'Drive the frontlight pads low and gpio-hold them through deep sleep. Requires FREEINK_FRONTLIGHT_LS.'],
          ['releaseOnWake()', 'Release the sleep hold at boot before normal use. Requires FREEINK_FRONTLIGHT_LS.'],
        ]}
      />
    </>
  )
}
