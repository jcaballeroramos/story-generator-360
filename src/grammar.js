// Minimal replacement for RiTa v1's RiGrammar, matching how the legacy
// grammar JSONs are written: rule names are capitalized tokens that get
// substring-replaced inside templates ("Hatess" = rule Hates + plural "s").
//
// Static rules (from the JSON) expand recursively — their alternatives may
// contain other rule names. Dynamic rules (user data added via addRule) are
// inserted literally and never re-scanned, so a user called "Testa" can't
// accidentally trigger the "Test" rule.
export class Grammar {
  constructor(staticRules) {
    this.rules = new Map();
    for (const [name, alternatives] of Object.entries(staticRules)) {
      this.rules.set(name, { alternatives, literal: false });
    }
    this.pattern = null;
    this.lastPick = new Map(); // avoid picking the same alternative twice in a row
  }

  addRule(name, value) {
    const alternatives = Array.isArray(value) ? value : [value];
    this.rules.set(name, { alternatives: alternatives.map(String), literal: true });
    this.pattern = null;
  }

  compile() {
    const names = [...this.rules.keys()]
      .sort((a, b) => b.length - a.length)
      .map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    this.pattern = new RegExp(names.join('|'), 'g');
  }

  // A rule's alternatives as written in the JSON, without expanding them.
  // Needed for STORY, whose template lists the beat keys ("UP DP … WP").
  raw(ruleName) {
    return this.rules.get(ruleName)?.alternatives ?? [];
  }

  expand(ruleName, depth = 0) {
    const rule = this.rules.get(ruleName);
    if (!rule) return ruleName;
    // pick randomly, but never the same alternative twice in a row —
    // stories stop saying "one night... that night... at night"
    let index = Math.floor(Math.random() * rule.alternatives.length);
    if (rule.alternatives.length > 1 && index === this.lastPick.get(ruleName)) {
      index = (index + 1) % rule.alternatives.length;
    }
    this.lastPick.set(ruleName, index);
    const template = rule.alternatives[index];
    if (rule.literal || depth > 10) return template;
    return this.expandText(template, depth);
  }

  // Expand rule names inside an arbitrary template string (used for the
  // per-beat SCENERY search queries as well as the beats themselves).
  expandText(template, depth = 0) {
    if (!this.pattern) this.compile();
    return template.replace(this.pattern, (name) => this.expand(name, depth + 1));
  }
}

const grammarCache = new Map();

export function loadGrammar(url) {
  if (!grammarCache.has(url)) {
    grammarCache.set(url, fetch(url).then((res) => {
      if (!res.ok) throw new Error(`Grammar load failed: HTTP ${res.status}`);
      return res.json();
    }));
  }
  return grammarCache.get(url).then((json) => new Grammar(json));
}
