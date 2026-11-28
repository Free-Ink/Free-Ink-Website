import { Lead, P, H2, H3, A, Ul, Li, Code, CodeBlock, Table, Callout } from '../../prose.jsx'

export default function FreeInkUI() {
  return (
    <>
      <Lead>
        A memory-bounded, <strong>immediate-mode</strong> UI layer for e-paper firmware. It sits above
        a display driver and an input source while staying independent of any one application: apps
        plug in their own renderer, fonts, icons, themes, localization strings and screen state through
        small adapter interfaces. Think "Tailwind for e-ink" without a web-style runtime.
      </Lead>

      <P>
        FreeInkUI (<Code>libs/ui/FreeInkUI</Code>) is <strong>optional</strong> — it ships as its own
        library and the rest of the SDK builds without it. It is freestanding C++17 with no Arduino or
        ESP-IDF dependency, so the layout, routing, focus and virtualization logic run in plain host
        unit tests (<Code>libs/ui/FreeInkUI/test/host/run.sh</Code>). It now ships a{' '}
        <strong>built-in renderer</strong> (<Code>DisplayTarget</Code>) and a bundled font, so it draws
        a complete UI into a FreeInkDisplay framebuffer with no external graphics library; bridging to an
        app's own drawing stack is optional.
      </P>

      <H2>Design constraints</H2>
      <Ul>
        <Li>No heap allocation by default — fixed-capacity interaction tables.</Li>
        <Li>Borrowed strings and asset pointers; app-owned state and props.</Li>
        <Li>Virtualized lists/grids instead of one node per item.</Li>
        <Li>
          No file IO and no JSON in the UI layer — the app parses themes and resolves assets and hands
          in the in-memory shapes.
        </Li>
        <Li>
          Touch, GPIO buttons, focus navigation and gestures all route to semantic action IDs —
          components never reference physical button names or board pins.
        </Li>
      </Ul>

      <H2>Core flow</H2>
      <P>
        Each frame you build an input snapshot, wrap a draw target, lay out fixed slots, render
        components into the slot rects, then call <Code>finish()</Code> to route the input through the
        interactions registered during the render pass.
      </P>
      <CodeBlock lang="cpp">{`freeink::ui::InteractionBuffer<32> interactions;
freeink::ui::InputSnapshot input = readInput();

// Built-in renderer: draws straight into FreeInkDisplay's framebuffer, no deps.
freeink::ui::DisplayTarget draw(display.getFrameBuffer(), display.getDisplayWidth(),
                                display.getDisplayHeight(), display.getDisplayWidthBytes());
freeink::ui::DeviceContext device = draw.deviceContext();

freeink::ui::Frame<32> ui(draw, device, input, interactions);

freeink::ui::Stack<3> screen(ui.safeRect(), freeink::ui::Axis::Column, 0);
screen.fixed(statusBarHeight);
screen.flex(1);
screen.fixed(controlBarHeight);
screen.layout();

statusBar(ui, screen.rect(0), props);
pageRenderer.renderInto(screen.rect(1));         // app-drawn content slot
controlBar(ui, screen.rect(2), props);

if (auto event = ui.finish()) {
  handleAction(event.action, event.value);
}`}</CodeBlock>
      <P>
        The app owns persistent state — selected row, focused index, scroll offset, clock buffers,
        reading statistics, visibility flags. The UI runtime only adds transient focus/active state
        when it resolves styles.
      </P>
      <P>
        <Code>Stack</Code> handles compile-time-known splits; for layouts driven by parsed data,{' '}
        <Code>FreeInkUILayout.h</Code> adds a dynamic counterpart — <Code>layoutLinear()</Code> splits a
        rect into a row or column from slot lengths supplied at runtime, and <Code>layoutTree()</Code>{' '}
        does the same for a nested <Code>LayoutNode</Code> tree, both deterministic with no heap or
        retained widget state. The <a href="#visual-builder">visual builder</a>'s generated scaffolds
        build on it.
      </P>

      <H2>Rendering</H2>
      <P>
        The built-in <Code>DisplayTarget</Code> (<Code>FreeInkUIDisplayTarget.h</Code>) is a
        self-contained <Code>DrawTarget</Code> that writes directly into a 1-bpp framebuffer — the same
        layout <Code>FreeInkDisplay::getFrameBuffer()</Code> hands back — with <strong>no external
        graphics library</strong>, so the exact same render runs in firmware and in host unit tests. It
        draws in <strong>logical coordinates and rotates each pixel into the panel's native
        framebuffer</strong> at draw time, so you lay out a screen in the orientation you intend with no
        separate rotated buffer: the four-argument constructor takes the panel's native dimensions and
        defaults a landscape-native panel (the X3/X4) to <Code>Portrait</Code> so a held-tall reader
        reads upright; pass an explicit <Code>Orientation</Code> to the five-argument overload to
        override, and <Code>deviceContext()</Code> carries that orientation so touch mapping agrees. It
        bundles a <strong>Noto Sans bitmap font</strong> across eight font slots; point a slot (or all of
        them) at your own <Code>BitmapFont</Code> with <Code>setFont()</Code>, generated from any TTF/OTF
        by <Code>tools/gen_font.py</Code> (1-bpp, or multi-bpp for anti-aliased glyphs). A glyph the
        bitmap font is missing (Hangul, CJK book titles) can fall back to a TrueType face via the{' '}
        <Code>TtfGlyphSource</Code> bridge (<Code>FreeInkUIBookFont.h</Code>, shared with{' '}
        <A href="/docs/lib-book">FreeInkBook</A>). A slot can also be drawn entirely from a runtime
        source: <Code>setFont(slot, source, pixelSize, lineHeight, ascent)</Code> takes a{' '}
        <Code>RuntimeGlyphSource</Code>, and <Code>RasterGlyphSource</Code>{' '}
        (<Code>FreeInkUIRasterFont.h</Code>) wraps a FreeInkFont <Code>FontChain</Code> — TTF/OTF faces
        with per-codepoint fallback — needing only FreeInkFont, not FreeInkBook. Give it a threshold and
        glyph coverage snaps to solid ink or paper, for crisp 1-bit text on a fast refresh. On a 1-bit panel the four UI grays
        (<Code>Black</Code> / <Code>DarkGray</Code> / <Code>LightGray</Code> / <Code>White</Code>) are
        reproduced with an ordered Bayer dither.
      </P>
      <P>
        Bridging to an app's own drawing stack is optional: the header-only{' '}
        <Code>GfxRendererTarget</Code> adapter (below) compiles only where a CrossPoint{' '}
        <Code>GfxRenderer</Code> is on the include path, for firmwares that already own a text/bidi
        pipeline. New apps just use <Code>DisplayTarget</Code>.
      </P>

      <H2>FreeInkApp — screen builder</H2>
      <P>
        The core flow above is the raw immediate-mode loop. Most firmware starts a level up, with{' '}
        <Code>FreeInkApp</Code> (<Code>FreeInkApp.h</Code>) — an ergonomic, still allocation-free wrapper
        that owns the interaction buffer, dispatches semantic actions to callbacks, and gives each screen
        a <Code>Screen</Code> builder with a typed method for <strong>every</strong> component
        (<Code>header()</Code>, <Code>status()</Code>, <Code>button()</Code>, <Code>list()</Code>,{' '}
        <Code>toggleRow()</Code>, <Code>slider()</Code>, <Code>table()</Code>, <Code>footer()</Code>, …)
        plus <Code>takeTop()</Code> / <Code>takeBottom()</Code> / <Code>spacer()</Code> /{' '}
        <Code>body()</Code> for custom bands. Each builder call takes an optional{' '}
        <Code>LayoutAnchor</Code> (<Code>Top</Code> default or <Code>Bottom</Code>), so a region anchors
        to the bottom of the remaining content — footers and bottom bars with no manual math —
        and <Code>HeaderProps</Code> / <Code>FooterProps</Code> style the chrome. Each{' '}
        <Code>render()</Code> re-runs your screen function and returns an <Code>ActionEvent</Code>; it
        also records a <Code>RefreshHint</Code>{' '}
        (<Code>None</Code> / <Code>Fast</Code> / <Code>Full</Code> / <Code>Clean</Code>) so firmware
        picks the e-paper refresh mode — the app never pushes pixels itself.
      </P>
      <CodeBlock lang="cpp">{`using App = freeink::ui::FreeInkApp<32, 16>;

void homeScreen(App::ScreenType& screen, void* user) {
  auto& state = *static_cast<AppState*>(user);
  screen.header("Library");
  const freeink::ui::FooterAction footer[] = {
      {.label = "Open", .action = ActionOpen},
      {.label = "Back", .action = ActionBack},
  };
  screen.footer(footer, 2);
  screen.list(state.books, 2, state.selected, ActionOpen);
}

App app(target, target.deviceContext());     // target = a DisplayTarget
app.setScreen(homeScreen, &state);
app.on(ActionOpen, handleOpen, &state);

// each loop:
freeink::ui::ActionEvent event = app.render(readInputSnapshot());
if (app.lastRenderRefreshHint() != freeink::ui::RefreshHint::None) {
  display.displayBuffer(/* map the hint to FULL / FAST */);
}`}</CodeBlock>
      <P>
        It also ships the chrome and helpers multi-screen apps otherwise hand-roll:{' '}
        <Code>screen.navHeader(title, backAction, backIcon)</Code> draws a sub-screen's back button +
        centered title + rule — with an optional right-aligned <Code>rightLabel</Code> (a live clock or
        count), a trailing action <strong>button</strong> (<Code>trailingLabel</Code> /{' '}
        <Code>trailingAction</Code>, e.g. a "Save") in its place, and a <Code>borderEdges</Code> flag to
        drop the divider. <Code>screen.centeredText("Scanning…")</Code> centers a one-line message for
        empty/loading states, <Code>takeRow(anchor, height)</Code> reserves a row band whose inter-row
        gap scales with the height, and a <Code>button(props, rect)</Code> overload places a themed
        button at an explicit rect for layouts the row cadence can't express. Because frames <strong>don't clear the target</strong> on
        their own, call <Code>app.setClearColor(ui::Color::White)</Code> once so each paint starts from a
        white canvas. For snappy navigation, <Code>app.invalidateTransition()</Code> requests a fast
        partial refresh on a screen change and promotes to a full one every Nth transition
        (<Code>setTransitionFullEvery(n)</Code>) to clear ghosting; FreeInkApp also sizes its default
        theme metrics to the target's real font line height, so larger fonts don't clip rows. By default{' '}
        <Code>setTheme()</Code> keeps a per-app copy of the tokens; when every screen shares one theme,{' '}
        <Code>setThemeRef(&tokens)</Code> points at caller-owned tokens instead, saving the ~1.5&nbsp;KB
        per-app copy — the cost that matters on small heaps with several live screens. Corner radii inherit
        from the theme: a control left at <Code>RADIUS_INHERIT</Code> picks up the theme's{' '}
        <Code>controlRadius</Code> / <Code>capsuleRadius</Code> / <Code>sheetRadius</Code> so one token set
        styles the whole app. And <Code>setContentMarginFromScreen(Insets)</Code> reserves chrome measured
        from the physical panel edge, without double-insetting the part already covered by the safe area —
        for boards whose bezel eats into the glass. Disabled and dithered text now paints as a gray
        dither rather than solid black, so inactive rows read as dimmed on 1-bit panels. For finer
        control, <Code>setComponentStyle(&amp;style)</Code> points at a compact (≤64-byte){' '}
        <Code>ComponentStyle</Code> whose per-field presence mask overrides only the text, box (per
        state), padding, alignment or marker-width tokens you set — the rest keep inheriting the theme —
        scoped per-call or app-wide by swapping the pointer. Build with{' '}
        <Code>-DFREEINK_UI_COMPONENT_STYLE=0</Code> to compile the whole override path out when an app
        doesn't need it.
      </P>
      <Callout title="Text entry — don't cast key ids to char">
        <p>
          The SDK owns keyboard editing in <Code>ui::KeyboardEntry</Code>: <Code>attach()</Code> a caller
          buffer, route the keyboard's key/shift/mode/delete actions to its methods, and it handles the
          shift/symbol layers, layout-correct UTF-8 append and multi-byte backspace. Key actions report a
          stable <strong>id</strong> in <Code>ActionEvent::value</Code> — ASCII keys their code point,
          localized keys (é, ñ, ß, and every Cyrillic / Hebrew glyph) ids above 1000 — so casting the
          value straight to <Code>char</Code> corrupts non-ASCII layouts. Insert through{' '}
          <Code>KeyboardEntry</Code> (or <Code>keyboardKeyText()</Code>) instead — it appends
          layout-correct UTF-8 and, with a script-switch key (drawn as a globe glyph), tracks the active{' '}
          <Code>KeyboardLayoutId</Code>. Right-to-left is the renderer's job; the Hebrew and Arabic
          layouts insert code points in logical order (Hebrew gives the final-form ף its own key).
        </p>
      </Callout>

      <H2>Visual builder</H2>
      <P>
        The SDK ships a self-contained <strong>local visual builder</strong> — a small web app that
        designs screens by hand and emits a <Code>FreeInkApp</Code> screen function. It edits the same
        JSON schema <Code>tools/gen_screen.py</Code> consumes, loads its component palette from the{' '}
        <A href="/docs/lib-ui-components">gallery manifest</A>, and — crucially — renders its preview
        through the <strong>real C++ <Code>DisplayTarget</Code></strong> path (returned as SVG), so what
        you arrange matches what the panel draws rather than a browser approximation.
      </P>
      <CodeBlock>{`python3 libs/ui/FreeInkUI/tools/builder/server.py
# then open http://127.0.0.1:8088/`}</CodeBlock>
      <P>
        Pick a device profile and portrait/landscape orientation, drag components in, anchor regions to
        the top or bottom, then <strong>export the JSON schema</strong> or <strong>Generate C++</strong>{' '}
        to get a ready-to-compile screen function. It's a design-time tool only — there's no firmware
        runtime cost, and the generated firmware still receives plain static C++.
      </P>

      <H2>Actions, not hardware</H2>
      <P>
        Interactive components register semantic actions and an <Code>inputMask</Code>. The same
        component can be selectable by touch, GPIO/focus, side buttons or gestures depending on the
        mask and the device's capabilities.
      </P>
      <CodeBlock lang="cpp">{`button(ui, rect, {
    .label = tr(STR_SELECT),
    .action = ActionSelect,
    .inputMask = freeink::ui::InputTouch |
                 freeink::ui::InputFocus |
                 freeink::ui::InputConfirm,
});`}</CodeBlock>
      <P>
        Touch hit areas are declarative and decoupled from the visual rect, composed in one place
        (<Code>ensureMinTouchRect</Code>): <Code>minTouchSize</Code> center-expands a small target to a
        comfortable minimum, <Code>ButtonProps.hitPadding</Code> extends a button's tap band per edge so
        adjacent controls (a stepper's <Code>−</Code> / <Code>+</Code>) get contiguous, non-overlapping
        bands instead of overlapping centered expansion, and any hit rect within ~12 px of a screen edge
        snaps to the bezel — eliminating the dead zone between an edge control and the physical border
        (Fitts's law). The visual rect is unchanged by all three.
      </P>
      <P>
        <strong>Swipes route the same way.</strong> The app detects a flick with{' '}
        <A href="/docs/lib-input">InputManager</A>'s <Code>wasSwipe()</Code>, picks the dominant axis
        (<Code>swipeDirection()</Code> classifies a start/end pair into a <Code>SwipeDir</Code>), sets{' '}
        <Code>InputSnapshot.swipeLeft</Code> / <Code>swipeRight</Code>, and components that opt in with
        the <Code>InputSwipeLeft</Code> / <Code>InputSwipeRight</Code> mask bits fire their action — so a
        list can be paged by swipe and by GPIO with one declaration. Tap and swipe use{' '}
        <strong>separate slop thresholds</strong>, so a slightly-dragged tap still registers while a real
        flick is classified as a swipe.
      </P>
      <P>
        <strong>Long-press</strong> is a first-class input: build the frame's snapshot with{' '}
        <Code>snapshotFrom(input, device, withLongPress)</Code>, and a component that opts in with the{' '}
        <Code>InputLongPress</Code> mask fires on the hold rather than the tap (the keyboard uses this for
        per-key alternates). For scrolled menus, the <Code>ListNav</Code> helper owns the{' '}
        selection/viewport state a list otherwise makes every screen hand-roll —{' '}
        <Code>selected</Code> / <Code>top</Code> / measured <Code>visibleRows</Code>, with{' '}
        <Code>scrollBy()</Code>, <Code>follow()</Code> (pull the viewport the minimum to keep the
        selection visible) and <Code>syncToProps()</Code> (measure rows, clamp, write into{' '}
        <Code>ListProps</Code> right before <Code>list()</Code>). <Code>drawListScrollIndicator()</Code>{' '}
        paints the matching dithered scrollbar.
      </P>

      <H2>Built-in components</H2>
      <P>
        A set of immediate-mode components, deliberately not tied to any application's screen structure.
        Apps draw app-specific content (a book page, a cover image) directly into a slot rect the layout
        hands back. Each lives in its own header under <Code>components/</Code> (with{' '}
        <Code>FreeInkUICore.h</Code> for the shared types), included together via{' '}
        <Code>&lt;FreeInkUI.h&gt;</Code>. Every one is previewed from its real 1-bit render in the{' '}
        <A href="/docs/lib-ui-components">component gallery</A>.
      </P>
      <Table
        head={['Component', 'What it covers']}
        rows={[
          [<Code key="a">button</Code>, 'Themed, state-styled, any input source via inputMask.'],
          [<Code key="set">settingRow / toggleRow / stepperRow / radioGroup</Code>, 'Settings-screen rows: label + value, an on/off switch, a −/+ stepper (drawn as centered strokes), and a single-choice group.'],
          [<Code key="form">checkbox / slider / dropdown</Code>, 'A label + checkable box, a continuous value slider (dithered track + knob; stepperRow covers discrete steps), and a dropdown that opens an app-owned selection (optionally a two-line settingRow layout with the current selection as a subtitle).'],
          [<Code key="tbl">table</Code>, 'A rows × columns cell grid with grid lines, an optional header row and per-cell styles.'],
          [<Code key="b">statusBar</Code>, 'Measured leading/trailing clusters + centered title with cluster-aware fallback; built-in progress bar; doubles as a top/bottom page overlay.'],
          [<Code key="c">tabBar</Code>, 'Pill or underline-style tabs with an optional divider, per-tab icons (stacked above the label), up/down indicator arrows and a disabled state; EqualWidth / ContentWidth / SpaceBetween layout modes.'],
          [<Code key="d">list</Code>, 'Virtualized rows; fill/outline/pill styles plus Underline/Triangle selection markers; hug-content pill rows; inline section-heading rows; an optional per-row subtitle beneath the label (which wraps to its own line count); vertically-centered row content; dynamic per-row height so a wrapped multi-line label or subtitle grows its row instead of clipping; a windowed-items mode so the app can supply only the visible slice of a huge list; opt-in RTL row mirroring; optional 1px row separators, a swipe-revealed trailing action per row, toggle rows drawn as checkbox boxes, and selection underlines that fit the label width (underlineFitsText) instead of spanning the row. A row can carry a valueIcon (a BitmapRef status mark in the value slot, drawn in the row’s ink so it inverts when selected) and a per-row bold label; a partial preview row at the bottom of a list accepts taps on its visible part.'],
          [<Code key="cp">capsuleSlider / sliderRow / tileGrid / sheet</Code>, 'Control-center building blocks: a stadium-capsule brightness-style slider, a labeled −/capsule/+ slider row (optional decrementIcon / incrementIcon replace the step labels), a grid of quick-setting tiles, and a pull-down/bottom sheet chrome (sheetContentRect() gives the body).'],
          [<Code key="e">keyGrid / keyboard / textField</Code>, 'A KeyKind key grid with glyph art, a data-driven on-screen keyboard (built-in QWERTY / AZERTY / QWERTZ / Spanish layouts, four ЙЦУКЕН Cyrillic layouts — Russian, Ukrainian, Belarusian, Kazakh — a Greek layout (vowels hold to their tonos form), and Hebrew and Arabic RTL layouts, Shift + symbols, a localized OK label, per-key long-press alternates shown as a corner hint, an optional script-switch key drawn as a globe glyph for apps that reach more than one script, an optional prepended number row, Spanish accent keys (á é í ó ú ü), outlined keys and uniform key widths by default, an optional panel background fill, and an automatic, panel-responsive height that reserves headroom for the corner alt hints; layouts expand on demand from a compact description into a caller-owned KeyboardLayoutBuffer, so a build links ~2 KB instead of the full expanded tables; qwertyKeyboard is the QWERTY wrapper), and a single-line field with a chunk-measured cursor for long URLs/passphrases (masking stays app-side) plus an optional selection highlight — a [selStart, selEnd) byte range drawn as a dithered band behind the text so 1-bit glyphs stay legible without inverting.'],
          [<Code key="kgr">keyGridReadoutLayout</Code>, 'Shared geometry for a number pad with a value readout and a separate delete button. In a wide (landscape) body it can place the readout beside the grid so the keys get the full height, and falls back to a readout above the grid in portrait or when a long value would squeeze the keys.'],
          [<Code key="ta">textArea</Code>, 'A multi-line scrollable writing canvas (the editor body). The app owns the text buffer and caret offset; it word-wraps, draws the window of lines from topLine, and an optional caret. textAreaMeasure() / textAreaTopLineFor() keep the caret on screen, mirroring lists.'],
          [<Code key="rd">readerChrome / tapZones</Code>, 'Reader surfaces: top/bottom reading chrome (title + progress label/bar) and page tap zones (prev / menu / next) with swipe routing.'],
          [<Code key="lib">bookCard / coverGrid</Code>, 'Library surfaces: a cover + title/author/meta + progress row, and a cover-art grid for visual selection (a fixed array, or a CoverGridItemProvider callback that supplies items lazily by index; EqualWidth / SpaceBetween columns and configurable label alignment).'],
          [<Code key="f">optionDialog / popup / messagePanel / toast / contextMenu</Code>, 'Overlays: a titled option dialog (caption + multi-line headline + body; per-option fixed width for square buttons, a reserved content band the caller draws a slider/preview into, and a scrollable window of vertical options — visibleOptions / firstOption with a scroll bar — for long choice lists), a bare popup panel (PopupProps sets size and alignment) with an optional dithered scrim, an empty/error/loading message panel with retry, a static e-paper-safe toast, and a long-press command menu.'],
          [<Code key="g">metricCard / progressBar</Code>, 'Statistics value/label cells and horizontal bar charts (minFill keeps tiny values visible).'],
          [<Code key="h">batteryIndicator</Code>, 'Battery glyph; triangle-built lightning bolt while charging, or an app-supplied icon.'],
          [<Code key="i">header / gestureBar</Code>, 'Section headers (with an optional leading back button for sub-screen nav chrome — see navHeader, plus optional battery + clock status chrome in the band, reserved so the title never runs under either) and button-hint bars.'],
          [<Code key="j">coverCarousel</Code>, 'Lays out a prev/center/next cover row (distinct center/side sizing, optional wrap at the edges) with selection chrome and tap/swipe/prev-next routing; returns slots[3] and the app renders cover art into each slot.content rect, so image decoding and frame caching stay app-owned.'],
        ]}
      />

      <H2>Virtualized lists</H2>
      <P>
        <Code>list</Code> never creates a node per item. The app owns the full item array plus scroll
        state; the component lays out, draws and registers interactions only for the rows that fully
        fit, and draws a right-edge scroll indicator when the list overflows. For lists too large to keep
        in RAM, a <strong>windowed-items</strong> mode (<Code>itemsWindowFirst</Code> /{' '}
        <Code>itemsWindowCount</Code>) lets the app pass only the currently-visible slice — or a{' '}
        pull-based <Code>rowProvider(ctx, index, item)</Code> callback fills one row at a time as the
        component draws, so a caller never has to materialize the full <Code>ListItem</Code> array at
        all. Rows can be
        variable height — measured from the row's content and a minimum touch-target size — so{' '}
        <Code>ListNav</Code> reads back the measured layout to page correctly. <strong>Inline
        section-heading</strong> rows (whose current heading stays previewed at the top when the viewport
        clips it mid-section) and opt-in <strong>RTL row mirroring</strong> (icon and label move to the
        trailing edge, values to the leading edge) round out the model.
      </P>
      <CodeBlock lang="cpp">{`const uint16_t visible = freeink::ui::listVisibleRows(rect, theme.rowHeight);
topIndex = freeink::ui::listTopIndexFor(selectedIndex, topIndex, visible, count);

freeink::ui::ListProps props;
props.items = items;
props.count = count;            // total items, not just visible ones
props.topIndex = topIndex;      // first row drawn at the top of the rect
props.selectedIndex = selectedIndex;
props.action = ActionOpenBook;
freeink::ui::list(ui, rect, props);`}</CodeBlock>
      <P>
        <Code>listTopIndexFor</Code> scrolls the window the minimal amount to keep the selection
        visible and clamps to range, so GPIO up/down navigation gets correct scrolling for free.
      </P>
      <P>
        A set of selection helpers own the index math so apps don't re-derive it per input source, each
        returning whether the index changed (so the app only redraws on a real move):{' '}
        <Code>listClampedIndex(index, count)</Code> clamps to range;{' '}
        <Code>listSelectIndex(sel, requested, count)</Code> jumps to a row (a tap or gesture);{' '}
        <Code>listMoveIndex(sel, delta, count)</Code> steps with wraparound (GPIO up/down);{' '}
        <Code>listPageIndex(sel, deltaPages, count, pageItems)</Code> moves by a screenful without
        wrapping.
      </P>

      <H2>Styling and themes</H2>
      <P>
        Every interactive component resolves a <Code>StyleSet</Code> — one <Code>BoxStyle</Code>{' '}
        (background, foreground, border, radius, corner mask) per interaction state. Rounded looks are
        first-class: <Code>BoxStyle.radius</Code> applies to fills and borders, <Code>tabBar</Code>{' '}
        renders filled pill tabs, and <Code>ListProps.hugContents</Code> shrinks selection pills to the
        label width — no custom drawing code. Defaults are <strong>border-free</strong> for a cleaner
        1-bit look; <Code>plainStyles(foreground = black)</Code> is a one-call <Code>StyleSet</Code> for
        unstyled text, and <Code>outlinedButtonStyles(radius)</Code> gives outlined rounded buttons —
        drop either into <Code>theme.button</Code> via <Code>app.setTheme()</Code> to restyle every
        button at once.
      </P>
      <P>
        Theme ownership is split deliberately: <strong>the SDK owns the in-memory types</strong>{' '}
        (<Code>ThemeTokens</Code>, <Code>ThemeDocument</Code>, <Code>StyleSet</Code>,{' '}
        <Code>AssetResolver</Code>); <strong>apps own JSON and storage parsing</strong>. FreeInkUI
        never reads files, parses JSON or allocates — a firmware parses its theme files (with whatever
        JSON library and caching it already has) into <Code>ThemeTokens</Code> plus its own extension
        structs, then renders from those. App-only features live under{' '}
        <Code>extensions.&lt;namespace&gt;</Code>, so multiple firmwares can share one theme file.
      </P>

      <H2>Dark mode</H2>
      <P>
        Whole-UI inversion is one call at the draw-target level rather than per component.{' '}
        <Code>InvertedDrawTarget</Code> wraps any <Code>DrawTarget</Code> and flips every color drawn
        through it — black↔white, light↔dark gray, dithers included — so component defaults, theme
        styles and app-drawn chrome all invert together.
      </P>
      <CodeBlock lang="cpp">{`freeink::ui::DisplayTarget real(display.getFrameBuffer(), display.getDisplayWidth(),
                               display.getDisplayHeight(), display.getDisplayWidthBytes());
freeink::ui::InvertedDrawTarget target(real, settings.darkMode);
freeink::ui::Frame<32> ui(target, device, input, interactions);
// ... render exactly as in light mode ...`}</CodeBlock>
      <P>
        Flip <Code>target.setEnabled(...)</Code> from a setting and the next frame renders inverted;
        when disabled the wrapper is a pure passthrough. The screen clear stays app-owned (clear to
        black when inverted).
      </P>

      <H2>Rotation and scaling</H2>
      <P>
        Whole-screen rotation is inherited from the renderer: layout happens in logical coordinates,{' '}
        <Code>DeviceContext.orientation</Code> reports the active orientation, and the adapter maps to
        panel space. Per-element rotation (side-bezel button hints) rides on{' '}
        <Code>TextStyle.rotation</Code> for labels and the <Code>rotation</Code> parameter of{' '}
        <Code>DrawTarget::bitmap()</Code> for icons (<Code>CW90</Code>, <Code>R180</Code>,{' '}
        <Code>CCW90</Code>). Touch follows along: orientation mapping is SDK-owned, so{' '}
        <Code>touchToLogical()</Code> converts normalized panel-native portrait coordinates into the
        logical frame for any orientation (with <Code>flipX</Code> / <Code>flipY</Code> for mirrored
        panel mounting, a per-board property), and no app re-derives the transform by hand. Smaller
        displays scale through <strong>layout, not transforms</strong> —
        rects and flex splits adapt, themes override sizes per device, and font slots bind smaller font
        ids, since fractional glyph scaling produces mush on a 1-bit panel. The board profile carries a{' '}
        <Code>uiScale</Code> multiplier (<A href="/docs/lib-board">BoardConfig</A>) the app folds into its
        theme metrics and minimum touch sizes — a big finger-driven touch panel like the Sticky bumps
        chrome and fonts up, a button-driven e-ink reader leaves it at 1.0. Bitmaps do scale: every{' '}
        <Code>BitmapMode</Code> (Center, Stretch, Contain, Cover, Tile, TileX, TileY) runs through a
        shared nearest-neighbor sampler, and <A href="/docs/lib-icons">icons</A> ship per size so a
        scaled-up UI gets a genuinely higher-resolution asset rather than a blocky upscale.
      </P>

      <H2>Adapters</H2>
      <P>
        FreeInkUI itself has no dependencies, and the built-in <Code>DisplayTarget</Code> renderer
        (above) needs no bridge at all. These optional header-only adapters wire it to an app's existing
        stacks instead, and only compile in firmwares that include them.
      </P>
      <Table
        head={['Adapter', 'Bridges']}
        rows={[
          [
            <Code key="a">FreeInkUIGfxRenderer.h</Code>,
            <><Code>GfxRendererTarget</Code>, a <Code>DrawTarget</Code> over the <Code>GfxRenderer</Code> drawing library: dither-mapped colors, per-corner rounded rects, and text measurement/truncation/wrapping through the renderer's own pipeline. <Code>deviceContext()</Code> derives screen size and orientation.</>,
          ],
          [
            <Code key="b">FreeInkUIInputManager.h</Code>,
            <>Builds the per-frame <Code>InputSnapshot</Code> from the SDK's <A href="/docs/lib-input">InputManager</A> via <Code>snapshotFrom(inputManager)</Code>. <Code>ButtonBindings</Code> overrides the default UP/DOWN→focus, LEFT/RIGHT→prev/next, CONFIRM/BACK mapping per board. An orientation-aware <Code>snapshotFrom(input, device, flipX, flipY)</Code> overload returns taps already mapped to the logical frame.</>,
          ],
        ]}
      />
      <P>
        Writing your own <Code>DrawTarget</Code> is small: implement the drawing primitives over your
        renderer (fills with per-corner radius masks, <Code>line()</Code>, <Code>triangle()</Code>,{' '}
        <Code>text()</Code>, <Code>bitmap()</Code>). You do <strong>not</strong> have to write text
        layout — <Code>layoutText()</Code> is an SDK-owned algorithm (greedy word wrap, hard{' '}
        <Code>\n</Code> breaks, character breaking for over-wide words, ellipsis truncation, alignment
        and vertical centering) built only on your <Code>measureText</Code>, so a target's{' '}
        <Code>text()</Code> reduces to drawing the emitted single-line runs. Targets that already have a
        native bidi/kerning-aware wrapping pipeline (like the <Code>GfxRenderer</Code> adapter) keep
        using their own.
      </P>
      <P>
        So existing fonts, bidi, localization and page rendering stay where they are — FreeInkUI does
        not translate strings (apps pass already-localized, borrowed strings) and large image decoding
        stays app/renderer-owned.
      </P>

      <H2>FreeInkUI vs LVGL</H2>
      <P>
        <A href="https://lvgl.io/docs/latest/">LVGL</A> is the broader general-purpose embedded GUI
        stack — a retained object tree, themes, animation/timer machinery, flex/grid layout, many
        widgets, and broad display/input portability (including real 1-bpp monochrome). The case for
        FreeInkUI isn't that LVGL can't do e-paper; it's that FreeInkUI is <strong>smaller, more direct,
        and opinionated around FreeInk e-paper firmware</strong>: it draws straight into{' '}
        <Code>FreeInkDisplay</Code> with fixed-capacity routing and no heap-owned object tree, and ships
        reader-specific surfaces out of the box.
      </P>
      <Table
        head={['Reach for LVGL when…', 'Reach for FreeInkUI when…']}
        rows={[
          ['You need a mature retained GUI toolkit — broad widget coverage, animations, themes, flex/grid layout.', 'You want a small immediate-mode layer with fixed-capacity routing and no heap-owned object tree.'],
          ['Your product targets many display technologies, or already has an LVGL driver/input stack.', 'Your product is centered on FreeInk e-paper boards — partial/full refresh, ghosting, reader chrome, tap zones, board capabilities.'],
          ['You need LVGL extras: calendar, chart, meter, spinner, image decoders, IME, demos.', 'You need reader surfaces out of the box: book cards, cover grids/carousels, status chrome, tap zones, e-ink-safe dialogs, generated 1-bit previews.'],
          ['You can pay the RAM / code cost of a general GUI runtime.', 'You want borrowed strings/assets, freestanding C++17, host tests, static screen generation, and predictable per-frame drawing.'],
        ]}
      />
      <H3>LVGL widget parity</H3>
      <P>
        For teams mapping from LVGL, the equivalent FreeInkUI surface in e-paper-specific names.
        “Primitive” means the operation lives directly on <Code>DrawTarget</Code>; otherwise FreeInkUI
        offers a reader-focused component rather than a generic clone.
      </P>
      <Table
        head={['LVGL widget family', 'FreeInkUI coverage']}
        rows={[
          ['Base object / container', 'Frame, Stack, Screen, FreeInkApp — immediate-mode rather than retained objects'],
          ['Label', 'Primitive: DrawTarget::text; used by header, statusBar, rows, dialogs'],
          ['Image / canvas / line', 'Primitive: bitmap, fill, stroke, line, triangle; DisplayTarget renders into the 1-bit framebuffer'],
          ['Button', 'button, gestureBar, FooterAction / FooterProps'],
          ['Button matrix / keyboard', 'keyGrid, keyboard, qwertyKeyboard — built-in Latin (QWERTY, AZERTY, QWERTZ, Spanish), Cyrillic (Russian, Ukrainian, Belarusian, Kazakh), Greek and Hebrew + Arabic (RTL) layouts, with a script-switch key'],
          ['Checkbox', 'checkbox'],
          ['Switch', 'toggleRow'],
          ['Slider', 'slider; discrete setting changes use stepperRow'],
          ['Bar / progress', 'progressBar, reader/status progress'],
          ['Text area', 'textField + keyboard / qwertyKeyboard; intentionally simple, app owns the editing buffer and text insertion'],
          ['Dropdown / roller / select', 'dropdown, radioGroup, contextMenu'],
          ['List / menu', 'list, settingRow, contextMenu'],
          ['Tabview / tileview / window', 'tabBar, readerChrome, app-level Screen composition'],
          ['Table', 'table'],
          ['Message box / dialog', 'popup, toast, messagePanel, optionDialog'],
          ['Chart / meter', 'metricCard, progressBar; generic chart/meter widgets are not first-class yet'],
          ['Calendar / spinner / arc / animation extras', 'Not first-class; add as app components when a specific e-paper product needs them'],
          ['E-reader / library surfaces', 'tapZones, readerChrome, bookCard, coverGrid, coverCarousel, batteryIndicator'],
        ]}
      />

      <Callout title="Adopting it incrementally">
        <p>
          Port one screen of chrome first — a status bar + content slot + control bar split is a good
          proof of pipeline — then move shared surfaces screen-by-screen (headers, lists, button hints,
          popups, keyboards). Each port deletes the hand-rolled layout code it replaces. App-specific
          page rendering (book text layout, image decoding) stays app-owned: FreeInkUI hands the app a
          computed slot rect and the app renders into it. See the{' '}
          <A href="https://github.com/Free-Ink/freeink-sdk/blob/main/docs/freeink-ui.md">full FreeInkUI guide</A>.
        </p>
      </Callout>
    </>
  )
}
