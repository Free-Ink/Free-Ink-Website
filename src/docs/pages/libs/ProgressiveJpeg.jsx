import { Lead, P, H2, Code, CodeBlock, ApiTable } from '../../prose.jsx'

export default function ProgressiveJpeg() {
  return (
    <>
      <Lead>
        A full-resolution grayscale decoder for <strong>progressive (SOF2) JPEGs</strong> — the kind most
        baseline-only embedded decoders reject, and common in book covers. It emits 8-bit luma rows through
        a callback, so any scaler or ditherer can consume them. An opt-in library under{' '}
        <Code>libs/assets/ProgressiveJpeg</Code> with no dependencies.
      </Lead>

      <P>
        Every scan of a progressive JPEG refines coefficients for the whole image, so the luma DCT
        coefficients are held for the entire frame (about 2 bytes per pixel) until the last scan, and
        rows are emitted after that. On ESP32 that store is allocated from <strong>PSRAM only</strong>,
        so a board without PSRAM gets <Code>OutOfMemory</Code> from <Code>begin()</Code> and can fall
        back to a smaller decode. Chroma is parsed to keep the bitstream in sync but not stored: output
        is luma only.
      </P>

      <H2>API</H2>
      <ApiTable
        rows={[
          ['begin(ReadFn read, void* ctx) → Status', 'Read the stream up to its frame header and allocate the coefficient store. Unsupported for anything but a progressive Huffman JPEG.'],
          ['width() / height()', 'Image dimensions, valid after begin().'],
          ['storeBytes(w, h, hmax = 2, vmax = 2) → size_t', 'Static: the bytes begin() needs for a w × h image, to check before committing.'],
          ['decode(ReadFn read, void* ctx, RowFn row, void* user) → Status', 'Decode the whole stream from its first byte (rewind the source after begin()), then emit rows 0..height-1 in order.'],
          ['ReadFn: int32_t (*)(void* ctx, uint8_t* dst, uint32_t n)', 'Fill dst with up to n bytes; return the count, 0 at end of data, < 0 on error.'],
          ['RowFn: bool (*)(void* user, uint16_t y, const uint8_t* row, uint16_t width)', 'One output row of 8-bit luma values; return false to stop.'],
          ['Status', 'Ok, IoError, ParseError, Unsupported, OutOfMemory or Stopped.'],
        ]}
      />

      <CodeBlock lang="cpp">{`#include <ProgressiveJpeg.h>

freeink::ProgressiveJpeg jpeg;
if (jpeg.begin(readFile, &file) == freeink::ProgressiveJpeg::Status::Ok) {
  file.seek(0);                        // decode() starts from the first byte
  jpeg.decode(readFile, &file, onRow, &scaler);
}`}</CodeBlock>
    </>
  )
}
