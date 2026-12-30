// Verba Detection Engine
// Combines instant offline rules + optional LanguageTool (free) + optional AI (Gemini / OpenAI / Groq)

(function () {
  function preserveCase(source, target) {
    if (!target) return '';
    if (!source) return target;
    // Keep exact "I" capitalization
    if (target.startsWith("I'm ") || target.startsWith('I ')) return target;
    const isAllUpper = source.length > 1 && source === source.toUpperCase() && /[A-Z]/.test(source);
    if (isAllUpper) return target.toUpperCase();
    const firstUpper = source[0] === source[0].toUpperCase() && /[A-Z]/.test(source[0]);
    if (firstUpper && target[0] === target[0].toLowerCase()) {
      return target[0].toUpperCase() + target.slice(1);
    }
    return target;
  }

  function applyReplacement(rule, match) {
    let raw = '';
    if (typeof rule.replace === 'function') {
      raw = rule.replace(...match);
    } else {
      raw = String(rule.replace).replace(/\$(\d+)/g, (_, idx) => match[Number(idx)] ?? '');
    }
    return preserveCase(match[0], raw.replace(/\s{2,}/g, ' ').trim());
  }

  function expandAlts(rule, match) {
    if (!Array.isArray(rule.alts)) return [];
    return rule.alts
      .map((tpl) =>
        preserveCase(
          match[0],
          String(tpl)
            .replace(/\$(\d+)/g, (_, idx) => match[Number(idx)] ?? '')
            .replace(/\s{2,}/g, ' ')
            .trim()
        )
      )
      .filter(Boolean);
  }

  const PRIORITY = { grammar: 4, outdated: 3, vocab: 2, style: 1 };

  function resolveOverlaps(issues) {
    // Prefer higher priority, then longer span, then earlier start
    const sorted = [...issues].sort((a, b) => {
      const pa = PRIORITY[a.category] || 0;
      const pb = PRIORITY[b.category] || 0;
      if (pb !== pa) return pb - pa;
      const la = a.end - a.start;
      const lb = b.end - b.start;
      if (lb !== la) return lb - la;
      return a.start - b.start;
    });

    const kept = [];
    for (const item of sorted) {
      const overlaps = kept.some((k) => !(item.end <= k.start || item.start >= k.end));
      if (!overlaps) kept.push(item);
    }
    return kept.sort((a, b) => a.start - b.start);
  }

  function applyIssuesToSentence(text, issues) {
    let out = '';
    let cursor = 0;
    for (const issue of issues) {
      if (issue.start < cursor) continue;
      out += text.slice(cursor, issue.start);
      out += issue.replacement;
      cursor = issue.end;
    }
    out += text.slice(cursor);
    return out
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([,.!?;:])/g, '$1')
      .trim();
  }

  function analyzeOffline(text, opts = {}) {
    if (!text || !text.trim()) {
      return { text: '', corrected: '', issues: [], source: 'offline' };
    }

    const enabled = {
      grammar: opts.grammar !== false,
      outdated: opts.outdated !== false,
      vocab: opts.vocab !== false,
      style: opts.style !== false
    };

    const ignoreSet = new Set(
      (opts.ignore || []).map((w) => String(w).trim().toLowerCase()).filter(Boolean)
    );

    const rules = [
      ...(window.VERBA_GRAMMAR_RULES || []),
      ...(window.VERBA_VOCAB_RULES || [])
    ];

    const rawIssues = [];

    for (const rule of rules) {
      if (!enabled[rule.category]) continue;
      const re = new RegExp(rule.regex.source, rule.regex.flags);
      let m;
      while ((m = re.exec(text)) !== null) {
        if (!m[0]) {
          re.lastIndex++;
          continue;
        }
        const original = m[0];
        if (ignoreSet.has(original.toLowerCase())) continue;

        const replacement = applyReplacement(rule, m);
        // Skip no-op replacements (except empty-string filler deletions)
        if (replacement.toLowerCase() === original.toLowerCase()) continue;

        const note = String(rule.note || '').replace(/\$(\d+)/g, (_, idx) => m[Number(idx)] ?? '');

        rawIssues.push({
          id: `${rule.id}:${m.index}:${original.toLowerCase()}`,
          ruleId: rule.id,
          category: rule.category,
          tag: rule.tag || rule.category,
          start: m.index,
          end: m.index + original.length,
          original,
          replacement,
          alts: expandAlts(rule, m),
          note,
          source: 'offline'
        });

        if (m[0].length === 0) re.lastIndex++;
      }
    }

    const issues = resolveOverlaps(rawIssues);
    const corrected = applyIssuesToSentence(text, issues);

    return {
      text,
      corrected,
      issues,
      source: 'offline'
    };
  }

  // Optional audio transcription via Groq Whisper / OpenAI Whisper / Gemini 2.5 Flash
  async function transcribeAudioBlob(blob, opts = {}) {
    const provider = opts.aiProvider || 'none';
    const apiKey = (opts.aiKey || '').trim();
    if (!blob || !apiKey || provider === 'none') {
      throw new Error('Configure an AI API key in Settings');
    }

    if (provider === 'gemini') {
      const buf = await blob.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) {
        bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      const b64 = btoa(bin);
      const mime = (blob.type || 'audio/webm').split(';')[0];
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: 'Transcribe this meeting audio accurately as plain English text. Return only the spoken words.' },
              { inlineData: { mimeType: mime, data: b64 } }
            ]
          }]
        })
      });
      if (!res.ok) throw new Error(`Gemini audio HTTP ${res.status}`);
      const data = await res.json();
      return (data.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
    }

    const endpoint =
      provider === 'groq'
        ? 'https://api.groq.com/openai/v1/audio/transcriptions'
        : 'https://api.openai.com/v1/audio/transcriptions';
    const model = provider === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1';
    const form = new FormData();
    form.append('file', blob, 'meet-audio.webm');
    form.append('model', model);
    form.append('language', 'en');

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}` },
      body: form
    });
    if (!res.ok) throw new Error(`${provider} audio HTTP ${res.status}`);
    const data = await res.json();
    return (data.text || '').trim();
  }

  // Optional free LanguageTool check (only called when toggled ON in Settings)
  async function analyzeLanguageTool(text, opts = {}) {
    const lang = opts.accent === 'en-GB' ? 'en-GB' : 'en-US';
    // Capitalize first letter internally so LanguageTool recognizes sentence structure accurately
    const trimmed = text.trimStart();
    const leadWs = text.length - trimmed.length;
    const normalized = trimmed ? trimmed[0].toUpperCase() + trimmed.slice(1) : text;
    const body = new URLSearchParams({
      text: normalized,
      language: lang,
      enabledOnly: 'false'
    });

    const res = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });
    if (!res.ok) throw new Error(`LT HTTP ${res.status}`);
    const data = await res.json();

    const matches = Array.isArray(data.matches) ? data.matches : [];
    const mapped = [];

    for (const m of matches) {
      const catId = m.rule?.category?.id || '';
      const ruleId = m.rule?.id || '';
      // Skip pure casing/whitespace/comma noise from speech recognition transcripts
      if (catId === 'CASING' || catId === 'TYPOGRAPHY') continue;
      if (catId === 'PUNCTUATION' && !/QUESTION_MARK|MISSING_PERIOD/i.test(ruleId)) continue;
      if (!m.replacements || !m.replacements.length) continue;

      const start = Math.max(0, m.offset - leadWs);
      const end = Math.min(text.length, start + m.length);
      const original = text.slice(start, end);
      const replacement = m.replacements[0].value;
      if (!original || replacement.toLowerCase() === original.toLowerCase()) continue;

      let category = 'grammar';
      let tag = 'Grammar';
      if (catId.includes('STYLE') || catId.includes('REDUNDANCY') || catId.includes('WORDINESS')) {
        category = 'style';
        tag = 'Style';
      } else if (catId.includes('PLAIN_ENGLISH') || catId.includes('COLLOCATIONS')) {
        category = 'vocab';
        tag = 'Natural';
      } else if (catId.includes('TYPOS') || catId.includes('CONFUSED_WORDS')) {
        category = 'grammar';
        tag = 'Word';
      }

      if (opts[category] === false) continue;

      mapped.push({
        id: `lt:${ruleId || 'rule'}:${start}:${original.toLowerCase()}`,
        ruleId: ruleId || 'lt',
        category,
        tag,
        start,
        end,
        original,
        replacement,
        alts: m.replacements.slice(1, 3).map((r) => r.value),
        note: (m.shortMessage || m.message || '').slice(0, 68),
        source: 'languagetool'
      });
    }

    return mapped;
  }

  // Optional BYO AI key deep rewrite (Gemini, OpenAI, or Groq)
  async function analyzeWithAI(text, opts = {}) {
    const provider = opts.aiProvider || 'gemini';
    const apiKey = (opts.aiKey || '').trim();
    if (!apiKey) return null;

    const systemPrompt =
      'You are Verba, a concise spoken-English coach. Return ONLY valid JSON with shape: ' +
      '{"corrected":"...","issues":[{"original":"...","replacement":"...","category":"grammar|outdated|vocab|style","tag":"1-word","note":"max 7 words"}]}. ' +
      'Flag real grammar errors, unnatural phrasing, outdated/archaic textbook words, and weak vocab. ' +
      'Ignore missing punctuation or lowercase speech transcripts. If the English is already natural, return {"corrected":"<same>","issues":[]}.';

    const userPrompt = `Accent: ${opts.accent === 'en-GB' ? 'British' : 'American'}. Spoken sentence: "${text}"`;

    let raw = '';

    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json'
          }
        })
      });
      if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
      const data = await res.json();
      raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const endpoint =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
      const model =
        provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini';

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ]
        })
      });
      if (!res.ok) throw new Error(`${provider} HTTP ${res.status}`);
      const data = await res.json();
      raw = data.choices?.[0]?.message?.content || '';
    }

    const parsed = JSON.parse(raw);
    const aiIssues = (Array.isArray(parsed.issues) ? parsed.issues : [])
      .map((item, idx) => {
        const original = String(item.original || '').trim();
        const replacement = String(item.replacement || '').trim();
        if (!original || !replacement || original.toLowerCase() === replacement.toLowerCase()) {
          return null;
        }
        const pos = text.toLowerCase().indexOf(original.toLowerCase());
        const start = pos >= 0 ? pos : 0;
        const end = pos >= 0 ? pos + original.length : original.length;
        const cat = ['grammar', 'outdated', 'vocab', 'style'].includes(item.category)
          ? item.category
          : 'vocab';
        if (opts[cat] === false) return null;

        return {
          id: `ai:${idx}:${original.toLowerCase()}`,
          ruleId: 'ai',
          category: cat,
          tag: String(item.tag || cat).slice(0, 14),
          start,
          end,
          original: pos >= 0 ? text.slice(start, end) : original,
          replacement,
          alts: [],
          note: String(item.note || '').slice(0, 64),
          source: provider
        };
      })
      .filter(Boolean);

    return {
      text,
      corrected: String(parsed.corrected || text),
      issues: aiIssues,
      source: provider
    };
  }

  function mergeIssues(baseIssues, extraIssues) {
    const merged = [...baseIssues];
    for (const ex of extraIssues) {
      const collides = merged.some((b) => !(ex.end <= b.start || ex.start >= b.end));
      if (!collides) merged.push(ex);
    }
    return merged.sort((a, b) => a.start - b.start);
  }

  window.VerbaAnalyzer = {
    analyzeOffline,
    analyzeLanguageTool,
    analyzeWithAI,
    transcribeAudioBlob,
    mergeIssues,
    applyIssuesToSentence
  };
})();
