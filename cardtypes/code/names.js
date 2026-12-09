// Name normalization for "Ignore names": every identifier that is not a keyword or
// builtin (and not an attribute after a dot) becomes the same placeholder `_`.
// So `def f(preis)` and `def g(brutto)` compare as equal, while keywords and builtins
// (`def`, `return`, `round`, `len`, `.append`) keep their names and still have to be right.
// Each line is masked on its own, so a typo or a different order only affects its own line.
window.cmNames = (function () {
  var OPS = ['===', '!==', '**=', '//=', '>>=', '<<=', '==', '!=', '<=', '>=', '=>', '->', ':=',
    '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '//', '&&', '||', '<<', '>>', '++', '--'];

  function tokenize(src, lang) {
    var hashCom = /^(py|python|bash|shell|sh)$/.test(lang);
    var dashCom = lang === 'sql';
    var slashCom = !hashCom;
    var t = [], i = 0, n = src.length, line = 0, col = 0;
    function push(type, s, e) { t.push({ type: type, v: src.slice(s, e), s: s, e: e, line: line, col: col }); }
    function adv(e) { // advance i to e, keeping line/col in sync
      for (; i < e; i++) { if (src[i] === '\n') { line++; col = 0; } else col++; }
    }
    while (i < n) {
      var c = src[i], s = i, e;
      if (c === '\n' || /\s/.test(c)) { adv(i + 1); continue; }
      if ((hashCom && c === '#') || (dashCom && src.substr(i, 2) === '--') || (slashCom && src.substr(i, 2) === '//')) {
        e = src.indexOf('\n', i); if (e < 0) e = n; push('com', s, e); adv(e); continue;
      }
      if (slashCom && src.substr(i, 2) === '/*') {
        e = src.indexOf('*/', i + 2); e = e < 0 ? n : e + 2; push('com', s, e); adv(e); continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        var q = src.substr(i, 3) === c + c + c ? c + c + c : c;
        e = i + q.length;
        while (e < n && src.substr(e, q.length) !== q) { if (src[e] === '\\') e++; if (q.length === 1 && c !== '`' && src[e] === '\n') break; e++; }
        e = Math.min(n, e + q.length);
        push('str', s, e); adv(e); continue;
      }
      var m = /^[A-Za-z_$À-￿][\w$À-￿]*/.exec(src.slice(i, i + 200));
      if (m) {
        e = i + m[0].length;
        // string prefixes like f"...", r'...', b"..."
        if (/^[rbfuRBFU]{1,2}$/.test(m[0]) && (src[e] === '"' || src[e] === "'")) { adv(e); continue; }
        push('id', s, e); adv(e); continue;
      }
      m = /^\d[\w.]*/.exec(src.slice(i, i + 50));
      if (m) { e = i + m[0].length; push('num', s, e); adv(e); continue; }
      var op = c;
      for (var k = 0; k < OPS.length; k++) if (src.substr(i, OPS[k].length) === OPS[k]) { op = OPS[k]; break; }
      push('op', s, i + op.length); adv(i + op.length);
    }
    return t.filter(function (x) { return x.type !== 'com'; });
  }

  var WORDS = {
    python: 'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield match case self cls ' +
      'abs all any ascii bin bool breakpoint bytearray bytes callable chr classmethod compile complex delattr dict dir divmod enumerate eval exec filter float format frozenset getattr globals hasattr hash help hex id input int isinstance issubclass iter len list locals map max memoryview min next object oct open ord pow print property range repr reversed round set setattr slice sorted staticmethod str sum super tuple type vars zip ' +
      'Exception ValueError TypeError KeyError IndexError ZeroDivisionError StopIteration RuntimeError NotImplementedError AttributeError NameError math random time datetime os sys re json',
    js: 'break case catch class const continue debugger default delete do else export extends false finally for function if import in instanceof let new null of return static super switch this throw true try typeof undefined var void while with yield async await ' +
      'console Math JSON Object Array String Number Boolean Date Promise Map Set Symbol Error NaN Infinity parseInt parseFloat isNaN document window require module exports',
    java: 'abstract assert boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new null package private protected public return short static super switch synchronized this throw throws try void volatile while true false var ' +
      'String System Math Integer Double Boolean Character Object List ArrayList Map HashMap Set HashSet Arrays Scanner out in println print printf main length ' +
      'auto signed unsigned sizeof struct typedef union include define std cout cin endl printf scanf',
    shell: 'if then else elif fi for in do done while until case esac function return echo cd ls pwd mkdir rm cp mv cat grep export local read exit sudo git',
    sql: 'select from where insert into values update set delete create table drop alter add and or not null is in like between order by group having join inner left right outer on as distinct limit count sum avg min max primary key foreign references'
  };
  var ALIAS = { py: 'python', python: 'python', javascript: 'js', js: 'js', typescript: 'js', ts: 'js', node: 'js',
    java: 'java', c: 'java', cpp: 'java', 'c++': 'java', csharp: 'java', 'c#': 'java', cs: 'java',
    bash: 'shell', sh: 'shell', shell: 'shell', zsh: 'shell', sql: 'sql' };

  function keepSet(lang) {
    var key = ALIAS[lang], words = key ? WORDS[key] : Object.keys(WORDS).map(function (k) { return WORDS[k]; }).join(' ');
    var set = {};
    words.split(' ').forEach(function (w) { set[w] = 1; });
    return { set: set, ci: key === 'sql' || !key };                              // SQL keywords are case-insensitive
  }

  function isKept(name, keep) {
    return keep.set[name] === 1 || (keep.ci && keep.set[name.toLowerCase()] === 1) || /^__\w+__$/.test(name);
  }

  // per line: masked text + for each masked char the [start, end) range in the original line
  function mask(lines, lang) {
    lang = (lang || '').replace(/<[^>]*>/g, '').trim().toLowerCase();
    var t = tokenize(lines.join('\n'), lang), keep = keepSet(lang);
    var out = lines.map(function (l) { return { text: '', origin: [], pos: 0, src: l }; });
    function copy(o, upto) {
      for (; o.pos < upto; o.pos++) { o.text += o.src[o.pos]; o.origin.push([o.pos, o.pos + 1]); }
    }
    t.forEach(function (x, k) {
      if (x.type !== 'id' || isKept(x.v, keep)) return;
      var p = t[k - 1];
      if (p && p.type === 'op' && p.v === '.') return;                           // obj.append, self.x
      var o = out[x.line];
      copy(o, x.col);
      o.text += '_'; o.origin.push([x.col, x.col + x.v.length]);
      o.pos = x.col + x.v.length;
    });
    out.forEach(function (o) { copy(o, o.src.length); });
    return out.map(function (o) { return { text: o.text, origin: o.origin }; });
  }

  return { mask: mask, _tokenize: tokenize };
})();
