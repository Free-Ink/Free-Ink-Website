import { Lead, P, H2, A, Code, ApiTable } from '../../prose.jsx'

export default function SdCard() {
  return (
    <>
      <Lead>
        SD storage with an app-friendly wrapper plus the raw <Code>FsFile</Code> API. Two
        interchangeable backends sit behind one <Code>FsVolume&amp;</Code> seam — SdFat-over-SPI
        (default) and a native 4-bit SDMMC block device (<Code>FREEINK_SD_SDMMC</Code>, e.g. Silkscreen).
        Both hand back ordinary <Code>FsFile</Code> objects, so the API below is identical for either.
      </Lead>

      <H2>API</H2>
      <ApiTable
        rows={[
          ['begin() / ready()', 'Mount the card; report mount state.'],
          ['startupError() → StartupError', 'Why begin() failed: CardNotDetected (no answer to reset), CardCommunicationFailure (a sector read failed), VolumeMountFailed (readable card, no FAT/exFAT volume) or Unknown — so the UI can tell “no card” from “card needs formatting”.'],
          ['syncFilesystem() → bool', 'Flush volume metadata without dropping the mount, once checked saves have drained all writers. Failure leaves the card available.'],
          ['shutdown() → bool', 'SDMMC boards: stop the card, unmount, and float the bus pads to cut deep-sleep leakage. Call after every file user has stopped; wake remounts via begin(). On SPI/SdFat boards it flushes the filesystem. False when the flush failed.'],
          ['listFiles(path = "/", maxFiles = 200) → vector<String>', 'Directory listing.'],
          ['readFile(path) → String', 'Read a whole file (empty on failure, or when the file is larger than 50,000 bytes). If the main path is missing, the convenience reads (readFile / readFileToStream / readFileToBuffer) fall back to the reserved .bak sibling; an existing main file always wins.'],
          ['readFileToStream(path, out, chunkSize = 256)', 'Stream a file to any Print. Returns true only when every byte is accepted; a stalled write, SD read error or premature EOF returns false (out may hold a partial prefix).'],
          ['readFileToBuffer(path, buffer, bufferSize, maxBytes = 0)', 'Read into a fixed buffer.'],
          ['writeFile(path, content)', 'Write a String to a file atomically — writes to path + ".tmp" and swaps in only a fully-written copy, keeping the previous file readable as ".bak" until the swap completes, so an interrupted save never loses both. The .tmp and .bak siblings are reserved for this API.'],
          ['replaceFile(tmpPath, path) → bool', 'Publish a closed, complete caller-owned temp file over the target through the reserved .bak sibling. The caller keeps the temp file if publication fails.'],
          ['recoverWrittenFile(path) → bool', 'Restore the previous complete write after an interrupted publication. Only for paths owned by writeFile().'],
          ['exists / remove / rename / mkdir / rmdir / ensureDirectoryExists', 'Filesystem operations.'],
          ['open(path, oflag = O_RDONLY) → FsFile', 'Raw SdFat handle for streaming.'],
          ['sdTotalBytes() → uint64_t', 'Total card capacity, cached at begin(). 0 if not mounted.'],
          ['sdUsedBytes() → uint64_t', 'Used space, cached with a 20 s TTL (the FAT free-cluster scan is too slow to run every frame). 0 if not mounted / unknown.'],
          ['sdUsedBytes(uint64_t& usedBytes) → bool', 'Checked form: false when unmounted or the FAT scan failed, so a failure isn’t mistaken for an empty card.'],
        ]}
      />

      <H2>Backends</H2>
      <P>
        SdFat can't drive SDIO, so boards wired for 4-bit SDMMC (Silkscreen) mount a plain{' '}
        <Code>FsVolume</Code> on a native esp-idf SDMMC block device. Enable it with{' '}
        <Code>-DFREEINK_SD_SDMMC=1</Code> (auto-on for Silkscreen) plus{' '}
        <Code>-DUSE_BLOCK_DEVICE_INTERFACE=1</Code>. The board's SDMMC wiring comes from{' '}
        <Code>BoardProfile.sdmmc</Code>. See <A href="/docs/build-composition">Build composition</A>.
      </P>
      <P>
        For USB mass storage, <Code>rawBlockDevice()</Code> and <Code>detachFilesystemForRawAccess()</Code>{' '}
        now answer on <strong>both</strong> backends — the SPI path hands back SdFat's own card as an{' '}
        <Code>FsBlockDeviceInterface</Code> — so USB-MSC works on an SPI SD card, not just SDMMC. Enabling
        the <Code>FREEINK_CAP_USB_MSC</Code> capability turns on <Code>USE_BLOCK_DEVICE_INTERFACE</Code>{' '}
        automatically; consumers don't wire the block device themselves.{' '}
        <Code>detachFilesystemForRawAccess()</Code> flushes the volume first and returns null if that
        flush fails, keeping the firmware's mount. On the USB side, <Code>UsbMassStorage::end()</Code>{' '}
        now returns a bool: it drains accepted writes and flushes the card, and a failed flush keeps the
        session for a retry. A host suspend doesn't end a mounted session, and any invalid request or
        I/O failure latches <Code>IoError</Code> until a successful <Code>end()</Code> /{' '}
        <Code>begin()</Code> cycle.
      </P>
    </>
  )
}
