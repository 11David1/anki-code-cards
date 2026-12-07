// Name normalization for "Ignore names": every name the snippet itself defines
// (function, parameters, variables, loop variables, ...) is replaced by a numbered
// placeholder in order of first appearance. So `def f(preis)` and `def g(brutto)`
// compare as equal, while builtins and library calls (`round`, `len`, `print`)
// keep their names and still have to be right.
window.cmNames = (function () {
  var OPS = ['===', '!==', '**=', '//=', '>>=', '<<=', '==', '!=', '<=', '>=', '=>', '->', ':=',
    '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '**', '//', '&&', '||', '<<', '>>', '++', '--'];
  var DEF_KW = { def: 1, class: 1, function: 1, let: 1, const: 1, var: 1, fn: 1, func: 1, struct: 1, interface: 1, enum: 1 };
  var NOT_TYPE = { return: 1, new: 1, if: 1, while: 1, for: 1, switch: 1, catch: 1, else: 1, throw: 1,
    await: 1, yield: 1, not: 1, and: 1, or: 1, in: 1, is: 1, typeof: 1, delete: 1, case: 1, print: 1 };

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

  // index of the token closing the bracket opened at t[o]
  function closing(t, o) {
    var d = 0;
    for (var k = o; k < t.length; k++) {
      if (/^[([{]$/.test(t[k].v) && t[k].type === 'op') d++;
      else if (/^[)\]}]$/.test(t[k].v) && t[k].type === 'op' && --d === 0) return k;
    }
    return t.length - 1;
  }

  // parameter names inside (...) from t[a] to t[b] (exclusive brackets) or up to a ':' for lambda
  function params(t, a, b, bound) {
    var d = 0, piece = [];
    function flush() {
      var last = null;
      for (var k = 0; k < piece.length; k++) {
        if (piece[k].type === 'op' && (piece[k].v === '=' || piece[k].v === ':')) break;
        if (piece[k].type === 'id') last = piece[k];
      }
      if (last) bound[last.v] = 1;
      piece = [];
    }
    for (var k = a; k < b; k++) {
      var x = t[k];
      if (x.type === 'op' && /^[([{]$/.test(x.v)) d++;
      if (x.type === 'op' && /^[)\]}]$/.test(x.v)) d--;
      if (d === 0 && x.type === 'op' && x.v === ',') flush(); else piece.push(x);
    }
    flush();
  }

  function findBound(t) {
    var bound = {}, k, x, p, nx;
    var parenOwner = []; // for each open '(' : token before it
    for (k = 0; k < t.length; k++) {
      x = t[k]; p = t[k - 1]; nx = t[k + 1];
      if (x.type === 'op' && x.v === '(') {
        parenOwner.push(p ? p.v : '');
        var cl = closing(t, k), after = t[cl + 1];
        // def name(...), function name(...), Java/C: Type name(...) {
        var headerName = p && p.type === 'id' && ((t[k - 2] && DEF_KW[t[k - 2].v]) ||
          (t[k - 2] && t[k - 2].type === 'id' && !NOT_TYPE[t[k - 2].v] && after && after.v === '{'));
        if (headerName) { bound[p.v] = 1; if (t[k - 2].v !== 'class') params(t, k + 1, cl, bound); }
        else if (p && (p.v === 'function')) params(t, k + 1, cl, bound);            // function (a, b)
        else if (after && after.v === '=>') params(t, k + 1, cl, bound);            // (a, b) => ...
        continue;
      }
      if (x.type === 'op' && x.v === ')') { parenOwner.pop(); continue; }
      if (x.type !== 'id') continue;
      if (p && p.type === 'op' && p.v === '.') continue;                            // obj.attr
      if (p && DEF_KW[p.v]) { bound[x.v] = 1; continue; }                           // def/let/const/class x
      if (p && /^(as)$/.test(p.v)) { bound[x.v] = 1; continue; }                    // import a as b, except E as e
      if (nx && nx.v === '=>') { bound[x.v] = 1; continue; }                        // x => ...
      if (x.v === 'lambda') {
        for (var e = k + 1; e < t.length && t[e].v !== ':'; e++);
        params(t, k + 1, e, bound); continue;
      }
      if (x.v === 'for') {                                                          // for a, b in / for x of
        var fv = [];
        for (var f = k + 1; f < t.length && !/^(in|of|:|;|=)$/.test(t[f].v); f++)
          if (t[f].type === 'id' && !/^(const|let|var|final|auto)$/.test(t[f].v)) fv.push(t[f].v);
        var term = t[f] ? t[f].v : '';
        if (term === 'in' || term === 'of') fv.forEach(function (v) { bound[v] = 1; });
        else if (term === ':' && fv.length) bound[fv[fv.length - 1]] = 1;          // Java: for (String s : list)
        continue;
      }
      // x = ..., a, b = ... (at statement level or in for(...) headers)
      var depthOk = parenOwner.length === 0 || parenOwner[parenOwner.length - 1] === 'for';
      if (!depthOk) continue;
      var j = k + 1;
      while (t[j] && t[j].v === ',' && t[j + 1] && t[j + 1].type === 'id') j += 2;
      if (t[j] && t[j].type === 'op' && t[j].v === '=') {
        for (var g = k; g < j; g += 2) bound[t[g].v] = 1;
      }
    }
    return bound;
  }

  function analyze(lines, lang) {
    lang = (lang || '').replace(/<[^>]*>/g, '').trim().toLowerCase();
    var t = tokenize(lines.join('\n'), lang);
    var bound = findBound(t), idx = {}, names = [], ids = [];
    t.forEach(function (x, k) {
      if (x.type !== 'id' || !bound[x.v] || (t[k - 1] && t[k - 1].v === '.')) return;
      if (/^__\w+__$/.test(x.v)) return;                                          // __init__ etc. are fixed names
      if (!(x.v in idx)) { idx[x.v] = names.length; names.push(x.v); }
      ids.push(x);
    });
    return { lines: lines, ids: ids, idx: idx, names: names };
  }

  // rewrite each line; repl(i, name) returns the replacement for the i-th defined name
  function rewrite(an, repl) {
    var out = an.lines.map(function (l) { return { text: '', origin: [], pos: 0, src: l }; });
    function copy(o, upto) {
      for (; o.pos < upto; o.pos++) { o.text += o.src[o.pos]; o.origin.push(o.pos); }
    }
    an.ids.forEach(function (x) {
      var o = out[x.line];
      copy(o, x.col);
      var r = repl(an.idx[x.v], x.v), len = x.v.length;
      for (var c = 0; c < r.length; c++) { o.text += r[c]; o.origin.push(x.col + Math.min(c, len - 1)); }
      o.pos = x.col + len;
    });
    out.forEach(function (o) { copy(o, o.src.length); });
    return out;
  }

  return {
    analyze: analyze,
    // lines with placeholders, for comparison
    placeholders: function (an) {
      return rewrite(an, function (i) { return '§' + i; }).map(function (o) { return o.text; });
    },
    // user lines rewritten to the solution's names (+ map back to the original columns)
    translate: function (an, sol) {
      return rewrite(an, function (i, name) { return i < sol.names.length ? sol.names[i] : name; });
    },
    _tokenize: tokenize
  };
})();
