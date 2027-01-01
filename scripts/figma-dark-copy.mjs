/* global figma */
// Remakes the dark copies of light screens in the Figma file. Not a Node script: it runs inside Figma.
// Run it again when a light screen changes, with only the changed ones in SCREENS:
//   1. STEP = 'make'     builds "… (dark, new)" to the right of the Dark mode section. Look at them.
//   2. STEP = 'replace'  puts them where the old "… (dark)" copies are and deletes the old ones.
// How: ask Claude to run this file with figma-local's use_figma, or paste it into Figma's plugin console.
//
// The plan allows one mode per collection, so each colour variable is re-pointed to the variable with
// the same name in the dark collection. Two things in the code are not a same-name swap, so they are
// rules here: gradient text uses the -light brand colours (HeroSection.jsx), and the logo mark has a
// dark version (Header.jsx).

const STEP = 'make';
const SCREENS = ['H01', 'H10', 'H14'];

const FILE = 'ccreward web – Flows & Design System';
const PAGE = '02 Screens';
const SECTION = 'Dark mode ·';
const LIGHT = 'Color';
const DARK = 'Color · Dark (reference)';
const CARD_ART = ['Card art', 'Hero cards']; // text on these stays white
const LEAVE_OUT = ['Review note']; // notes about the code, not part of the screen
const GRADIENT_TEXT = {
  'color/brand/primary': 'color/brand/primary-light',
  'color/brand/secondary': 'color/brand/secondary-light',
};

if (figma.root.name !== FILE) throw new Error(`Wrong file: ${figma.root.name}`);
const only = (list, what) => {
  if (list.length !== 1) throw new Error(`Expected one ${what}, found ${list.length}`);
  return list[0];
};
const page = only(figma.root.children.filter((p) => p.name === PAGE), `page "${PAGE}"`);
await figma.setCurrentPageAsync(page);
const isDarkSection = (n) => n.type === 'SECTION' && n.name.startsWith(SECTION);
const section = only(page.children.filter(isDarkSection), `section "${SECTION}"`);

const collections = await figma.variables.getLocalVariableCollectionsAsync();
const lightId = only(collections.filter((c) => c.name === LIGHT), LIGHT).id;
const darkId = only(collections.filter((c) => c.name === DARK), DARK).id;
const variables = await figma.variables.getLocalVariablesAsync('COLOR');
const byId = new Map(variables.map((v) => [v.id, v]));
const darkByName = new Map(variables.filter((v) => v.variableCollectionId === darkId).map((v) => [v.name, v]));
const valueOf = (v) => {
  const value = Object.values(v.valuesByMode)[0];
  return value.type === 'VARIABLE_ALIAS' ? valueOf(byId.get(value.id)) : value;
};
const hex = (c) => `#${[c.r, c.g, c.b].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`;
const rgb = ({ r, g, b }) => ({ r, g, b });

class CannotOverride extends Error {}

async function recolour(root) {
  const report = { repointed: 0, noMatch: {}, hardCoded: {}, cardArtTextLeft: 0, detached: [] };
  const note = (list, key, node) => {
    list[key] = list[key] || [];
    if (!list[key].includes(node.name)) list[key].push(node.name);
  };

  // The dark variable for a bound colour, or null to leave it as it is
  const darkFor = (alias, node, gradientText) => {
    const variable = byId.get(alias.id);
    if (variable?.variableCollectionId === darkId) return null;
    const name = variable?.name;
    const match = variable?.variableCollectionId === lightId
      ? darkByName.get((gradientText && GRADIENT_TEXT[name]) || name)
      : null;
    if (!match) note(report.noMatch, name || alias.id, node);
    return match || null;
  };

  // Each of these returns the new value, or null when nothing changes
  const darkPaints = (paints, node) => {
    let changed = false;
    const next = paints.map((paint) => {
      if (paint.type === 'SOLID') {
        const alias = paint.boundVariables?.color;
        if (!alias) {
          if (paint.visible !== false) note(report.hardCoded, hex(paint.color), node);
          return paint;
        }
        const dark = darkFor(alias, node);
        if (!dark) return paint;
        changed = true;
        return figma.variables.setBoundVariableForPaint({ ...paint, color: rgb(valueOf(dark)) }, 'color', dark);
      }
      if (!paint.gradientStops) return paint; // images
      const gradientStops = paint.gradientStops.map((stop) => {
        const alias = stop.boundVariables?.color;
        if (!alias) {
          if (paint.visible !== false) note(report.hardCoded, `${hex(stop.color)} (gradient)`, node);
          return stop;
        }
        const dark = darkFor(alias, node, node.type === 'TEXT');
        if (!dark) return stop;
        changed = true;
        const color = { a: 1, ...valueOf(dark) };
        return { ...stop, color, boundVariables: { color: figma.variables.createVariableAlias(dark) } };
      });
      return { ...paint, gradientStops };
    });
    return changed ? next : null;
  };
  const darkEffects = (effects, node) => {
    let changed = false;
    const next = effects.map((effect) => {
      if (!effect.color) return effect;
      const alias = effect.boundVariables?.color;
      if (!alias) {
        if (effect.visible !== false) note(report.hardCoded, `${hex(effect.color)} (shadow)`, node);
        return effect;
      }
      const dark = darkFor(alias, node);
      if (!dark) return effect;
      changed = true;
      return figma.variables.setBoundVariableForEffect(effect, 'color', dark);
    });
    return changed ? next : null;
  };
  // Figma drops the opacity of an underline colour bound to a variable, so the highlight under
  // "Best Card" is a plain colour. Find the variable it came from by its value.
  const darkUnderline = (decoration, node) => {
    const paint = decoration?.value;
    if (!paint?.color) return null;
    const alias = paint.boundVariables?.color;
    if (alias) {
      const dark = darkFor(alias, node);
      return dark && { value: figma.variables.setBoundVariableForPaint(paint, 'color', dark) };
    }
    const light = variables.find((v) => v.variableCollectionId === lightId && hex(valueOf(v)) === hex(paint.color));
    const dark = light && darkByName.get(light.name);
    if (!dark) {
      note(report.hardCoded, `${hex(paint.color)} (underline)`, node);
      return null;
    }
    return { value: { type: 'SOLID', color: rgb(valueOf(dark)), opacity: paint.opacity } };
  };

  // Figma can refuse an override with an error or by keeping the old colour, so read it back
  const apply = (node, set, get, darkValue) => {
    try {
      set();
    } catch (error) {
      throw new CannotOverride(`${node.name}: ${error.message}`);
    }
    if (darkValue(get(), node)) throw new CannotOverride(`${node.name}: colour did not change`);
    report.repointed += 1;
  };
  // Linking a colour resets its opacity to the variable's own, and a new opacity only sticks once the
  // colour is linked. So see-through colours, like the 10% label above the headline, take a second step.
  const ownOpacity = (item, opacity = 1) => {
    const light = byId.get(item.boundVariables?.color?.id);
    return light && Math.abs(opacity - (valueOf(light).a ?? 1)) > 0.001 ? opacity : null;
  };
  const withOpacity = (before, after) => {
    let changed = false;
    const next = after.map((paint, i) => {
      const was = before[i];
      if (paint.gradientStops) {
        const gradientStops = paint.gradientStops.map((stop, j) => {
          const a = ownOpacity(was.gradientStops[j], was.gradientStops[j].color.a);
          if (a === null) return stop;
          changed = true;
          return { ...stop, color: { ...stop.color, a } };
        });
        return { ...paint, gradientStops };
      }
      const opacity = ownOpacity(was, was.opacity);
      if (opacity === null) return paint;
      changed = true;
      return { ...paint, opacity };
    });
    return changed ? next : null;
  };
  const paint = (node, get, set) => {
    const before = get();
    const next = darkPaints(before, node);
    if (!next) return;
    apply(node, () => set(next), get, darkPaints);
    const faded = withOpacity(before, get());
    if (faded) set(faded);
  };
  const property = (node, key) => {
    if (Array.isArray(node[key])) paint(node, () => node[key], (value) => { node[key] = value; });
  };

  const text = (node) => {
    for (const { start, end } of node.getStyledTextSegments(['fills'])) {
      paint(node, () => node.getRangeFills(start, end), (value) => node.setRangeFills(start, end, value));
    }
    for (const { start, end, textDecorationColor } of node.getStyledTextSegments(['textDecorationColor'])) {
      const next = darkUnderline(textDecorationColor, node);
      if (next) node.setRangeTextDecorationColor(start, end, next);
    }
  };

  const walk = (node, onCardArt) => {
    if (node.type === 'INSTANCE' && node.componentProperties.Theme?.value === 'Light') {
      node.setProperties({ Theme: 'Dark' });
    }
    if (node.type === 'TEXT') {
      if (onCardArt) {
        report.cardArtTextLeft += 1;
        return;
      }
      text(node);
    } else {
      property(node, 'fills');
    }
    property(node, 'strokes');
    if ('effects' in node) {
      const effects = darkEffects(node.effects, node);
      if (effects) apply(node, () => { node.effects = effects; }, () => node.effects, darkEffects);
    }
    for (const child of 'children' in node ? [...node.children] : []) {
      visit(child, onCardArt || CARD_ART.includes(node.name));
    }
  };
  // Detach an instance only when one of its colours can't be overridden, then carry on inside it.
  // A nested instance can't be detached by itself, so its error goes up to the outermost one.
  const visit = (node, onCardArt) => {
    try {
      walk(node, onCardArt);
    } catch (error) {
      const nested = node.id.startsWith('I');
      if (!(error instanceof CannotOverride) || node.type !== 'INSTANCE' || nested) throw error;
      report.detached.push(`${node.name}: ${error.message}`);
      walk(node.detachInstance(), onCardArt);
    }
  };

  // Load each font once, then recolour without a break: waiting at every layer took minutes
  const fonts = new Map();
  for (const node of root.findAllWithCriteria({ types: ['TEXT'] })) {
    if (!node.characters) continue;
    for (const { family, style } of node.getRangeAllFontNames(0, node.characters.length)) {
      fonts.set(`${family}/${style}`, { family, style });
    }
  }
  await Promise.all([...fonts.values()].map((font) => figma.loadFontAsync(font)));
  visit(root, false);
  return report;
}

const result = {};
let x = section.x + section.width + 200;
for (const screen of SCREENS) {
  const isScreen = (n) => n.type === 'FRAME' && n.name.startsWith(`${screen} ·`);
  const sections = page.children.filter((n) => n.type === 'SECTION');
  const light = only(sections.filter((s) => s !== section).flatMap((s) => s.children.filter(isScreen)), `light ${screen}`);
  const drafts = page.children.filter((n) => n.name === `${light.name} (dark, new)`);

  if (STEP === 'make') {
    if (drafts.length) throw new Error(`${screen} already has a new copy. Replace or delete it first.`);
    const copy = light.clone();
    page.appendChild(copy);
    copy.name = `${light.name} (dark, new)`;
    copy.x = x;
    copy.y = section.y;
    x += copy.width + 120;
    for (const child of [...copy.children]) if (LEAVE_OUT.includes(child.name)) child.remove();
    result[screen] = { light: light.id, new: copy.id, ...(await recolour(copy)) };
  } else if (STEP === 'replace') {
    const draft = only(drafts, `new copy of ${screen}`);
    const old = only(section.children.filter(isScreen), `old dark ${screen}`);
    const place = { index: section.children.indexOf(old), x: old.x, y: old.y };
    section.insertChild(place.index, draft);
    draft.x = place.x;
    draft.y = place.y;
    draft.name = `${light.name} (dark)`;
    result[screen] = { light: light.id, dark: draft.id, deleted: old.id };
    old.remove();
  } else {
    throw new Error(`Unknown STEP: ${STEP}`);
  }
}
console.log(JSON.stringify(result, null, 2));
