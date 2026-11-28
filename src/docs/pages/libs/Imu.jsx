import { Lead, P, H2, A, Code, CodeBlock, ApiTable } from '../../prose.jsx'

export default function Imu() {
  return (
    <>
      <Lead>
        Motion over I²C, described by <Code>BoardConfig::ACTIVE.sensors</Code> and selected per board by{' '}
        <Code>ImuType</Code>. Three <strong>6-axis</strong> (accel + gyro) parts — the ST{' '}
        <strong>LSM6DS3TR-C</strong> (Sticky), the <strong>QMI8658</strong> (Xteink X3, X4 Classic,
        Waveshare 3.97″, Boox Picco) and the Bosch <strong>BMI270</strong> (M5 Paper Mono) — plus the 3-axis accelerometer <strong>SC7A20H</strong> (Metalio
        E-Ink 4), whose gyro fields read zero. Gated by <Code>FREEINK_CAP_IMU</Code>, which defaults on
        for the <A href="/docs/devices">X3</A>, Sticky, X4 Classic, Waveshare 3.97″, Metalio and Picco, and
        off elsewhere; inert on boards with no IMU.
      </Lead>

      <P>
        <Code>begin()</Code> checks the <Code>WHO_AM_I</Code> id and configures accel + gyro for the
        board's chip (LSM6DS3TR-C at 104 Hz, ±2 g / ±245 dps; QMI8658 at 117 Hz, ±2 g / ±512 dps).{' '}
        <Code>read()</Code> returns one <Code>Sample</Code> already scaled to physical units —
        acceleration in g and angular rate in degrees/second — so the app gets usable values regardless
        of which part is fitted.
      </P>
      <P>
        The <strong>BMI270</strong> samples nothing after a power cycle until Bosch's 8&nbsp;KiB
        configuration file has been streamed to it (about 0.8&nbsp;s on a 100&nbsp;kHz bus). So{' '}
        <Code>begin()</Code> only identifies the part and leaves it suspended; the upload runs on the
        first <Code>wake()</Code> or <Code>read()</Code>, and boards that never use the IMU don't pay for
        it. A custom profile with a BMI270 must also build with <Code>-DFREEINK_IMU_BMI270=1</Code>.
      </P>

      <H2>API</H2>
      <ApiTable
        rows={[
          ['begin() → bool', 'Probe WHO_AM_I and configure accel + gyro. False when the board has no IMU or the part doesn’t identify.'],
          ['present() → bool', 'Whether the IMU initialized.'],
          ['read(Sample& out) → bool', 'Read one accel + gyro sample. False on I²C error.'],
          ['sleep() / wake() → bool', 'Power the sensor down / back up. Config is retained, so wake() resumes sampling without a full begin().'],
          ['Sample { ax, ay, az, gx, gy, gz }', 'Acceleration in g; angular rate in °/s.'],
        ]}
      />

      <CodeBlock lang="cpp">{`Imu imu;
if (imu.begin()) {
  Imu::Sample s;
  if (imu.read(s)) {
    // ... s.ax/ay/az (g), s.gx/gy/gz (deg/s) ...
  }
}`}</CodeBlock>

      <P>
        Fixed output rate per chip, no dynamic rate selection. A part soldered rotated on the PCB is
        corrected in the board profile: <Code>SensorsConfig.imuSwapXY</Code> / <Code>imuFlipX</Code> /{' '}
        <Code>imuFlipY</Code> (swap first, then sign-flip — the same ordering as touch mounting) map raw
        samples into a board-independent frame, so <Code>read()</Code> reports the X3/X4 tilt convention
        regardless of how the chip is oriented. The IMU shares the sensor I²C bus with the{' '}
        <A href="/docs/lib-rtc">RTC</A> and <A href="/docs/lib-env">EnvironmentSensor</A>; the board
        profile picks the bus via <Code>SensorsConfig.i2cBus</Code> on multi-bus SoCs. See{' '}
        <A href="/docs/lib-board">BoardConfig</A>.
      </P>
    </>
  )
}
