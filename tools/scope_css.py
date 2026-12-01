"""Compile NidusLab-website's CSS into one file scoped to `.nl`, so its sections can sit inside the root
landing page without touching the root header, footer, Bootstrap, or the root sections kept on the page.

Rules:
  - every selector gets the `.nl ` ancestor; :root / html / body become `.nl` itself;
  - html-level state classes (.js, .no-motion, .is-hidden) stay on html: `.js .nl …`;
  - the NidusLab colour theme is fixed: [data-brand='lab'] rules apply inside .nl, NidusERP-only rules are dropped;
  - class names that also exist in the root CSS or Bootstrap are renamed nl-<name> (markup is renamed to match);
  - @keyframes are renamed nl-<name>; font URLs point back into NidusLab-website/assets/fonts.
"""
import re, sys, pathlib

SITE = pathlib.Path(sys.argv[1])          # NidusLab-website
OUT = pathlib.Path(sys.argv[2])           # css/nidus.css
FILES = ['tokens.css', 'base.css', 'layout.css', 'components.css', 'map.css', 'motion.css', 'pages/home.css']
RENAME = ['section-head--left', 'section-head', 'site-footer', 'site-nav', 'skip-link', 'icon-tile', 'container',
          'eyebrow', 'section', 'badge', 'brand', 'hero', 'btn']
HTML_STATE = ('.js', '.no-motion', '.is-hidden')

src = '\n'.join(f'/* ── {f} ── */\n' + (SITE / 'assets/css' / f).read_text(encoding='utf-8') for f in FILES)
src = re.sub(r'/\*.*?\*/', '', src, flags=re.S)

keyframes = set(re.findall(r'@keyframes\s+([\w-]+)', src))


def rename_classes(sel):
    for c in RENAME:
        sel = re.sub(r'\.' + re.escape(c) + r'(?![\w-])', '.nl-' + c, sel)
    return sel


def scope_selector(sel):
    s = sel.strip()
    if not s:
        return None
    if "[data-brand='erp']" in s or ":root:not([data-brand='lab'])" in s or 'lenis' in s or 'theme-toggle' in s:
        return None
    s = s.replace("[data-brand='lab']", ':root')
    s = rename_classes(s)
    m = re.match(r'(:root|html|body)(?![\w-])', s)
    if m:
        rest = s[m.end():]
        if rest.startswith(' body'):
            rest = rest[5:]
        return '.nl' + rest
    for st in HTML_STATE:
        if re.match(re.escape(st) + r'(?![\w-])', s):
            rest = s[len(st):]
            if rest.startswith(' '):
                return f'{st} .nl{rest}'
            return None  # compound on html itself (e.g. .js.foo) — not used by the sections
    return '.nl ' + s


def fix_decls(body):
    def anim(m):
        val = m.group(2)
        for k in keyframes:
            val = re.sub(r'(?<![\w-])' + re.escape(k) + r'(?![\w-])', 'nl-' + k, val)
        return m.group(1) + val
    body = re.sub(r'(animation(?:-name)?\s*:)([^;}]*)', anim, body)
    body = body.replace("url('../fonts/", "url('../NidusLab-website/assets/fonts/")
    return body


def parse(text):
    """Yield (prelude, body) for top-level blocks, body raw (with nested braces)."""
    i, n = 0, len(text)
    while i < n:
        j = text.find('{', i)
        if j == -1:
            break
        prelude = text[i:j].strip()
        depth, k = 1, j + 1
        while depth and k < n:
            if text[k] == '{':
                depth += 1
            elif text[k] == '}':
                depth -= 1
            k += 1
        yield prelude, text[j + 1:k - 1]
        i = k


def compile_block(text, indent=''):
    out = []
    for prelude, body in parse(text):
        if prelude.startswith('@keyframes'):
            name = prelude.split()[1]
            out.append(f'{indent}@keyframes nl-{name} {{{body}}}')
        elif prelude.startswith('@font-face'):
            out.append(f'{indent}@font-face {{{fix_decls(body)}}}')
        elif prelude.startswith('@media') or prelude.startswith('@supports'):
            inner = compile_block(body, indent + '  ')
            if inner.strip():
                out.append(f'{indent}{prelude} {{\n{inner}\n{indent}}}')
        elif prelude.startswith('@'):
            out.append(f'{indent}{prelude} {{{body}}}')
        else:
            sels = [scope_selector(s) for s in prelude.split(',')]
            sels = [s for s in sels if s]
            if not sels:
                continue
            body = fix_decls(body)
            if sels == ['.nl']:
                body = re.sub(r'\s*min-height:\s*100vh;', '', body)  # was body's rule; each .nl wrapper is not a page
            out.append(f'{indent}{(",\n" + indent).join(sels)} {{{body}}}')
    return '\n'.join(out)


css = compile_block(src)
css = re.sub(r'\n\s*\n+', '\n', css)

EXTRA = '''
/* The Products strip is as wide as the page; only its panel takes clicks, so the page beside it stays usable
   and a click there closes the menu. */
.nl .mega {
  pointer-events: none;
}
.nl .mega__panel {
  pointer-events: auto;
}
/* Ecosystem section: the Nidus Ecosystem logo above the heading, in a round badge like the hero map's hub. */
.nl .eco-badge {
  display: grid;
  place-items: center;
  width: 72px;
  height: 72px;
  margin: 0 auto 1.1rem;
  border: 1px solid hsl(var(--color-product-eco) / 0.35);
  border-radius: 50%;
  background: hsl(var(--color-card));
  box-shadow: var(--shadow-lg), 0 0 0 6px hsl(var(--color-product-eco) / 0.08);
}
.nl .eco-badge img {
  width: 40px;
  height: 40px;
  filter: drop-shadow(0 6px 10px hsl(var(--color-eco-navy) / 0.16));
}
/* Navbar buttons as on niduslab.com: black "Let's Talk" pill with a purple arrow circle, outlined "Login" pill
   (a link to the main site's login page). Sized to the 4rem bar. */
.nl .nbtn-talk {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  height: 40px;
  padding: 4px 4px 4px 18px;
  border-radius: 999px;
  background: #0b0b14;
  color: #fff;
  font-size: var(--text-sm);
  font-weight: 500;
  white-space: nowrap;
  transition: background-color var(--dur-fast), box-shadow var(--dur-hover), transform var(--dur-hover);
}
.nl .nbtn-talk:hover {
  background: #2a2a2a;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
  transform: translateY(-1px);
}
.nl .nbtn-talk__ico {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: hsl(var(--color-primary));
  transition: transform var(--dur-hover);
}
.nl .nbtn-talk:hover .nbtn-talk__ico {
  transform: translateX(2px);
}
.nl .nbtn-talk__ico svg {
  width: 16px;
  height: 16px;
}
.nl .nbtn-login {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  height: 40px;
  padding: 0 22px;
  border: 1.5px solid #090980;
  border-radius: 999px;
  background: #fff;
  color: #0b0b14;
  font-size: var(--text-sm);
  font-weight: 500;
  white-space: nowrap;
  transition: box-shadow var(--dur-hover), transform var(--dur-hover);
}
.nl .nbtn-login:hover {
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.12);
  transform: translateY(-1px);
}
.nl .nbtn-talk:focus-visible,
.nl .nbtn-login:focus-visible {
  outline: 2px solid hsl(var(--color-primary));
  outline-offset: 2px;
}
.nl .site-nav__end {
  gap: 0.6rem;
}
/* In the phone menu: full width at the end */
.nl .nbtn-talk--block {
  justify-content: space-between;
  width: 100%;
  height: 48px;
  margin-top: 0.75rem;
  padding-left: 20px;
  font-size: var(--text-base);
}
/* Navbar menus fade in, and fade out before they hide (js/main-nav.js adds .is-closing). */
.nl .mega__panel,
.nl .menu__panel {
  animation: nl-menu-in 0.22s var(--ease-out) both;
}
.nl .mega.is-closing .mega__panel,
.nl .menu__panel.is-closing {
  animation: nl-menu-out 0.18s ease-in both;
  pointer-events: none;
}
@keyframes nl-menu-in {
  from { opacity: 0; transform: translateY(6px); }
}
@keyframes nl-menu-out {
  to { opacity: 0; transform: translateY(6px); }
}
@media (prefers-reduced-motion: reduce) {
  .nl .mega__panel,
  .nl .menu__panel,
  .nl .mega.is-closing .mega__panel,
  .nl .menu__panel.is-closing {
    animation: none;
  }
}
/* Navbar: seven links (Tech Summit added), so on narrow desktops the logo keeps its width
   and the links sit a little closer. */
@media (min-width: 1180px) and (max-width: 1319px) {
  .nl .site-nav__start {
    flex: 0 0 auto;
  }
  .nl .site-nav__links {
    gap: 1rem;
  }
}
.nl .map__node.is-faded .logo-tile {
  opacity: 0.85;
}
/* Direction: the highlighted line ends in an arrow (marker in index.html); the other lines step back. */
.nl .map__edge-active {
  marker-end: url(#nl-flow-arrow);
}
/* The grey base lines are hidden (owner, 2026-11-30: too many lines); only the coloured line of the selected
   product shows, with its arrow, plus the dashed spokes to the hub. */
.nl .map__edge,
.nl .map__edge.is-dim {
  opacity: 0;
}
/* Planned links (coming-soon products) show as a light violet dashed line, not grey. */
.nl .map__edge-active[data-hue='cart'],
.nl .map__edge-active[data-hue='soon'] {
  stroke: hsl(var(--color-primary) / 0.45);
}
.nl .map__spoke {
  opacity: 0.35;
}
.nl .map__spoke.is-on {
  opacity: 1;
}
/* Industries cards (NidusLab-website design): the ↗ arrow top right, as on the industry links before. */
.nl .ind-card:hover .indf__go {
  transform: translate(2px, -2px);
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
}
/* iALab: NidusLab's AI Lab, highlighted on the map and in the product grid (owner, 2026-11-29). */
.nl .hue-ialab {
  --pa: var(--color-primary);
  --pa-ink: var(--color-primary);
}
.nl .map__node.hue-ialab .logo-tile {
  border: 2px solid hsl(var(--color-primary));
  transform: scale(1.18);
  box-shadow: 0 0 0 5px hsl(var(--color-primary) / 0.16), 0 10px 26px -8px hsl(var(--color-primary) / 0.55);
}
.nl .map__node.hue-ialab.is-faded .logo-tile {
  opacity: 1;
}
.nl .map__node.hue-ialab .map__name {
  font-weight: 700;
  color: hsl(var(--color-primary));
}
@media (prefers-reduced-motion: no-preference) {
  .nl .map__node.hue-ialab .logo-tile {
    animation: nl-ialab-glow 2.8s ease-in-out infinite;
  }
}
@keyframes nl-ialab-glow {
  0%, 100% { box-shadow: 0 0 0 5px hsl(var(--color-primary) / 0.16), 0 10px 26px -8px hsl(var(--color-primary) / 0.55); }
  50% { box-shadow: 0 0 0 11px hsl(var(--color-primary) / 0.06), 0 10px 30px -6px hsl(var(--color-primary) / 0.7); }
}
.nl .product-card.hue-ialab {
  border: 2px solid hsl(var(--color-primary));
  background: linear-gradient(160deg, hsl(var(--color-accent)) 0%, hsl(var(--color-card)) 55%);
  box-shadow: 0 20px 48px -22px hsl(var(--color-primary) / 0.6);
}
/* "One ecosystem" section as a journey: a timeline of the main flow with labelled links, then the layers that work
   across it. (No second map: the hero has the page's one animated map.) */
.nl .journey + .actions {
  margin-top: 3rem;
}
.nl .journey__track {
  --logo: 76px;
  position: relative;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 2rem;
  padding: 0;
}
/* The line through the logos, drawn as moving dashes (direction: left to right). */
.nl .journey__track::before {
  content: '';
  position: absolute;
  top: calc(var(--logo) / 2);
  left: 16.66%;
  right: 16.66%;
  height: 3px;
  border-radius: 3px;
  background: repeating-linear-gradient(90deg, hsl(var(--color-primary) / 0.55) 0 10px, transparent 10px 18px);
}
@media (prefers-reduced-motion: no-preference) {
  .nl .journey__track::before {
    animation: nl-journey-flow 1.2s linear infinite;
  }
}
@keyframes nl-journey-flow {
  to { background-position: 18px 0; }
}
.nl .journey__step {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.nl .journey__logo {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: var(--logo);
  height: var(--logo);
  padding: 14px;
  border: 1px solid hsl(var(--color-border));
  border-radius: 22px;
  background: hsl(var(--color-card));
  box-shadow: 0 0 0 6px hsl(var(--color-background)), var(--shadow-lg);
  transition: transform var(--dur-hover) var(--ease-out);
}
.nl .journey__step:hover .journey__logo {
  transform: translateY(-4px);
}
.nl .journey__logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.nl .journey__num {
  margin-top: 1.1rem;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: hsl(var(--color-primary));
}
.nl .journey__title {
  margin-top: 0.35rem;
  font-size: var(--text-xl);
  font-weight: 600;
}
.nl .journey__product {
  margin-top: 0.1rem;
  font-size: var(--text-sm);
  font-weight: 600;
  color: hsl(var(--color-muted-foreground));
}
.nl .journey__text {
  max-width: 16rem;
  margin-top: 0.6rem;
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
/* What passes to the next step, sitting on the line between two logos. */
.nl .journey__pass {
  position: absolute;
  top: calc(var(--logo) / 2);
  left: calc(100% + 1rem);
  z-index: 2;
  padding: 0.25rem 0.7rem;
  border-radius: 999px;
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
  transform: translate(-50%, -50%);
  box-shadow: 0 6px 16px -6px hsl(var(--color-primary) / 0.6);
}
.nl .journey__pass::after {
  content: ' →';
}
/* The layers that work across the flow. */
.nl .journey__layers {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem;
  margin-top: 3.5rem;
}
.nl .jcard {
  display: flex;
  flex-direction: column;
  padding: 1.5rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: var(--radius-2xl);
  background: hsl(var(--color-card));
  box-shadow: var(--shadow-sm);
  transition: transform var(--dur-hover) var(--ease-std), box-shadow var(--dur-hover) var(--ease-std);
}
.nl .jcard:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-lg);
}
.nl .jcard--ai {
  border: 0;
  background:
    radial-gradient(circle at 90% 10%, hsl(0 0% 100% / 0.18), transparent 45%),
    linear-gradient(135deg, hsl(var(--color-primary)), hsl(258 85% 66%));
  color: hsl(var(--color-primary-foreground));
  box-shadow: 0 24px 50px -24px hsl(var(--color-primary) / 0.8);
}
.nl .jcard__head {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
.nl .jcard__logo {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
  padding: 7px;
  border: 1px solid hsl(var(--color-border));
  border-radius: 14px;
  background: hsl(var(--color-card));
}
.nl .jcard--ai .jcard__logo {
  width: 72px;
  border: 0;
}
.nl .jcard__logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.nl .jcard__logo--code {
  border-color: hsl(var(--color-accent-warm) / 0.4);
  background: hsl(var(--color-accent-warm) / 0.12);
  color: hsl(var(--color-accent-warm-ink));
  font-family: var(--font-mono);
  font-weight: 700;
}
.nl .jcard__kicker {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: hsl(var(--color-primary));
}
.nl .jcard--ai .jcard__kicker {
  color: hsl(0 0% 100% / 0.85);
}
.nl .jcard__title {
  margin-top: 1rem;
  font-size: var(--text-xl);
  font-weight: 600;
}
.nl .jcard__text {
  margin-top: 0.5rem;
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
.nl .jcard--ai .jcard__text {
  color: hsl(0 0% 100% / 0.88);
}
.nl .jcard__chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: auto;
  padding-top: 1.1rem;
}
.nl .jcard__chips span {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  background: hsl(0 0% 100% / 0.18);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
/* Tablets and phones: a vertical timeline. Each step draws its own line segment down to the next logo (so the line
   ends at the last logo), and the "what passes" chip sits in the text column under the step, never on the line. */
@media (max-width: 899px) {
  .nl .journey__track {
    --logo: 60px;
    --gap: 2.25rem;
    grid-template-columns: 1fr;
    gap: var(--gap);
  }
  .nl .journey__track::before {
    display: none;
  }
  .nl .journey__step {
    display: grid;
    grid-template-columns: var(--logo) minmax(0, 1fr);
    column-gap: 1.1rem;
    align-items: start;
    text-align: left;
  }
  .nl .journey__step:not(:last-child)::before {
    content: '';
    position: absolute;
    top: calc(var(--logo) + 6px);
    bottom: calc(-1 * var(--gap) - 6px);
    left: calc(var(--logo) / 2 - 1.5px);
    width: 3px;
    border-radius: 3px;
    background: repeating-linear-gradient(180deg, hsl(var(--color-primary) / 0.55) 0 10px, transparent 10px 18px);
  }
  .nl .journey__logo {
    z-index: 1;
    grid-row: 1 / span 5;
    padding: 11px;
    border-radius: 18px;
  }
  .nl .journey__num,
  .nl .journey__title,
  .nl .journey__product,
  .nl .journey__text,
  .nl .journey__pass {
    grid-column: 2;
    max-width: none;
  }
  .nl .journey__num {
    margin-top: 0.2rem;
  }
  .nl .journey__pass {
    position: static;
    justify-self: start;
    margin-top: 0.8rem;
    transform: none;
  }
  .nl .journey__pass::before {
    content: '↓ ';
  }
  .nl .journey__pass::after {
    content: ' to next step';
    text-transform: none;
    letter-spacing: 0;
    opacity: 0.85;
  }
  .nl .journey__layers {
    grid-template-columns: 1fr 1fr;
  }
  .nl .jcard--ai {
    grid-column: 1 / -1;
  }
}
/* The vertical line moves too (downward, like the desktop line moves left to right). */
@media (max-width: 899px) and (prefers-reduced-motion: no-preference) {
  .nl .journey__step:not(:last-child)::before {
    animation: nl-journey-flow-down 1.2s linear infinite;
  }
}
@keyframes nl-journey-flow-down {
  to { background-position: 0 18px; }
}
@media (max-width: 599px) {
  .nl .journey__layers {
    grid-template-columns: 1fr;
  }
}
/* Industry finder (#industries): big industry tiles, then the chosen industry's products, custom systems and AI. */
.nl .indf__tabs {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 0.85rem;
}
.nl .indf__tab {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3rem;
  padding: 1.15rem 1.15rem 1.05rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: var(--radius-2xl);
  background: hsl(var(--color-card));
  text-align: left;
  box-shadow: var(--shadow-xs);
  transition: transform var(--dur-hover) var(--ease-out), border-color var(--dur-fast), box-shadow var(--dur-hover), background-color var(--dur-fast), color var(--dur-fast);
}
.nl .indf__icon {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin-bottom: 0.5rem;
  border-radius: 14px;
  background: hsl(var(--color-accent));
  color: hsl(var(--color-primary));
  transition: background-color var(--dur-fast), color var(--dur-fast);
}
.nl .indf__icon svg {
  width: 28px;
  height: 28px;
}
.nl .indf__name {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 700;
  line-height: 1.15;
  letter-spacing: -0.015em;
}
.nl .indf__hint {
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
.nl .indf__tab:hover {
  transform: translateY(-3px);
  border-color: hsl(var(--color-primary) / 0.4);
  box-shadow: var(--shadow-lg);
}
.nl .indf__tab[aria-selected='true'] {
  border-color: transparent;
  background: linear-gradient(135deg, hsl(var(--color-primary)), hsl(258 85% 64%));
  color: hsl(var(--color-primary-foreground));
  box-shadow: 0 18px 36px -18px hsl(var(--color-primary) / 0.75);
}
.nl .indf__tab[aria-selected='true'] .indf__icon {
  background: hsl(0 0% 100% / 0.18);
  color: hsl(var(--color-primary-foreground));
}
.nl .indf__tab[aria-selected='true'] .indf__hint {
  color: hsl(0 0% 100% / 0.85);
}
.nl .indf__panels {
  margin-top: 1.25rem;
}
.nl .indf__panel {
  padding: clamp(1.25rem, 3vw, 2rem);
  border: 1px solid hsl(var(--color-border));
  border-radius: var(--radius-3xl);
  background: hsl(var(--color-card));
  box-shadow: var(--shadow-md);
}
.nl .indf__panel + .indf__panel {
  margin-top: 1rem; /* without JS all panels show, stacked */
}
@media (prefers-reduced-motion: no-preference) {
  .nl .indf__panel.is-entering {
    animation: nl-fade-up 0.35s var(--ease-out);
  }
}
.nl .indf__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem 2rem;
  padding-bottom: 1.25rem;
  border-bottom: 1px solid hsl(var(--color-border));
}
.nl .indf__title {
  font-size: clamp(1.5rem, 2.4vw, 1.9rem);
  font-weight: 700;
}
.nl .indf__lede {
  max-width: 38rem;
  margin-top: 0.4rem;
  font-size: var(--text-lede);
  color: hsl(var(--color-muted-foreground));
}
.nl .indf__cols {
  display: grid;
  grid-template-columns: 1.2fr 1fr 1fr;
  gap: 2rem;
  margin-top: 1.5rem;
}
.nl .indf__label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.85rem;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: hsl(var(--color-muted-foreground));
}
.nl .indf__label svg {
  width: 15px;
  height: 15px;
}
.nl .indf__prods {
  display: grid;
  gap: 0.55rem;
}
.nl .indf__prod {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 0.75rem 0.55rem 0.55rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: var(--radius-xl);
  background: hsl(var(--color-background));
  transition: border-color var(--dur-fast), box-shadow var(--dur-hover), transform var(--dur-hover) var(--ease-out);
}
.nl .indf__prod:hover {
  transform: translateY(-2px);
  border-color: hsl(var(--pa) / 0.6);
  box-shadow: var(--shadow-md);
}
.nl .indf__prod-text {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
}
.nl .indf__prod-name {
  font-family: var(--font-display);
  font-weight: 600;
}
.nl .indf__prod-desc {
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
}
.nl .indf__ai {
  padding: 1.15rem;
  border: 1px solid hsl(var(--color-primary) / 0.2);
  border-radius: var(--radius-2xl);
  background: linear-gradient(160deg, hsl(var(--color-accent)), hsl(var(--color-card)));
}
.nl .indf__ai .indf__label {
  color: hsl(var(--color-primary));
}
.nl .indf__note {
  margin-top: 1.75rem;
  text-align: center;
  color: hsl(var(--color-muted-foreground));
}
.nl .indf__note .arrow-link {
  margin-left: 0.35rem;
}
@media (max-width: 1023px) {
  .nl .indf__cols {
    grid-template-columns: 1fr 1fr;
  }
  .nl .indf__ai {
    grid-column: 1 / -1;
  }
}
@media (max-width: 767px) {
  .nl .indf__tabs {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .nl .indf__cols {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 479px) {
  .nl .indf__tab {
    padding: 0.9rem;
  }
  .nl .indf__icon {
    width: 44px;
    height: 44px;
  }
  .nl .indf__icon svg {
    width: 24px;
    height: 24px;
  }
  .nl .indf__name {
    font-size: 1.1rem;
  }
  .nl .indf__hint {
    display: none;
  }
}
/* Industry cards are links now: a small arrow shows they open a page. */
.nl a.indf__tab {
  position: relative;
  color: inherit;
}
.nl .indf__go {
  position: absolute;
  top: 1.15rem;
  right: 1.15rem;
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 999px;
  background: hsl(var(--color-accent));
  color: hsl(var(--color-primary));
  transition: transform var(--dur-hover) var(--ease-out), background-color var(--dur-fast), color var(--dur-fast);
}
.nl .indf__go svg {
  width: 16px;
  height: 16px;
}
.nl a.indf__tab:hover .indf__go {
  transform: translateX(3px);
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
}
.nl a.indf__tab[aria-current='page'] {
  border-color: transparent;
  background: linear-gradient(135deg, hsl(var(--color-primary)), hsl(258 85% 64%));
  color: hsl(var(--color-primary-foreground));
}
.nl a.indf__tab[aria-current='page'] .indf__icon {
  background: hsl(0 0% 100% / 0.18);
  color: hsl(var(--color-primary-foreground));
}
.nl a.indf__tab[aria-current='page'] .indf__hint {
  color: hsl(0 0% 100% / 0.85);
}

/* How we work: the after-launch support journey, under the launch steps (merged from the Support section). */
.nl .after {
  margin-top: 3rem;
}
.nl .after__label {
  display: flex;
  align-items: center;
  gap: 1rem;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 600;
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: hsl(var(--color-primary));
}
.nl .after__label::before,
.nl .after__label::after {
  content: '';
  flex: 1;
  height: 1px;
  background: hsl(var(--color-border));
}
.nl .after__grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1.5rem 2rem;
  margin-top: 1.75rem;
}
.nl .after__item {
  display: flex;
  align-items: flex-start;
  gap: 0.9rem;
}
.nl .after__title {
  font-size: var(--text-base);
  font-weight: 600;
}
.nl .after__text {
  margin-top: 0.2rem;
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
@media (max-width: 1023px) {
  .nl .after__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 599px) {
  .nl .after__grid {
    grid-template-columns: 1fr;
  }
}
/* AI Lab (#ai-lab): iALab in the always-dark band, copy + capabilities beside a live agent chat. */
.nl .ailab__grid {
  align-items: center;
}
.nl .ailab__caps {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.25rem 1.5rem;
  margin-top: 2rem;
}
.nl .ailab__cap {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
}
.nl .ailab__cap-title {
  font-size: var(--text-base);
  font-weight: 600;
}
.nl .ailab__cap-text {
  margin-top: 0.2rem;
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
.nl .ai-chat {
  overflow: hidden;
  border: 1px solid hsl(var(--color-border));
  border-radius: var(--radius-3xl);
  background: hsl(var(--color-card));
  box-shadow: 0 30px 60px -30px hsl(0 0% 0% / 0.6);
}
.nl .ai-chat-bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.95rem 1.15rem;
  border-bottom: 1px solid hsl(var(--color-border));
}
.nl .ai-chat-avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 64px;
  height: 38px;
  padding: 6px 8px;
  border-radius: 10px;
  background: #fff;
}
.nl .ai-chat-avatar img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.nl .ai-chat-who {
  flex: 1;
  min-width: 0;
}
.nl .ai-chat-name {
  font-weight: 600;
}
.nl .ai-chat-sub {
  overflow: hidden;
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
  white-space: nowrap;
  text-overflow: ellipsis;
}
.nl .ai-chat-online {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 600;
  text-transform: uppercase;
  color: hsl(var(--color-success));
}
.nl .ai-chat-online::before {
  content: '';
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}
/* Messages stack from the bottom, like a real chat */
.nl .ai-chat-log {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 0.75rem;
  height: 21rem;
  overflow: hidden;
  padding: 1.25rem 1.15rem;
  transition: opacity 0.35s;
}
.nl .ai-chat-log.is-leaving {
  opacity: 0;
}
.nl .ai-msg {
  max-width: 86%;
  padding: 0.7rem 0.95rem;
  border-radius: 16px;
  font-size: var(--text-sm);
  line-height: 1.5;
}
.nl .ai-msg--user {
  align-self: flex-end;
  border-bottom-right-radius: 5px;
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
}
.nl .ai-msg--agent {
  align-self: flex-start;
  border: 1px solid hsl(var(--color-border));
  border-bottom-left-radius: 5px;
  background: hsl(var(--color-foreground) / 0.05);
}
.nl .ai-steps {
  display: grid;
  gap: 0.4rem;
  padding-left: 0.2rem;
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
}
.nl .ai-steps li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.nl .ai-steps li::before {
  content: '';
  flex-shrink: 0;
  width: 13px;
  height: 13px;
  border: 2px solid hsl(var(--color-primary) / 0.3);
  border-top-color: hsl(var(--color-primary));
  border-radius: 50%;
}
@media (prefers-reduced-motion: no-preference) {
  .nl .ai-steps li:not(.is-done)::before {
    animation: nl-orbit-spin 0.8s linear infinite;
  }
}
.nl .ai-steps li.is-done::before {
  border: 0;
  background: hsl(var(--color-success)) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 12l5 5L20 7'/%3E%3C/svg%3E") center / 9px no-repeat;
}
.nl .ai-cite {
  align-self: flex-start;
  padding: 0.25rem 0.65rem;
  border: 1px dashed hsl(var(--color-border));
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  color: hsl(var(--color-muted-foreground));
}
.nl .ai-action {
  align-self: flex-start;
  padding: 0.45rem 0.95rem;
  border-radius: var(--radius-md);
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
  font-size: var(--text-xs);
  font-weight: 600;
}
.nl .ai-chat-input {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin: 0 1.15rem 1.15rem;
  padding: 0.5rem 0.5rem 0.5rem 1rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: 999px;
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
  transition: border-color var(--dur-fast), color var(--dur-fast);
}
.nl .ai-chat-input.is-typing {
  border-color: hsl(var(--color-primary) / 0.6);
  color: hsl(var(--color-foreground));
}
.nl .ai-chat-send {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
}
.nl .ai-chat-send svg {
  width: 16px;
  height: 16px;
}
.nl .ailab__facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.5rem;
  margin-top: 1rem;
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
.nl .ailab__facts li::before {
  content: '✓';
  margin-right: 0.4rem;
  color: hsl(var(--color-success));
  font-weight: 700;
}
@media (max-width: 599px) {
  .nl .ailab__caps {
    grid-template-columns: 1fr;
  }
  .nl .ai-chat-log {
    height: 23rem;
  }
}
/* Case studies: the client numbers sit under the heading (merged from the former Proof section). */
.nl .case-metrics {
  margin-bottom: 2.5rem;
  padding-inline: 1.5rem;
  border-radius: var(--radius-2xl);
}
/* How we work: the six facts in two even rows of three. */
.nl #why .trust {
  display: grid;
  grid-template-columns: repeat(3, auto);
  justify-content: center;
  gap: 0.85rem 2.25rem;
}
@media (max-width: 899px) {
  .nl #why .trust {
    grid-template-columns: repeat(2, auto);
  }
}
@media (max-width: 559px) {
  .nl #why .trust {
    grid-template-columns: 1fr;
    justify-content: start;
  }
}
/* Case studies, testimonials and FAQ in this design (this page's content). */
.nl .case-grid {
  margin-top: 2rem;
}
.nl .case {
  padding: 0;
  overflow: hidden;
}
.nl .case__media {
  margin: 0;
  overflow: hidden;
  border-bottom: 1px solid hsl(var(--color-border));
  background: hsl(var(--color-accent));
}
.nl .case__media img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  transition: transform 0.6s var(--ease-out);
}
.nl .case:hover .case__media img {
  transform: scale(1.04);
}
.nl .case > .card__label,
.nl .case > .case__number,
.nl .case > .card__title,
.nl .case > .card__text {
  margin-inline: 1.5rem;
}
.nl .case > .card__label {
  margin-top: 1.25rem;
}
.nl .case > .card__text {
  margin-bottom: 1.5rem;
}
.nl .case__number {
  margin-top: 0.5rem;
  font-family: var(--font-display);
  font-size: 2.75rem;
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.03em;
  color: hsl(var(--color-primary));
}
.nl .case > .card__title {
  margin-top: 0.75rem;
}
/* The rail fades out at the closing call to action and the footer (js/main.js §9). */
.nl .rail {
  transition: opacity var(--dur-base) var(--ease-out), visibility var(--dur-base);
}
.nl .rail.is-out {
  opacity: 0;
  visibility: hidden;
}
/* Closing CTA (#demo): big headline, both paths, trust row. */
.nl .cta2 {
  position: relative;
  overflow: hidden;
  padding: clamp(3rem, 7vw, 5.5rem) clamp(1.25rem, 5vw, 4rem) clamp(2rem, 4vw, 3rem);
  border-radius: 2rem;
  background: linear-gradient(135deg, hsl(256 70% 42%) 0%, hsl(256 73% 53%) 50%, hsl(262 84% 64%) 100%);
  color: #fff;
  text-align: center;
  box-shadow: 0 40px 80px -40px hsl(256 73% 40% / 0.7);
}
.nl .cta2__glow {
  position: absolute;
  left: 50%;
  bottom: -40%;
  width: 70%;
  height: 80%;
  border-radius: 50%;
  background: radial-gradient(closest-side, hsl(270 90% 80% / 0.45), transparent);
  transform: translateX(-50%);
  pointer-events: none;
}
.nl .cta2__inner {
  position: relative;
  max-width: 44rem;
  margin-inline: auto;
}
.nl .cta2__pill {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.4rem 0.95rem;
  border: 1px solid hsl(0 0% 100% / 0.3);
  border-radius: 999px;
  background: hsl(0 0% 100% / 0.1);
  font-size: var(--text-sm);
  font-weight: 500;
}
.nl .cta2__pill svg {
  width: 14px;
  height: 14px;
}
.nl .cta2__title {
  margin-top: 1.5rem;
  font-size: clamp(2.4rem, 6vw, 4.5rem);
  font-weight: 700;
  line-height: 1.02;
  letter-spacing: -0.035em;
  color: #fff;
}
.nl .cta2__title-em {
  display: block;
  font-style: italic;
  font-weight: 500;
  color: hsl(260 100% 92%);
}
.nl .cta2__text {
  max-width: 36rem;
  margin: 1.5rem auto 0;
  font-size: var(--text-lg);
  color: hsl(0 0% 100% / 0.88);
}
.nl .cta2__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.85rem;
  margin-top: 2rem;
}
.nl .cta2__btn {
  display: inline-flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 56px;
  padding: 0.4rem 0.45rem 0.4rem 1.6rem;
  border-radius: 999px;
  font-size: var(--text-base);
  font-weight: 600;
  transition: transform var(--dur-fast) var(--ease-out), background-color var(--dur-fast), box-shadow var(--dur-fast);
}
.nl .cta2__btn:hover {
  transform: translateY(-2px);
}
.nl .cta2__btn-arrow {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
}
.nl .cta2__btn-arrow svg {
  width: 18px;
  height: 18px;
}
.nl .cta2__btn--solid {
  background: #fff;
  color: hsl(var(--color-foreground));
  box-shadow: 0 12px 30px -12px hsl(0 0% 0% / 0.4);
}
.nl .cta2__btn--solid .cta2__btn-arrow {
  background: hsl(var(--color-primary));
  color: #fff;
}
.nl .cta2__btn--ghost {
  border: 1px solid hsl(0 0% 100% / 0.45);
  color: #fff;
}
.nl .cta2__btn--ghost:hover {
  background: hsl(0 0% 100% / 0.1);
}
.nl .cta2__btn--ghost .cta2__btn-arrow {
  background: hsl(0 0% 100% / 0.18);
}
.nl .cta2__mail {
  margin-top: 1.1rem;
  font-size: var(--text-sm);
  color: hsl(0 0% 100% / 0.8);
}
.nl .cta2__mail a {
  color: #fff;
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.nl .cta2__facts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.6rem 1.75rem;
  margin-top: 2.5rem;
  padding-top: 1.75rem;
  border-top: 1px solid hsl(0 0% 100% / 0.2);
  font-size: var(--text-sm);
  color: hsl(0 0% 100% / 0.85);
}
.nl .cta2__star {
  margin-right: 0.4rem;
  color: hsl(260 100% 88%);
}
@media (max-width: 479px) {
  .nl .cta2__btn {
    justify-content: space-between;
    width: 100%;
  }
}
/* Industries page (industries.html): page hero under the main-site navbar, jump chips, one block per industry.
   From NidusLab-website pages/inner.css (chips, industry, tag) and pages/industries.css. */
.nl .page-hero {
  padding-top: 2.5rem;
}
.nl .chips {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.nl .chips li {
  padding: 0.3rem 0.75rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: 999px;
  background: hsl(var(--color-card));
  font-family: var(--font-mono);
  font-size: var(--text-xs);
}
.nl .chips a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  margin: -0.3rem -0.75rem;
  padding: 0 0.75rem;
}
.nl .chips a:hover {
  color: hsl(var(--color-primary));
}
.nl .industry {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  padding-block: 2.5rem;
  border-top: 1px solid hsl(var(--color-border));
  scroll-margin-top: calc(var(--nav-h) + 1rem);
}
@media (min-width: 1024px) {
  .nl .industry {
    grid-template-columns: 0.9fr 1.1fr;
    gap: 3rem;
  }
}
.nl .industry__products {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
}
.nl .tag {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0.25rem 0.75rem;
  border: 1px solid hsl(var(--pa, var(--color-primary)) / 0.45);
  border-radius: 999px;
  background: hsl(var(--pa, var(--color-primary)) / 0.08);
  color: hsl(var(--pa-ink, var(--color-primary)));
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  font-weight: 600;
}
.nl a.tag:hover {
  background: hsl(var(--pa, var(--color-primary)) / 0.16);
}
/* Industry heading: the landing page's icon tile and a compact name (owner, 2026-12-01: smaller, as on the index). */
.nl .industry__head {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}
.nl .industry__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: var(--radius-lg);
  background: hsl(var(--color-accent));
  color: hsl(var(--color-primary));
}
.nl .industry__icon svg {
  width: 22px;
  height: 22px;
}
.nl .industry .industry__name {
  font-size: var(--text-2xl);
  font-weight: 600;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
.nl .industry__tagline {
  margin-top: 0.85rem;
  font-family: var(--font-display);
  font-size: var(--text-base);
  font-weight: 600;
  color: hsl(var(--color-primary));
}
/* Two ways: each card's title sits next to its icon (owner, 2026-11-30). */
.nl .path-card__label {
  gap: 0.85rem;
}
.nl .path-card__label h3 {
  margin: 0;
  font-size: var(--text-xl);
}
.nl .path-card .muted {
  margin-top: 1rem;
}
/* Industries page: each industry ends with Book a demo / Get a quote. */
.nl .industry__actions {
  margin-top: 1.5rem;
}
/* iALab, compact: the engines label and the figures on one row, engine chips on two rows, and the workstation
   demo (dark band). */
.nl .ailab-engines__head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.25rem 1.5rem;
  margin-top: 1.75rem;
}
.nl .ailab-meta {
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
.nl .ailab-meta strong {
  color: hsl(var(--color-foreground));
  font-family: var(--font-display);
  font-size: 1.05rem;
}
.nl .ailab-engines__label {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: hsl(var(--color-primary));
}
.nl .ailab-engines {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 0.7rem;
}
.nl .ailab-engines li {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.7rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: 999px;
  background: hsl(var(--color-card));
  font-size: 0.8125rem;
  font-weight: 500;
}
.nl .ailab-engines svg {
  width: 14px;
  height: 14px;
  color: hsl(var(--color-primary));
}
.nl .ws {
  overflow: hidden;
  border: 1px solid hsl(var(--color-primary) / 0.35);
  border-radius: var(--radius-3xl);
  background: hsl(var(--color-card));
  box-shadow: 0 30px 70px -30px hsl(258 80% 40% / 0.8);
}
.nl .ws__bar {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.8rem 1rem;
  border-bottom: 1px solid hsl(var(--color-border));
}
.nl .ws__logo {
  display: grid;
  place-items: center;
  width: 58px;
  height: 32px;
  padding: 5px 7px;
  border-radius: 9px;
  background: #fff;
}
.nl .ws__logo img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.nl .ws__name {
  flex: 1;
  font-weight: 600;
}
.nl .ws__tabs {
  display: flex;
  gap: 0.35rem;
  overflow-x: auto;
  padding: 0.6rem 1rem;
  border-bottom: 1px solid hsl(var(--color-border));
}
.nl .ws-tab {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 0.4rem;
  padding: 0.4rem 0.8rem;
  border: 1px solid transparent;
  border-radius: 999px;
  font-size: var(--text-sm);
  font-weight: 500;
  color: hsl(var(--color-muted-foreground));
  transition: background-color var(--dur-fast), color var(--dur-fast), border-color var(--dur-fast);
}
.nl .ws-tab svg {
  width: 15px;
  height: 15px;
}
.nl .ws-tab:hover {
  color: hsl(var(--color-foreground));
}
.nl .ws-tab[aria-pressed='true'] {
  border-color: hsl(var(--color-primary) / 0.5);
  background: hsl(var(--color-primary) / 0.16);
  color: hsl(var(--color-foreground));
}
.nl .ws__body {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
}
.nl .ws__chat {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border-right: 1px solid hsl(var(--color-border));
}
.nl .ws__who {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem 0;
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
}
.nl .ws__who-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: hsl(var(--color-success));
}
.nl .ws__company {
  font-weight: 600;
  color: hsl(var(--color-foreground));
}
.nl .ws__channel {
  margin-left: auto;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: hsl(var(--color-primary) / 0.16);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  text-transform: uppercase;
  color: hsl(var(--color-primary));
}
.nl .ws .ai-chat-log {
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  gap: 0.6rem;
  height: 20.5rem;
  overflow: hidden;
  padding: 1rem;
  transition: opacity 0.35s;
}
.nl .ws .ai-chat-log.is-leaving,
.nl .ws__trace.is-leaving {
  opacity: 0;
}
.nl .ws .ai-msg {
  max-width: 90%;
  padding: 0.65rem 0.9rem;
  border-radius: 16px;
  font-size: var(--text-sm);
  line-height: 1.5;
}
.nl .ws .ai-msg--user {
  align-self: flex-end;
  border-bottom-right-radius: 5px;
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
}
.nl .ws .ai-msg--agent {
  align-self: flex-start;
  border: 1px solid hsl(var(--color-border));
  border-bottom-left-radius: 5px;
  background: hsl(var(--color-foreground) / 0.05);
}
.nl .ws .ai-chat-input {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0 1rem 1rem;
  padding: 0.45rem 0.45rem 0.45rem 0.9rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: 999px;
  font-size: var(--text-sm);
  color: hsl(var(--color-muted-foreground));
}
.nl .ws .ai-chat-input.is-typing {
  border-color: hsl(var(--color-primary) / 0.6);
  color: hsl(var(--color-foreground));
}
.nl .ws .ai-chat-send {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: hsl(var(--color-primary));
  color: hsl(var(--band-dark-bg));
}
.nl .ws .ai-chat-send svg {
  width: 15px;
  height: 15px;
}
.nl .ws__trace {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 0.9rem 1rem 1rem;
  background: hsl(var(--color-foreground) / 0.02);
  transition: opacity 0.35s;
}
.nl .ws__trace-title {
  font-family: var(--font-mono);
  font-size: var(--text-xs);
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: hsl(var(--color-muted-foreground));
}
.nl .ws__steps {
  display: grid;
  gap: 0.45rem;
  margin-top: 0.8rem;
  counter-reset: ws;
}
.nl .ws__steps li {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.4rem 0.55rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: var(--radius-lg);
  font-size: var(--text-xs);
  counter-increment: ws;
}
.nl .ws__steps li::before {
  content: counter(ws);
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: hsl(var(--color-foreground) / 0.08);
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
}
.nl .ws__steps span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.nl .ws__steps li.is-done em {
  display: none;
}
.nl .ws__steps em {
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-style: normal;
  text-transform: uppercase;
  color: hsl(var(--color-muted-foreground));
}
.nl .ws__steps li.is-work {
  border-color: hsl(var(--color-primary) / 0.6);
}
.nl .ws__steps li.is-work em {
  color: hsl(var(--color-primary));
}
.nl .ws__steps li.is-done::before {
  content: '✓';
  background: hsl(var(--color-success));
  color: hsl(var(--band-dark-bg));
}
.nl .ws__steps li.is-done em {
  color: hsl(var(--color-success));
}
.nl .ws__steps li.is-held {
  border-color: hsl(var(--color-accent-warm) / 0.6);
}
.nl .ws__steps li.is-held em {
  color: hsl(var(--color-accent-warm));
}
.nl .ws__approval {
  margin-top: auto;
  padding: 0.8rem 0.9rem;
  border: 1px dashed hsl(var(--color-accent-warm) / 0.6);
  border-radius: var(--radius-lg);
  background: hsl(var(--color-accent-warm) / 0.08);
  transition: border-color var(--dur-base), background-color var(--dur-base);
}
.nl .ws__approval[hidden] {
  display: none !important;
}
.nl .ws__approval-label {
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: hsl(var(--color-accent-warm));
}
.nl .ws__approval-text {
  margin-top: 0.3rem;
  font-size: var(--text-sm);
}
.nl .ws__approval-who {
  margin-top: 0.3rem;
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
}
.nl .ws__approval.is-approved {
  border-style: solid;
  border-color: hsl(var(--color-success) / 0.6);
  background: hsl(var(--color-success) / 0.1);
}
.nl .ws__approval.is-approved .ws__approval-label {
  color: hsl(var(--color-success));
}
.nl .ws__steps li.is-declined {
  opacity: 0.6;
}
.nl .ws__steps li.is-declined::before {
  content: '✕';
}
/* Approve / Decline: the visitor is the named person. */
.nl .ws__approval-actions {
  display: flex;
  gap: 0.4rem;
  margin-top: 0.65rem;
}
.nl .ws__approval-actions[hidden] {
  display: none;
}
.nl .ws-act {
  min-height: 30px;
  padding: 0 0.85rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: 999px;
  font-size: var(--text-xs);
  font-weight: 600;
  color: hsl(var(--color-foreground));
  transition: background-color var(--dur-fast), border-color var(--dur-fast), transform var(--dur-fast);
}
.nl .ws-act:hover {
  border-color: hsl(var(--color-foreground) / 0.4);
}
.nl .ws-act--yes {
  border-color: transparent;
  background: hsl(var(--color-primary));
  color: hsl(var(--color-primary-foreground));
}
.nl .ws-act--yes:hover {
  border-color: transparent;
  transform: translateY(-1px);
}
.nl .ws-act:focus-visible {
  outline: 2px solid hsl(var(--color-primary));
  outline-offset: 2px;
}
.nl .ws__approval.is-declined {
  border-style: solid;
  border-color: hsl(var(--color-border));
  background: hsl(var(--color-foreground) / 0.04);
}
.nl .ws__approval.is-declined .ws__approval-label {
  color: hsl(var(--color-muted-foreground));
}
/* Result card under the agent's answer (as on the NidusAgent page). */
.nl .ws-card {
  flex-shrink: 0;
  align-self: stretch;
  padding: 0.6rem 0.7rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: var(--radius-lg);
  background: hsl(var(--color-foreground) / 0.04);
  animation: nl-ws-card-in 0.35s var(--ease-out) both;
}
@keyframes nl-ws-card-in {
  from { opacity: 0; transform: translateY(6px); }
}
@media (prefers-reduced-motion: reduce) {
  .nl .ws-card {
    animation: none;
  }
}
.nl .ws-card__head {
  display: flex;
  align-items: center;
  gap: 0.6rem;
}
.nl .ws-card__icon {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: hsl(var(--color-primary) / 0.18);
  color: hsl(var(--color-primary));
}
.nl .ws-card__icon svg {
  width: 16px;
  height: 16px;
}
.nl .ws-card__title {
  font-size: var(--text-sm);
  font-weight: 600;
  line-height: 1.3;
}
.nl .ws-card__meta {
  margin-top: 0.1rem;
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
}
.nl .ws-card__bars,
.nl .ws-card__checks {
  display: grid;
  gap: 0.25rem;
  margin-top: 0.5rem;
}
.nl .ws-card__bars li {
  display: grid;
  grid-template-columns: 4.6rem 1fr 3rem;
  align-items: center;
  gap: 0.5rem;
  font-size: var(--text-xs);
}
.nl .ws-card__bar-name {
  color: hsl(var(--color-muted-foreground));
}
.nl .ws-card__bar {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: hsl(var(--color-foreground) / 0.08);
}
.nl .ws-card__bar span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: hsl(var(--color-primary));
}
.nl .ws-card__bar-val {
  font-weight: 600;
  text-align: right;
}
.nl .ws-card__checks li {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  font-size: var(--text-xs);
}
.nl .ws-card__checks li::before {
  content: '✓';
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: hsl(var(--color-success) / 0.2);
  color: hsl(var(--color-success));
  font-size: 0.6rem;
  font-weight: 700;
}
.nl .ws-card__checks li.is-warn::before {
  content: '!';
  background: hsl(var(--color-accent-warm) / 0.2);
  color: hsl(var(--color-accent-warm));
}
/* "Try it" chips under the workstation (as on the NidusAgent page): example requests for the selected tab. */
.nl .ws__try {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
  padding: 0.75rem 1rem 0.9rem;
  border-top: 1px solid hsl(var(--color-border));
}
.nl .ws__try[hidden] {
  display: none;
}
.nl .ws__try-label {
  margin-right: 0.15rem;
  font-family: var(--font-mono);
  font-size: var(--text-2xs);
  font-weight: 600;
  letter-spacing: var(--tracking-label);
  text-transform: uppercase;
  color: hsl(var(--color-muted-foreground));
}
.nl .ws-chip {
  min-height: 32px;
  padding: 0 0.8rem;
  border: 1px solid hsl(var(--color-border));
  border-radius: 999px;
  background: hsl(var(--color-card));
  font-size: var(--text-xs);
  font-weight: 500;
  color: hsl(var(--color-foreground));
  transition: border-color var(--dur-fast), background-color var(--dur-fast), color var(--dur-fast);
}
.nl .ws-chip:hover {
  border-color: hsl(var(--color-primary) / 0.5);
  background: hsl(var(--color-primary) / 0.12);
}
.nl .ws-chip.is-current {
  border-color: hsl(var(--color-primary));
  background: hsl(var(--color-primary) / 0.16);
}
.nl .ws-chip:focus-visible {
  outline: 2px solid hsl(var(--color-primary));
  outline-offset: 2px;
}
.nl .ws__note {
  margin-top: 0.8rem;
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
  text-align: center;
}
@media (max-width: 639px) {
  .nl .ws__body {
    grid-template-columns: 1fr;
  }
  .nl .ws__chat {
    border-right: 0;
    border-bottom: 1px solid hsl(var(--color-border));
  }
}
/* Product cards on this page: only the Visit button (owner, 2026-11-30); "Learn more" is rendered by
   NidusLab-website/assets/js/render.js, so it is hidden here rather than changed there. */
.nl #products .product-card__foot .arrow-link {
  display: none;
}
/* Ecosystem cards: NidusERP as the business core, with the Nidus One modules. */
.nl .jcard__mods {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  margin-top: 1rem;
}
.nl .jcard__mods li {
  padding: 0.25rem 0.6rem;
  border: 1px dashed hsl(var(--color-border));
  border-radius: 999px;
  font-size: var(--text-xs);
  color: hsl(var(--color-muted-foreground));
}
.nl .jcard__mods li.is-live {
  border-style: solid;
  border-color: hsl(var(--color-product-erp) / 0.45);
  background: hsl(var(--color-product-erp) / 0.08);
  color: hsl(var(--color-product-erp-ink));
  font-weight: 600;
}
.nl .jcard__mods li.is-live::before {
  content: '';
  display: inline-block;
  width: 4px;
  height: 8px;
  margin: 0 0.45rem 0 0.1rem;
  border: solid hsl(var(--color-success));
  border-width: 0 2px 2px 0;
  transform: translateY(-2px) rotate(45deg);
  vertical-align: middle;
}
.nl .jcard__link {
  margin-top: auto;
  padding-top: 1rem;
  font-size: var(--text-sm);
  font-weight: 500;
  color: hsl(var(--color-primary));
}
.nl .jcard--erp {
  border-color: hsl(var(--color-product-erp) / 0.35);
}
/* Ecosystem journey, upgraded (owner, 2026-11-30): each step in a soft card tinted with its product's colour,
   logos the same size, and a glowing dot that travels Career → Job → Time while each step lights up as it
   arrives. Desktop: the dot runs left to right; tablets and phones: top to bottom (js/main.js §12 measures the
   logo centres). Paused offscreen via data-ambient; none under reduced motion. */
.nl .journey__logo img[src*='nidusjob'] {
  transform: scale(1.55);
}
.nl .journey__step::after {
  content: '';
  position: absolute;
  inset: calc(var(--logo) / 2) 0 0;
  z-index: 0;
  border: 1px solid hsl(var(--pa) / 0.25);
  border-radius: var(--radius-3xl);
  background:
    radial-gradient(90% 70% at 50% 0%, hsl(var(--pa) / 0.12), transparent 70%),
    hsl(var(--color-card));
  box-shadow: 0 18px 40px -26px hsl(var(--pa) / 0.55);
  transition: border-color var(--dur-hover), box-shadow var(--dur-hover);
}
.nl .journey__step:hover::after {
  border-color: hsl(var(--pa) / 0.55);
  box-shadow: 0 24px 50px -24px hsl(var(--pa) / 0.7);
}
.nl .journey__logo {
  z-index: 2;
}
.nl .journey__num,
.nl .journey__title,
.nl .journey__product,
.nl .journey__text {
  position: relative;
  z-index: 1;
}
.nl .journey__product {
  color: hsl(var(--pa-ink));
}
.nl .journey__pass {
  z-index: 3;
}
.nl .journey__track::before {
  z-index: 0;
}
/* the travelling dot */
.nl .journey__track::after {
  content: '';
  position: absolute;
  top: calc(var(--logo) / 2);
  left: 16.66%;
  z-index: 1;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: radial-gradient(circle, #fff 0 25%, hsl(var(--color-primary)) 45%);
  box-shadow: 0 0 0 5px hsl(var(--color-primary) / 0.2), 0 0 24px 6px hsl(var(--color-primary) / 0.55);
  transform: translate(-50%, -50%);
  opacity: 0;
}
@media (min-width: 900px) {
  .nl .journey__step {
    padding: 0 1.25rem 1.6rem;
  }
}
/* Tablets and phones: the card wraps the whole step; the dot runs down the line. */
@media (max-width: 899px) {
  .nl .journey__track {
    --pad: 1rem;
  }
  .nl .journey__step {
    padding: var(--pad);
  }
  .nl .journey__step::after {
    inset: 0;
  }
  .nl .journey__step:not(:last-child)::before {
    top: calc(var(--pad) + var(--logo) + 6px);
    bottom: calc(-1 * (var(--gap) + var(--pad)) - 6px);
    left: calc(var(--pad) + var(--logo) / 2 - 1.5px);
  }
  .nl .journey__track::after {
    top: var(--y1, calc(var(--pad) + var(--logo) / 2));
    left: calc(var(--pad) + var(--logo) / 2);
  }
}
@media (prefers-reduced-motion: no-preference) {
  .nl .journey__track::after {
    animation: nl-jdot 7.5s ease-in-out infinite;
  }
  .nl .journey__step:nth-child(1)::after { animation: nl-jlit-1 7.5s ease-in-out infinite; }
  .nl .journey__step:nth-child(2)::after { animation: nl-jlit-2 7.5s ease-in-out infinite; }
  .nl .journey__step:nth-child(3)::after { animation: nl-jlit-3 7.5s ease-in-out infinite; }
  .nl .journey__step:nth-child(1) .journey__logo { animation: nl-jlogo-1 7.5s ease-in-out infinite; }
  .nl .journey__step:nth-child(2) .journey__logo { animation: nl-jlogo-2 7.5s ease-in-out infinite; }
  .nl .journey__step:nth-child(3) .journey__logo { animation: nl-jlogo-3 7.5s ease-in-out infinite; }
}
@media (max-width: 899px) and (prefers-reduced-motion: no-preference) {
  .nl .journey__track::after {
    animation-name: nl-jdot-v;
  }
}
@keyframes nl-jdot-v {
  0% { top: var(--y1); opacity: 0; }
  4%, 15% { top: var(--y1); opacity: 1; }
  42%, 57% { top: var(--y2); opacity: 1; }
  84%, 95% { top: var(--y3); opacity: 1; }
  100% { top: var(--y3); opacity: 0; }
}
@keyframes nl-jdot {
  0% { left: 16.66%; opacity: 0; }
  4%, 15% { left: 16.66%; opacity: 1; }
  42%, 57% { left: 50%; opacity: 1; }
  84%, 95% { left: 83.33%; opacity: 1; }
  100% { left: 83.33%; opacity: 0; }
}
@keyframes nl-jlit-1 {
  0%, 20% { border-color: hsl(var(--pa) / 0.7); box-shadow: 0 0 0 4px hsl(var(--pa) / 0.12), 0 24px 50px -22px hsl(var(--pa) / 0.75); }
  30%, 100% { border-color: hsl(var(--pa) / 0.25); box-shadow: 0 18px 40px -26px hsl(var(--pa) / 0.55); }
}
@keyframes nl-jlit-2 {
  0%, 36%, 70%, 100% { border-color: hsl(var(--pa) / 0.25); box-shadow: 0 18px 40px -26px hsl(var(--pa) / 0.55); }
  44%, 60% { border-color: hsl(var(--pa) / 0.7); box-shadow: 0 0 0 4px hsl(var(--pa) / 0.12), 0 24px 50px -22px hsl(var(--pa) / 0.75); }
}
@keyframes nl-jlit-3 {
  0%, 78% { border-color: hsl(var(--pa) / 0.25); box-shadow: 0 18px 40px -26px hsl(var(--pa) / 0.55); }
  86%, 100% { border-color: hsl(var(--pa) / 0.7); box-shadow: 0 0 0 4px hsl(var(--pa) / 0.12), 0 24px 50px -22px hsl(var(--pa) / 0.75); }
}
@keyframes nl-jlogo-1 {
  0%, 20% { transform: scale(1.08); }
  30%, 100% { transform: scale(1); }
}
@keyframes nl-jlogo-2 {
  0%, 36%, 70%, 100% { transform: scale(1); }
  44%, 60% { transform: scale(1.08); }
}
@keyframes nl-jlogo-3 {
  0%, 78% { transform: scale(1); }
  86%, 100% { transform: scale(1.08); }
}
/* Bootstrap's reboot and style.css colour headings; inside .nl they follow their section (dark band, CTA band) */
.nl h1, .nl h2, .nl h3, .nl h4, .nl h5, .nl h6 {
  color: inherit;
}
'''
header = '''/* css/nidus.css — GENERATED, do not edit by hand.
 *
 * The NidusLab-website stylesheets (tokens, base, layout, components, map, motion, pages/home), scoped to `.nl`
 * so its sections can live inside this landing page next to the root header, footer, case studies, testimonials
 * and FAQ. Class names shared with style.css or Bootstrap are renamed nl-<name>; keyframes nl-<name>.
 * The NidusLab (violet) colour theme is fixed. Regenerate: python tools/scope_css.py NidusLab-website css/nidus.css
 */
'''
OUT.write_bytes((header + css + '\n' + EXTRA).replace('\r\n', '\n').replace('\n', '\r\n').encode('utf-8'))
print('ok', css.count('\n'), 'lines; keyframes', len(keyframes))
