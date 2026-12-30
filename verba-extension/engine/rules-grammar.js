// Verba Offline Grammar & Spoken-English Rule Set (v1.2)
// Every rule: { id, regex, replace, category, tag, note, alts? }
// Categories: 'grammar' | 'vocab' | 'outdated' | 'style'

(function () {
  const PAST_TO_BASE = {
    went: 'go', saw: 'see', knew: 'know', came: 'come', told: 'tell', did: 'do',
    made: 'make', took: 'take', got: 'get', gave: 'give', wrote: 'write', spoke: 'speak',
    ate: 'eat', drank: 'drink', bought: 'buy', brought: 'bring', thought: 'think',
    found: 'find', felt: 'feel', left: 'leave', lost: 'lose', met: 'meet', paid: 'pay',
    ran: 'run', said: 'say', sent: 'send', slept: 'sleep', stood: 'stand',
    understood: 'understand', won: 'win', wore: 'wear', began: 'begin', broke: 'break',
    chose: 'choose', drove: 'drive', fell: 'fall', forgot: 'forget', heard: 'hear',
    kept: 'keep', meant: 'mean', caught: 'catch', taught: 'teach', sold: 'sell',
    spent: 'spend', built: 'build', put: 'put', sat: 'sit', held: 'hold',
    flew: 'fly', grew: 'grow', drew: 'draw', threw: 'throw', blew: 'blow',
    sang: 'sing', rang: 'ring', swam: 'swim', woke: 'wake', rode: 'ride',
    became: 'become', fought: 'fight', sought: 'seek', dealt: 'deal', led: 'lead',
    fed: 'feed', bit: 'bite', hid: 'hide', tore: 'tear', froze: 'freeze',
    stole: 'steal', shook: 'shake', rose: 'rise'
  };

  const PAST_TO_PARTICIPLE = {
    went: 'gone', saw: 'seen', did: 'done', came: 'come', spoke: 'spoken',
    wrote: 'written', took: 'taken', gave: 'given', broke: 'broken',
    forgot: 'forgotten', drank: 'drunk', ate: 'eaten', ran: 'run',
    began: 'begun', chose: 'chosen', drove: 'driven', fell: 'fallen',
    rang: 'rung', sang: 'sung', swam: 'swum', wore: 'worn', tore: 'torn',
    froze: 'frozen', stole: 'stolen', shook: 'shaken', flew: 'flown',
    grew: 'grown', drew: 'drawn', threw: 'thrown', knew: 'known',
    woke: 'woken', rode: 'ridden', bit: 'bitten', hid: 'hidden', rose: 'risen'
  };

  const BASE_TO_PARTICIPLE = {
    go: 'gone', see: 'seen', do: 'done', eat: 'eaten', drink: 'drunk',
    write: 'written', speak: 'spoken', take: 'taken', give: 'given',
    break: 'broken', forget: 'forgotten', know: 'known', choose: 'chosen',
    drive: 'driven', fall: 'fallen', wear: 'worn', begin: 'begun',
    fly: 'flown', grow: 'grown', draw: 'drawn', throw: 'thrown',
    make: 'made', say: 'said', tell: 'told', send: 'sent', get: 'got',
    find: 'found', leave: 'left', lose: 'lost', meet: 'met', pay: 'paid',
    buy: 'bought', bring: 'brought', think: 'thought', feel: 'felt',
    hear: 'heard', keep: 'kept', sleep: 'slept', spend: 'spent', build: 'built',
    sell: 'sold', teach: 'taught', catch: 'caught', understand: 'understood',
    win: 'won', finish: 'finished', start: 'started', stop: 'stopped',
    work: 'worked', talk: 'talked', call: 'called', ask: 'asked', help: 'helped',
    try: 'tried', use: 'used', move: 'moved', live: 'lived', watch: 'watched',
    learn: 'learned', check: 'checked', fix: 'fixed', change: 'changed',
    share: 'shared', show: 'showed', join: 'joined', open: 'opened', close: 'closed'
  };

  const BASE_TO_PAST = {
    go: 'went', come: 'came', see: 'saw', eat: 'ate', drink: 'drank',
    buy: 'bought', bring: 'brought', meet: 'met', call: 'called', tell: 'told',
    send: 'sent', make: 'made', take: 'took', give: 'gave',
    do: 'did', speak: 'spoke', write: 'wrote', talk: 'talked', work: 'worked',
    sleep: 'slept', wake: 'woke', reach: 'reached', leave: 'left', get: 'got',
    have: 'had', say: 'said', know: 'knew', think: 'thought', find: 'found',
    feel: 'felt', hear: 'heard', keep: 'kept', lose: 'lost', pay: 'paid',
    sell: 'sold', spend: 'spent', build: 'built', teach: 'taught', catch: 'caught',
    win: 'won', stay: 'stayed', watch: 'watched', play: 'played', study: 'studied',
    finish: 'finished', start: 'started', join: 'joined', ask: 'asked', help: 'helped',
    try: 'tried', check: 'checked', fix: 'fixed', share: 'shared', forget: 'forgot'
  };

  function toThirdPerson(v) {
    const low = v.toLowerCase();
    const irregular = { do: 'does', go: 'goes', have: 'has', be: 'is' };
    if (irregular[low]) return irregular[low];
    if (/(s|sh|ch|x|z|o)$/.test(low)) return `${low}es`;
    if (/[^aeiou]y$/.test(low)) return `${low.slice(0, -1)}ies`;
    return `${low}s`;
  }

  function fromThirdPerson(v) {
    const low = v.toLowerCase();
    const irregular = { does: 'do', goes: 'go', has: 'have', is: 'be' };
    if (irregular[low]) return irregular[low];
    if (/(ches|shes|sses|xes|zes|oes)$/.test(low)) return low.slice(0, -2);
    if (/ies$/.test(low)) return `${low.slice(0, -3)}y`;
    if (low.endsWith('s')) return low.slice(0, -1);
    return low;
  }

  function pluralizeNoun(noun) {
    const low = noun.toLowerCase();
    const irregular = { person: 'people', child: 'children', man: 'men', woman: 'women', foot: 'feet', tooth: 'teeth' };
    if (irregular[low]) return irregular[low];
    if (/s$/.test(low)) return noun;
    if (/(s|sh|ch|x|z)$/.test(low)) return `${noun}es`;
    if (/[^aeiou]y$/.test(low)) return `${noun.slice(0, -1)}ies`;
    return `${noun}s`;
  }

  function singularizeNoun(noun) {
    const low = noun.toLowerCase();
    const irregular = { people: 'person', children: 'child', men: 'man', women: 'woman' };
    if (irregular[low]) return irregular[low];
    if (/ies$/.test(low)) return `${noun.slice(0, -3)}y`;
    if (/(ses|shes|ches|xes|zes)$/.test(low)) return noun.slice(0, -2);
    if (low.endsWith('s')) return noun.slice(0, -1);
    return noun;
  }

  const COMMON_VERBS_RE = 'go|come|work|play|say|know|think|want|need|like|make|take|get|live|speak|talk|do|have|eat|drink|read|write|watch|study|help|call|send|tell|ask|give|buy|drive|run|sleep|feel|seem|try|use|start|stop|love|hate|stay|look|show|meet|wait|walk|pay|keep|bring|learn|teach|hear|see|understand|believe|remember|forget|mean|change|move|open|close|pick|check|find|leave|lose|spend|win|finish|join|share|fix|build|test|agree|depend|belong|exist|remain|become|follow|create|improve|explain|suggest|recommend|mention';

  const THIRD_PERSON_VERBS_RE = 'goes|comes|works|plays|says|knows|thinks|wants|needs|likes|makes|takes|gets|lives|speaks|talks|does|has|eats|drinks|reads|writes|watches|studies|helps|calls|sends|tells|asks|gives|buys|drives|runs|sleeps|feels|seems|tries|uses|starts|stops|loves|hates|stays|looks|shows|meets|waits|walks|pays|keeps|brings|learns|teaches|hears|sees|understands|believes|remembers|forgets|means|changes|moves|opens|closes|picks|checks|finds|leaves|loses|spends|wins|finishes|joins|shares|fixes|builds|tests|agrees|depends|exists';

  const PAST_VERBS_RE = Object.keys(PAST_TO_BASE).filter((k) => k !== 'put').join('|');
  const PARTICIPLE_ERR_RE = Object.keys(PAST_TO_PARTICIPLE).join('|');
  const BASE_AFTER_HAVE_RE = 'go|see|do|eat|drink|write|speak|take|give|break|forget|know|choose|drive|wear|begin|grow|throw|finish|leave|meet|send|lose|buy|bring|feel|hear|keep|sleep|spend|build|sell|teach|catch|understand|win';
  const SINGULAR_COUNTABLE_RE = 'mistake|error|bug|issue|problem|question|doubt|change|thing|reason|example|day|week|month|year|hour|minute|second|word|sentence|friend|colleague|idea|option|point|task|file|feature|step|part|place|person|child|man|woman|rule|tip|way|project|meeting|call|email|message|team|member|user|client|customer|student|book|tool|app|page|line|note|card|item|choice|detail|difference|benefit|challenge|goal|plan|skill|video|photo|picture|song|movie';
  const PLURAL_COUNTABLE_RE = 'mistakes|errors|bugs|issues|problems|questions|doubts|changes|things|reasons|examples|days|weeks|months|years|hours|minutes|seconds|words|sentences|friends|colleagues|ideas|options|points|tasks|files|features|steps|parts|places|people|children|men|women|rules|tips|ways|projects|meetings|calls|emails|messages|teams|members|users|clients|customers|students|books|tools|apps|pages|lines|notes|cards|items|choices|details|differences|benefits|challenges|goals|plans|skills|videos|photos|pictures|songs|movies';

  const OPT_ADJ = '(?:(?:grammatical|grammar|spelling|typing|new|good|bad|big|small|other|important|minor|major|simple|common|real|wrong|right|extra|basic|quick|different|same|similar|specific|certain|main|next|last|first|previous|recent|old|silly|stupid|serious|small|large|clear|short|long|better|best|worse|worst|hard|easy|great|nice)\\s+){0,2}';

  window.VERBA_GRAMMAR_RULES = [
    // ── Subject–verb agreement ──
    { id: 'sv-he-dont', regex: /\b(he|she|it|everyone|everybody|someone|somebody|nobody|anyone|anybody|no\s+one)\s+don'?t\b/gi, replace: "$1 doesn't", category: 'grammar', tag: 'Verb', note: "Singular subject uses doesn't" },
    { id: 'sv-he-do-not', regex: /\b(he|she|it|everyone|everybody|someone|somebody|nobody|anyone|anybody|no\s+one)\s+do\s+not\b/gi, replace: '$1 does not', category: 'grammar', tag: 'Verb', note: 'Singular subject uses does not' },
    { id: 'sv-he-have', regex: /(?<!\b(?:do|does|did|will|would|can|could|should|shall|may|might|must|let|make|made|help|helped|let's)\s+)\b(he|she|it|everyone|everybody|someone|somebody|nobody|anyone|anybody|no\s+one)\s+have\b/gi, replace: '$1 has', category: 'grammar', tag: 'Verb', note: 'Use has with singular subjects' },
    { id: 'sv-they-has', regex: /\b(i|you|we|they|people|children|men|women)\s+has\b/gi, replace: '$1 have', category: 'grammar', tag: 'Verb', note: 'Use have with I / you / we / they' },
    { id: 'sv-they-was', regex: /\b(they|we|you|people|children|men|women)\s+was\b/gi, replace: '$1 were', category: 'grammar', tag: 'Verb', note: 'Use were with plural / you' },
    { id: 'sv-they-is', regex: /\b(they|we|you|people|children|men|women)\s+is\b/gi, replace: '$1 are', category: 'grammar', tag: 'Verb', note: 'Use are with plural subjects' },
    { id: 'sv-i-is', regex: /\bi\s+is\b/gi, replace: 'I am', category: 'grammar', tag: 'Verb', note: 'Use am with I' },
    { id: 'sv-i-are', regex: /\bi\s+are\b/gi, replace: 'I am', category: 'grammar', tag: 'Verb', note: 'Use am with I' },
    { id: 'sv-he-are', regex: /\b(he|she|it)\s+are\b/gi, replace: '$1 is', category: 'grammar', tag: 'Verb', note: 'Use is with singular subjects' },
    { id: 'sv-he-were', regex: /\b(he|she|it)\s+were\b(?!\s+(?:going|to|me|you|able|here))/gi, replace: '$1 was', category: 'grammar', tag: 'Verb', note: 'Use was (unless hypothetical)' },
    { id: 'sv-they-doesnt', regex: /\b(i|you|we|they|people)\s+doesn'?t\b/gi, replace: "$1 don't", category: 'grammar', tag: 'Verb', note: "Use don't with I / you / we / they" },
    { id: 'sv-they-does-not', regex: /\b(i|you|we|they|people)\s+does\s+not\b/gi, replace: '$1 do not', category: 'grammar', tag: 'Verb', note: 'Use do not with I / you / we / they' },
    { id: 'sv-do-he', regex: /\bdo\s+(he|she|it|everyone|everybody|someone|somebody|anyone|nobody)\b/gi, replace: 'does $1', category: 'grammar', tag: 'Verb', note: 'Use "does" with he / she / it' },
    { id: 'sv-does-they', regex: /\bdoes\s+(i|you|we|they|people)\b/gi, replace: 'do $1', category: 'grammar', tag: 'Verb', note: 'Use "do" with I / you / we / they' },
    { id: 'sv-is-they', regex: /\bis\s+(you|we|they|people)\b/gi, replace: 'are $1', category: 'grammar', tag: 'Verb', note: 'Use "are" with you / we / they' },
    { id: 'sv-was-they', regex: /\bwas\s+(you|we|they|people)\b/gi, replace: 'were $1', category: 'grammar', tag: 'Verb', note: 'Use "were" with you / we / they' },
    { id: 'sv-are-he', regex: /\bare\s+(he|she|it)\b/gi, replace: 'is $1', category: 'grammar', tag: 'Verb', note: 'Use "is" with he / she / it' },
    { id: 'sv-has-they', regex: /\bhas\s+(i|you|we|they)\b/gi, replace: 'have $1', category: 'grammar', tag: 'Verb', note: 'Use "have" with I / you / we / they' },
    { id: 'sv-have-he', regex: /\bhave\s+(he|she|it)\b/gi, replace: 'has $1', category: 'grammar', tag: 'Verb', note: 'Use "has" with he / she / it' },
    // Singular subject + base verb (works anywhere, skips questions/modals like "Does she go?")
    { id: 'sv-she-go', regex: new RegExp(`(?<!\\b(?:do|does|did|will|would|can|could|should|shall|may|might|must|let|make|made|help|helped|let's)\\s+)\\b(he|she|it|everyone|everybody|someone|somebody|nobody|anyone|anybody)\\s+(${COMMON_VERBS_RE})\\b(?!\\s+(?:not|no)\\b)`, 'gi'), replace: (m, s, v) => `${s} ${toThirdPerson(v)}`, category: 'grammar', tag: 'Verb', note: 'Add -s / -es for singular subjects' },
    // Plural subject / I / you + 3rd-person -s verb (e.g. "I goes", "they works")
    { id: 'sv-i-goes', regex: new RegExp(`\\b(i|you|we|they)\\s+(${THIRD_PERSON_VERBS_RE})\\b`, 'gi'), replace: (m, s, v) => `${s === 'i' ? 'I' : s} ${fromThirdPerson(v)}`, category: 'grammar', tag: 'Verb', note: 'Drop -s with I / you / we / they' },
    { id: 'sv-does-verb-s', regex: new RegExp(`\\b(doesn'?t|does\\s+not|does\\s+(?:he|she|it|everyone|someone|anyone))\\s+(${THIRD_PERSON_VERBS_RE})\\b`, 'gi'), replace: (m, aux, v) => `${aux} ${fromThirdPerson(v)}`, category: 'grammar', tag: 'Verb', note: 'Use base verb after does / doesn’t' },
    { id: 'sv-dont-verb-s', regex: new RegExp(`\\b(don'?t|do\\s+not)\\s+(${THIRD_PERSON_VERBS_RE})\\b`, 'gi'), replace: (m, aux, v) => `${aux} ${fromThirdPerson(v)}`, category: 'grammar', tag: 'Verb', note: 'Use base verb after don’t' },
    { id: 'sv-news-are', regex: /\b(the\s+)?news\s+are\b/gi, replace: '$1news is', category: 'grammar', tag: 'Verb', note: 'News is uncountable (singular)' },
    { id: 'sv-one-of-my', regex: new RegExp(`\\bone\\s+of\\s+(my|the|our|your|his|her|their)\\s+(${SINGULAR_COUNTABLE_RE})\\b`, 'gi'), replace: (m, det, noun) => `one of ${det} ${pluralizeNoun(noun)}`, category: 'grammar', tag: 'Plural', note: 'Use plural noun after "one of"' },
    { id: 'sv-there-is-plural', regex: /\bthere\s+(is|was)\s+(many|several|multiple|two|three|four|five|six|seven|eight|nine|ten|some|a\s+lot\s+of|lots\s+of)\s+(\w+s)\b/gi, replace: (m, be, q, n) => `there ${be.toLowerCase() === 'is' ? 'are' : 'were'} ${q} ${n}`, category: 'grammar', tag: 'Verb', note: 'Match verb with plural noun' },
    { id: 'sv-both-is', regex: /\bboth\s+(?:of\s+(?:them|us|you)\s+)?(is|was|has)\b/gi, replace: (m, v) => m.replace(new RegExp(`\\b${v}$`, 'i'), { is: 'are', was: 'were', has: 'have' }[v.toLowerCase()]), category: 'grammar', tag: 'Verb', note: '"Both" takes a plural verb' },

    // ── Missing do/don't & "am/is/are + base verb" ──
    { id: 'aux-i-not-verb', regex: new RegExp(`\\b(i|you|we|they)\\s+(?:not|no)\\s+(${COMMON_VERBS_RE})\\b`, 'gi'), replace: (m, s, v) => `${s === 'i' ? 'I' : s} don't ${v}`, category: 'grammar', tag: 'Verb', note: 'Use "don\'t" before a verb' },
    { id: 'aux-he-not-verb', regex: new RegExp(`\\b(he|she|it)\\s+(?:not|no)\\s+(${COMMON_VERBS_RE})\\b`, 'gi'), replace: (m, s, v) => `${s} doesn't ${v}`, category: 'grammar', tag: 'Verb', note: 'Use "doesn\'t" before a verb' },
    { id: 'aux-i-not-adj', regex: /\bi\s+(?:don'?t|didn'?t|not)\s+(sure|happy|sad|angry|ready|busy|free|late|early|available|interested|able|okay|ok|fine|good|tired|hungry|afraid|worried|confused)\b/gi, replace: (m, adj) => /didn/i.test(m) ? `I wasn't ${adj}` : `I'm not ${adj}`, category: 'grammar', tag: 'Verb', note: 'Use "am/was not" with adjectives' },
    { id: 'aux-he-not-adj', regex: /\b(he|she|it)\s+(?:doesn'?t|didn'?t|not)\s+(sure|happy|sad|angry|ready|busy|free|late|early|available|interested|able|okay|ok|fine|good|tired)\b/gi, replace: (m, s, adj) => /didn/i.test(m) ? `${s} wasn't ${adj}` : `${s} isn't ${adj}`, category: 'grammar', tag: 'Verb', note: 'Use "isn\'t/wasn\'t" with adjectives' },
    { id: 'aux-they-not-adj', regex: /\b(you|we|they)\s+(?:don'?t|didn'?t|not)\s+(sure|happy|sad|angry|ready|busy|free|late|early|available|interested|able|okay|ok|fine|good|tired)\b/gi, replace: (m, s, adj) => /didn/i.test(m) ? `${s} weren't ${adj}` : `${s} aren't ${adj}`, category: 'grammar', tag: 'Verb', note: 'Use "aren\'t/weren\'t" with adjectives' },
    { id: 'aux-are-you-verb', regex: /\bare\s+(you|we|they)\s+(agree|understand|know|like|love|hate|want|need|believe|mean|remember|forget|think|hear|see|have|come|go|work|speak)\b/gi, replace: 'do $1 $2', category: 'grammar', tag: 'Question', note: 'Use "do" (not "are") for this question' },
    { id: 'aux-is-he-verb', regex: /\bis\s+(he|she|it)\s+(agree|understand|know|like|love|hate|want|need|believe|mean|remember|forget|think|hear|see|have|come|go|work|speak)\b/gi, replace: 'does $1 $2', category: 'grammar', tag: 'Question', note: 'Use "does" (not "is") for this question' },
    { id: 'aux-be-base-verb', regex: /\b(i am|i'm|he is|he's|she is|she's|it is|it's|we are|we're|they are|they're|you are|you're|i was|he was|she was|we were|they were)\s+(go|come|work|stay|speak|talk|know|like|want|need|think|believe|understand|agree|mean|seem|exist|belong|depend|eat|drink|buy|sell|make|take|give|have|do|say|tell|ask|call|send|wait|help|try|use|learn|play|watch|study|sleep|run|walk|read|write|check|fix|share|join|leave|start|finish)\b/gi, replace: (m, be, v) => {
      const b = be.toLowerCase();
      const vl = v.toLowerCase();
      const subj = b.startsWith('i') ? 'I' : b.startsWith('he') ? 'he' : b.startsWith('she') ? 'she' : b.startsWith('it') ? 'it' : b.startsWith('we') ? 'we' : b.startsWith('they') ? 'they' : 'you';
      const isPast = b.includes('was') || b.includes('were');
      if (isPast) return `${subj} ${BASE_TO_PAST[vl] || vl}`;
      if (['he', 'she', 'it'].includes(subj)) return `${subj} ${toThirdPerson(vl)}`;
      return `${subj} ${vl}`;
    }, category: 'grammar', tag: 'Verb', note: 'Drop am/is/are/was before a base verb' },
    { id: 'aux-be-past-verb', regex: /\b(i am|i'm|he is|she is|we are|they are|you are|i was|he was|she was|we were|they were|you were)\s+(went|came|saw|ate|drank|bought|spoke|wrote|took|gave|ran|slept|did|got)\b/gi, replace: (m, be, v) => {
      const b = be.toLowerCase();
      const subj = b.startsWith('i') ? 'I' : b.startsWith('he') ? 'he' : b.startsWith('she') ? 'she' : b.startsWith('we') ? 'we' : b.startsWith('they') ? 'they' : 'you';
      return `${subj} ${v.toLowerCase()}`;
    }, category: 'grammar', tag: 'Tense', note: 'Drop am/is/are/was before a past verb' },

    // ── Did / modal / tense errors ──
    { id: 'tense-did-past', regex: new RegExp(`\\b(didn'?t|did\\s+not|did\\s+(?:i|you|we|they|he|she|it))\\s+(${PAST_VERBS_RE})\\b`, 'gi'), replace: (m, aux, v) => `${aux} ${PAST_TO_BASE[v.toLowerCase()] || v}`, category: 'grammar', tag: 'Tense', note: 'Use base verb after did / didn’t' },
    { id: 'tense-do-past', regex: new RegExp(`\\b(don'?t|do\\s+not|do\\s+(?:i|you|we|they)|doesn'?t|does\\s+(?:he|she|it))\\s+(${PAST_VERBS_RE})\\b`, 'gi'), replace: (m, aux, v) => `${aux} ${PAST_TO_BASE[v.toLowerCase()] || v}`, category: 'grammar', tag: 'Tense', note: 'Use base verb after do / does / don’t' },
    { id: 'tense-have-part-err', regex: new RegExp(`\\b(have|has|had|'ve|'d)\\s+(${PARTICIPLE_ERR_RE})\\b`, 'gi'), replace: (m, aux, v) => `${aux} ${PAST_TO_PARTICIPLE[v.toLowerCase()] || v}`, category: 'grammar', tag: 'Tense', note: 'Use the past participle after have / has / had' },
    { id: 'tense-have-base-err', regex: new RegExp(`\\b(have|has|had)\\s+(${BASE_AFTER_HAVE_RE})\\b`, 'gi'), replace: (m, aux, v) => `${aux} ${BASE_TO_PARTICIPLE[v.toLowerCase()] || v}`, category: 'grammar', tag: 'Tense', note: 'Use past participle after have / has / had' },
    { id: 'tense-modal-to', regex: /\b(will|would|can|could|should|may|might|must)\s+to\s+(\w+)\b/gi, replace: '$1 $2', category: 'grammar', tag: 'Modal', note: 'Drop "to" after modal verbs' },
    { id: 'tense-modal-past', regex: new RegExp(`\\b(will|would|can|could|should|may|might|must)\\s+(${PAST_VERBS_RE})\\b`, 'gi'), replace: (m, mod, v) => `${mod} ${PAST_TO_BASE[v.toLowerCase()] || v}`, category: 'grammar', tag: 'Tense', note: 'Use base verb after modal verbs' },
    { id: 'tense-modal-s', regex: new RegExp(`\\b(will|would|can|could|should|may|might|must)\\s+(${THIRD_PERSON_VERBS_RE})\\b`, 'gi'), replace: (m, mod, v) => `${mod} ${fromThirdPerson(v)}`, category: 'grammar', tag: 'Modal', note: 'Use base verb after modal verbs' },
    { id: 'tense-to-past', regex: new RegExp(`\\bto\\s+(${PAST_VERBS_RE})\\b`, 'gi'), replace: (m, v) => `to ${PAST_TO_BASE[v.toLowerCase()] || v}`, category: 'grammar', tag: 'Tense', note: 'Use base verb after "to"' },
    { id: 'tense-for-verb', regex: /\bfor\s+(give|make|get|see|do|go|come|eat|buy|take|find|ask|tell|show|fix|build|send|speak|learn|know|understand|create|improve|solve|explain|discuss|finish|write|read)\b/gi, replace: 'to $1', category: 'grammar', tag: 'Prep', note: 'Use "to + verb" for purpose (not "for + verb")', alts: ['for $1ing'] },
    { id: 'tense-can-able', regex: /\b(can|could|will|may|might)\s+(?:be\s+)?able\s+to\b/gi, replace: '$1', category: 'grammar', tag: 'Redundant', note: 'Don’t combine modal with "able to"', alts: ['am able to', 'will be able to'] },
    { id: 'tense-didnt-able', regex: /\b(didn'?t|don'?t|doesn'?t)\s+able\s+to\b/gi, replace: (m, aux) => /didn/i.test(aux) ? "wasn't able to" : "can't", category: 'grammar', tag: 'Verb', note: 'Use wasn\'t able to / couldn\'t', alts: ["couldn't"] },
    { id: 'tense-yesterday-present', regex: /\b(yesterday|last\s+night|last\s+week|last\s+month|last\s+year)\s+(i|we|they|you|he|she)\s+(go|come|see|eat|drink|buy|meet|call|tell|send|make|take|give|do|speak|write|talk|work|sleep|reach|leave|get|have|watch|study|finish|start)\b/gi, replace: (m, t, s, v) => `${t} ${s === 'i' ? 'I' : s} ${BASE_TO_PAST[v.toLowerCase()] || v}`, category: 'grammar', tag: 'Tense', note: 'Use past tense with past time expressions' },
    { id: 'tense-since-duration', regex: /\bsince\s+(a\s+few|\d+|two|three|four|five|six|seven|eight|nine|ten|many|several|last\s+couple\s+of)\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)\b/gi, replace: 'for $1 $2', category: 'grammar', tag: 'Prep', note: 'Use "for" with a duration of time' },
    { id: 'tense-before-ago', regex: /\bbefore\s+(a\s+few|\d+|two|three|four|five|six|seven|eight|nine|ten)\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)\b/gi, replace: '$1 $2 ago', category: 'grammar', tag: 'Phrase', note: 'Say "$1 $2 ago" for past time' },
    { id: 'tense-from-yesterday', regex: /\bfrom\s+(yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|last\s+(?:week|month|year)|morning|20\d\d)\b/gi, replace: 'since $1', category: 'grammar', tag: 'Prep', note: 'Use "since" with a start point' },
    { id: 'tense-am-working-since', regex: /\b(i am|i'm|he is|she is|we are|they are)\s+(\w+ing)\s+(.*?)\s+(since|for)\s+(yesterday|morning|monday|tuesday|wednesday|thursday|friday|last\s+(?:week|month|year)|20\d\d|(?:a\s+few|\d+|two|three|four|five|six|seven|eight|nine|ten|many|several)\s+(?:minutes?|hours?|days?|weeks?|months?|years?))\b/gi, replace: (m, be, ving, mid, sf, time) => {
      const b = be.toLowerCase();
      const subj = b.startsWith('i') ? "I've been" : b.startsWith('we') ? "we've been" : b.startsWith('they') ? "they've been" : b.startsWith('he') ? "he's been" : "she's been";
      const isDur = /(?:a\s+few|\d+|two|three|four|five|six|seven|eight|nine|ten|many|several)\s+(?:minutes?|hours?|days?|weeks?|months?|years?)/i.test(time);
      const fixedSf = isDur ? 'for' : sf;
      return `${subj} ${ving}${mid ? ' ' + mid : ''} ${fixedSf} ${time}`;
    }, category: 'grammar', tag: 'Tense', note: 'Use "have been + -ing" with since / for' },
    { id: 'tense-should-of', regex: /\b(should|could|would|must|might)\s+of\b/gi, replace: '$1 have', category: 'grammar', tag: 'Grammar', note: 'Use "have" (not "of")' },
    { id: 'tense-used-to-go', regex: /\bi\s+use\s+to\b/gi, replace: 'I used to', category: 'grammar', tag: 'Tense', note: 'Past habit takes "used to"' },
    { id: 'tense-suppose-to', regex: /\b(is|am|are|was|were)\s+suppose\s+to\b/gi, replace: '$1 supposed to', category: 'grammar', tag: 'Tense', note: 'Use "supposed to"' },

    // ── Stative verbs wrongly in -ing ──
    { id: 'stative-agree', regex: /\b(i am|i'm|we are|we're|they are|they're|he is|she is)\s+agree\b/gi, replace: (m, p) => p.toLowerCase().startsWith('i') ? 'I agree' : p.toLowerCase().startsWith('we') ? 'we agree' : p.toLowerCase().startsWith('they') ? 'they agree' : `${p.split(' ')[0]} agrees`, category: 'grammar', tag: 'Verb', note: 'Agree is a verb — drop am/is/are' },
    { id: 'stative-understand', regex: /\b(i am|i'm)\s+understanding\b/gi, replace: 'I understand', category: 'grammar', tag: 'Verb', note: 'Use simple present for state verbs' },
    { id: 'stative-knowing', regex: /\b(i am|i'm|we are|we're|he is|she is)\s+knowing\b/gi, replace: (m, p) => p.toLowerCase().startsWith('i') ? 'I know' : p.toLowerCase().startsWith('we') ? 'we know' : `${p.split(' ')[0]} knows`, category: 'grammar', tag: 'Verb', note: 'Know is rarely used with -ing' },
    { id: 'stative-having', regex: /\b(i am|i'm)\s+having\s+(a\s+(?:car|bike|house|laptop|phone|question|doubt|problem|issue|meeting|idea|brother|sister|dog|cat|cold|fever|headache)|two|three|no\s+idea|some\s+questions|some\s+issues|some\s+problems|some\s+doubts)\b/gi, replace: 'I have $2', category: 'grammar', tag: 'Verb', note: 'Use "I have" for possession/states' },
    { id: 'stative-belong', regex: /\b(i am|i'm)\s+belong(?:ing)?\s+to\b/gi, replace: 'I am from', category: 'grammar', tag: 'Verb', note: 'More natural: "I am from"', alts: ['I belong to'] },
    { id: 'stative-depend', regex: /\b(it is|it's|i am|i'm)\s+depend(?:s)?\s+(on|of)\b/gi, replace: (m, p) => p.toLowerCase().startsWith('it') ? 'it depends on' : 'I depend on', category: 'grammar', tag: 'Verb', note: 'Drop is/am — "it depends on"' },
    { id: 'stative-wanting', regex: /\b(i am|i'm)\s+wanting\b/gi, replace: 'I want', category: 'grammar', tag: 'Verb', note: 'Use simple "I want"' },
    { id: 'stative-needing', regex: /\b(i am|i'm)\s+needing\b/gi, replace: 'I need', category: 'grammar', tag: 'Verb', note: 'Use simple "I need"' },
    { id: 'stative-liking', regex: /\b(i am|i'm)\s+liking\b/gi, replace: 'I like', category: 'grammar', tag: 'Verb', note: 'Use simple "I like"' },

    // ── Quantifiers, Determiners & Plurals ──
    { id: 'pl-some-singular', regex: new RegExp(`\\b(some|many|several|multiple|few|a\\s+few|various|different|these|those|two|three|four|five|six|seven|eight|nine|ten|\\d+)\\s+(${OPT_ADJ})(${SINGULAR_COUNTABLE_RE})\\b`, 'gi'), replace: (m, q, adj, noun) => `${q} ${adj || ''}${pluralizeNoun(noun)}`, category: 'grammar', tag: 'Plural', note: 'Use plural noun after "$1"' },
    { id: 'pl-every-plural', regex: new RegExp(`\\b(every|each)\\s+(${PLURAL_COUNTABLE_RE})\\b`, 'gi'), replace: (m, q, noun) => `${q} ${singularizeNoun(noun)}`, category: 'grammar', tag: 'Plural', note: 'Use singular noun after "$1"' },
    { id: 'pl-this-plural', regex: new RegExp(`\\b(this|that)\\s+(${PLURAL_COUNTABLE_RE})\\b`, 'gi'), replace: (m, d, noun) => `${d.toLowerCase() === 'this' ? 'these' : 'those'} ${noun}`, category: 'grammar', tag: 'Agree', note: 'Use these / those with plural nouns' },
    { id: 'pl-a-plural', regex: new RegExp(`\\ban?\\s+(${PLURAL_COUNTABLE_RE})\\b`, 'gi'), replace: '$1', category: 'grammar', tag: 'Article', note: 'Drop a / an before plural nouns', alts: ['some $1'] },

    // ── Uncountable nouns wrongly pluralized ──
    { id: 'unc-informations', regex: /\binformations\b/gi, replace: 'information', category: 'grammar', tag: 'Noun', note: 'Information has no plural', alts: ['details', 'facts'] },
    { id: 'unc-advices', regex: /\badvices\b/gi, replace: 'advice', category: 'grammar', tag: 'Noun', note: 'Advice has no plural', alts: ['tips', 'suggestions'] },
    { id: 'unc-feedbacks', regex: /\bfeedbacks\b/gi, replace: 'feedback', category: 'grammar', tag: 'Noun', note: 'Feedback is uncountable', alts: ['comments', 'notes'] },
    { id: 'unc-equipments', regex: /\bequipments\b/gi, replace: 'equipment', category: 'grammar', tag: 'Noun', note: 'Equipment is uncountable' },
    { id: 'unc-furnitures', regex: /\bfurnitures\b/gi, replace: 'furniture', category: 'grammar', tag: 'Noun', note: 'Furniture is uncountable' },
    { id: 'unc-luggages', regex: /\bluggages\b/gi, replace: 'luggage', category: 'grammar', tag: 'Noun', note: 'Luggage is uncountable', alts: ['bags'] },
    { id: 'unc-staffs', regex: /\bstaffs\b/gi, replace: 'staff', category: 'grammar', tag: 'Noun', note: 'Use staff or staff members' },
    { id: 'unc-homeworks', regex: /\bhomeworks\b/gi, replace: 'homework', category: 'grammar', tag: 'Noun', note: 'Homework is uncountable' },
    { id: 'unc-knowledges', regex: /\bknowledges\b/gi, replace: 'knowledge', category: 'grammar', tag: 'Noun', note: 'Knowledge is uncountable' },
    { id: 'unc-grammars', regex: /\bgrammars\b/gi, replace: 'grammar', category: 'grammar', tag: 'Noun', note: 'Grammar is uncountable' },
    { id: 'unc-a-grammar', regex: /\b(a|some)\s+(wrong|bad|good)\s+grammar\b/gi, replace: '$2 grammar', category: 'grammar', tag: 'Grammar', note: 'Grammar is uncountable — drop "$1"', alts: ['$1 $2 grammar mistakes'] },
    { id: 'unc-childs', regex: /\bchilds\b/gi, replace: 'children', category: 'grammar', tag: 'Plural', note: 'Irregular plural: children' },
    { id: 'unc-womens', regex: /\bwomens\b/gi, replace: 'women', category: 'grammar', tag: 'Plural', note: 'Irregular plural: women' },
    { id: 'unc-mens', regex: /\bmens\b/gi, replace: 'men', category: 'grammar', tag: 'Plural', note: 'Irregular plural: men' },
    { id: 'unc-peoples', regex: /\bpeoples\b/gi, replace: 'people', category: 'grammar', tag: 'Plural', note: 'People is already plural' },
    { id: 'unc-a-advice', regex: /\ban?\s+(advice|information|feedback|furniture|equipment|luggage|news|grammar)\b/gi, replace: 'some $1', category: 'grammar', tag: 'Article', note: 'Uncountable noun — skip a/an', alts: ['a piece of $1'] },

    // ── Comparatives & superlatives ──
    { id: 'comp-double', regex: /\bmore\s+(better|worse|easier|harder|faster|slower|bigger|smaller|nicer|earlier|later|closer|stronger|weaker|cheaper|smarter|happier|safer|clearer)\b/gi, replace: '$1', category: 'grammar', tag: 'Double', note: 'Avoid double comparative' },
    { id: 'comp-super-double', regex: /\bmost\s+(best|worst|easiest|hardest|fastest|slowest|biggest|smallest|nicest|earliest|latest|closest|strongest|cheapest|smartest|happiest)\b/gi, replace: '$1', category: 'grammar', tag: 'Double', note: 'Avoid double superlative' },
    { id: 'comp-gooder', regex: /\bgooder\b/gi, replace: 'better', category: 'grammar', tag: 'Form', note: 'Irregular comparative' },
    { id: 'comp-badder', regex: /\bbadder\b/gi, replace: 'worse', category: 'grammar', tag: 'Form', note: 'Irregular comparative' },
    { id: 'comp-worser', regex: /\bworser\b/gi, replace: 'worse', category: 'grammar', tag: 'Form', note: 'Use worse' },
    { id: 'comp-more-good', regex: /\bmore\s+good\b/gi, replace: 'better', category: 'grammar', tag: 'Form', note: 'Use better' },
    { id: 'comp-less-people', regex: /\bless\s+(people|users|errors|bugs|mistakes|items|options|meetings|hours|days|weeks|things|questions|tasks)\b/gi, replace: 'fewer $1', category: 'grammar', tag: 'Usage', note: 'Use fewer for countable nouns' },
    { id: 'comp-much-people', regex: /\bmuch\s+(people|friends|users|ideas|things|questions|problems|errors|mistakes|tasks)\b/gi, replace: 'many $1', category: 'grammar', tag: 'Usage', note: 'Use many for countable nouns' },

    // ── Prepositions ──
    { id: 'prep-discuss-about', regex: /\bdiscuss\s+about\b/gi, replace: 'discuss', category: 'grammar', tag: 'Prep', note: 'Discuss takes no preposition', alts: ['talk about'] },
    { id: 'prep-mention-about', regex: /\bmention(?:ed|ing|s)?\s+about\b/gi, replace: (m) => m.replace(/\s+about$/i, ''), category: 'grammar', tag: 'Prep', note: 'Mention takes no "about"' },
    { id: 'prep-emphasize-on', regex: /\bemphasiz(?:e|ed|ing|es)\s+on\b/gi, replace: (m) => m.replace(/\s+on$/i, ''), category: 'grammar', tag: 'Prep', note: 'Drop "on" after emphasize' },
    { id: 'prep-explain-me', regex: /\b(explain|suggest|recommend)\s+(me|him|her|them|us)\b/gi, replace: '$1 to $2', category: 'grammar', tag: 'Prep', note: 'Use "$1 to $2"' },
    { id: 'prep-reply-me', regex: /\breply\s+(me|him|her|them|us)\b/gi, replace: 'reply to $1', category: 'grammar', tag: 'Prep', note: 'Use "reply to $1"' },
    { id: 'prep-answer-to', regex: /\banswer\s+to\s+(me|him|her|them|us|this|that)\b/gi, replace: 'answer $1', category: 'grammar', tag: 'Prep', note: 'Drop "to" after answer' },
    { id: 'prep-call-to', regex: /\bcall\s+to\s+(me|him|her|them|us|you)\b/gi, replace: 'call $1', category: 'grammar', tag: 'Prep', note: 'Drop "to" after call' },
    { id: 'prep-return-back', regex: /\breturn\s+back\b/gi, replace: 'return', category: 'grammar', tag: 'Redundant', note: 'Return already means go back', alts: ['go back', 'come back'] },
    { id: 'prep-revert-back', regex: /\brevert\s+back\b/gi, replace: 'reply', category: 'grammar', tag: 'Redundant', note: 'Say reply or get back to you', alts: ['get back', 'respond'] },
    { id: 'prep-reply-back', regex: /\breply\s+back\b/gi, replace: 'reply', category: 'grammar', tag: 'Redundant', note: 'Drop "back" after reply' },
    { id: 'prep-repeat-again', regex: /\brepeat\s+again\b/gi, replace: 'repeat', category: 'grammar', tag: 'Redundant', note: 'Repeat already means again', alts: ['say that again'] },
    { id: 'prep-enter-into', regex: /\benter\s+into\s+(the\s+|a\s+)?(room|meeting|call|office|building|car|house|chat)\b/gi, replace: 'enter $1$2', category: 'grammar', tag: 'Prep', note: 'Drop "into" for physical spaces', alts: ['join $1$2'] },
    { id: 'prep-go-to-home', regex: /\b(go|goes|going|went|come|came|coming|back|reach|reached)\s+to\s+home\b/gi, replace: '$1 home', category: 'grammar', tag: 'Prep', note: 'Drop "to" before home' },
    { id: 'prep-married-with', regex: /\bmarried\s+with\b/gi, replace: 'married to', category: 'grammar', tag: 'Prep', note: 'Use "married to"' },
    { id: 'prep-cope-up', regex: /\bcope\s+up\s+with\b/gi, replace: 'cope with', category: 'grammar', tag: 'Prep', note: 'Drop "up" — cope with', alts: ['handle', 'keep up with'] },
    { id: 'prep-comprise-of', regex: /\bcomprise\s+of\b/gi, replace: 'include', category: 'grammar', tag: 'Prep', note: 'Comprise takes no "of"', alts: ['consist of', 'comprise'] },
    { id: 'prep-listen-me', regex: /\blisten\s+(me|him|her|them|us|this|that|music|podcast|songs?)\b/gi, replace: 'listen to $1', category: 'grammar', tag: 'Prep', note: 'Always "listen to"' },
    { id: 'prep-wait-me', regex: /\bwait\s+(me|him|her|them|us|you)\b/gi, replace: 'wait for $1', category: 'grammar', tag: 'Prep', note: 'Use "wait for"' },
    { id: 'prep-tell-to', regex: /\btell\s+to\s+(me|him|her|them|us|you)\b/gi, replace: 'tell $1', category: 'grammar', tag: 'Prep', note: 'Drop "to" after tell' },
    { id: 'prep-ask-to', regex: /\bask\s+to\s+(me|him|her|them|us|you)\b/gi, replace: 'ask $1', category: 'grammar', tag: 'Prep', note: 'Drop "to" after ask' },
    { id: 'prep-good-in', regex: /\bgood\s+in\s+(english|math|coding|speaking|writing|design|sports|communication|managing|grammar)\b/gi, replace: 'good at $1', category: 'grammar', tag: 'Prep', note: 'Use "good at" for skills' },
    { id: 'prep-interested-on', regex: /\binterested\s+on\b/gi, replace: 'interested in', category: 'grammar', tag: 'Prep', note: 'Use "interested in"' },
    { id: 'prep-afraid-from', regex: /\bafraid\s+from\b/gi, replace: 'afraid of', category: 'grammar', tag: 'Prep', note: 'Use "afraid of"' },
    { id: 'prep-angry-on', regex: /\bangry\s+on\b/gi, replace: 'angry at', category: 'grammar', tag: 'Prep', note: 'Use angry at / with', alts: ['angry with', 'upset with'] },
    { id: 'prep-proud-for', regex: /\bproud\s+for\b/gi, replace: 'proud of', category: 'grammar', tag: 'Prep', note: 'Use "proud of"' },
    { id: 'prep-depend-of', regex: /\b(depend|depends|depended|depending)\s+of\b/gi, replace: '$1 on', category: 'grammar', tag: 'Prep', note: 'Use "depend on"' },
    { id: 'prep-access-of', regex: /\baccess\s+of\b/gi, replace: 'access to', category: 'grammar', tag: 'Prep', note: 'Use "access to"' },
    { id: 'prep-give-the-access', regex: /\b(give|gives|gave|grant|enable)\s+(?:me\s+|us\s+)?the\s+access\b/gi, replace: (m) => m.replace(/\bthe\s+access\b/i, 'access'), category: 'grammar', tag: 'Article', note: 'Drop "the" — say "give access"' },
    { id: 'prep-reach-to', regex: /\b(reach|reaches|reached|reaching)\s+to\s+(the\s+)?(office|home|airport|station|meeting|destination|work)\b/gi, replace: '$1 $2$3', category: 'grammar', tag: 'Prep', note: 'Drop "to" after reach', alts: ['got to $2$3'] },
    { id: 'prep-order-for', regex: /\b(order|orders|ordered|ordering)\s+for\s+(a|the|some|food|coffee|lunch|dinner|pizza)\b/gi, replace: '$1 $2', category: 'grammar', tag: 'Prep', note: 'Drop "for" after order' },
    { id: 'prep-senior-than', regex: /\b(senior|junior|superior|inferior)\s+than\b/gi, replace: '$1 to', category: 'grammar', tag: 'Prep', note: 'Use "to" after senior/junior' },
    { id: 'prep-prefer-than', regex: /\bprefer\s+(\w+)\s+than\s+(\w+)\b/gi, replace: 'prefer $1 to $2', category: 'grammar', tag: 'Prep', note: 'Use "prefer X to Y"' },
    { id: 'prep-in-monday', regex: /\bin\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, replace: 'on $1', category: 'grammar', tag: 'Prep', note: 'Use "on" with days of the week' },
    { id: 'prep-on-morning', regex: /\bon\s+the\s+(morning|afternoon|evening)\b/gi, replace: 'in the $1', category: 'grammar', tag: 'Prep', note: 'Use "in the" with parts of day' },
    { id: 'prep-in-the-night', regex: /\bin\s+the\s+night\b/gi, replace: 'at night', category: 'grammar', tag: 'Prep', note: 'Use "at night"' },
    { id: 'prep-at-tomorrow', regex: /\b(at|on|in)\s+(tomorrow|yesterday|today|next\s+week|last\s+week)\b/gi, replace: '$2', category: 'grammar', tag: 'Prep', note: 'No preposition before today/tomorrow' },
    { id: 'prep-reason-because', regex: /\breason\s+(?:is|was)\s+because\b/gi, replace: 'reason is that', category: 'grammar', tag: 'Syntax', note: 'Use "reason is that"' },
    { id: 'prep-on-meeting', regex: /\bon\s+the\s+meeting\b/gi, replace: 'in the meeting', category: 'grammar', tag: 'Prep', note: 'Use "in the meeting"', alts: ['on the call'] },
    { id: 'prep-on-google', regex: /\bon\s+google\s+it\b/gi, replace: 'google it', category: 'grammar', tag: 'Prep', note: 'Google is a verb here' },

    // ── Articles & Determiners ──
    { id: 'art-a-vowel', regex: /\ba\s+(apple|orange|hour|honest|idea|issue|error|update|email|option|example|office|interview|engineer|answer|event|app|account|umbrella|evening|afternoon|action|item|opportunity)\b/gi, replace: 'an $1', category: 'grammar', tag: 'Article', note: 'Use "an" before a vowel sound' },
    { id: 'art-an-cons', regex: /\ban\s+(university|user|useful|european|unique|unit|one|meeting|project|team|book|car|laptop|phone|question|problem|friend|manager|company|website|browser|tool)\b/gi, replace: 'a $1', category: 'grammar', tag: 'Article', note: 'Use "a" before a consonant sound' },
    { id: 'art-the-both', regex: /\bthe\s+both\b/gi, replace: 'both', category: 'grammar', tag: 'Article', note: 'Drop "the" — say "both"' },
    { id: 'art-is-a-correct-one', regex: /\bis\s+a\s+(correct|wrong|right|good|bad)\s+one\b/gi, replace: 'is $1', category: 'vocab', tag: 'Natural', note: 'More natural: "is $1"' },

    // ── Double negatives & word confusion ──
    { id: 'dn-dont-no', regex: /\b(don'?t|doesn'?t|didn'?t|can'?t|won'?t)\s+have\s+no\b/gi, replace: '$1 have any', category: 'grammar', tag: 'Double', note: 'Avoid double negative' },
    { id: 'dn-didnt-nothing', regex: /\bdidn'?t\s+do\s+nothing\b/gi, replace: "didn't do anything", category: 'grammar', tag: 'Double', note: 'Avoid double negative' },
    { id: 'dn-cant-hardly', regex: /\bcan'?t\s+hardly\b/gi, replace: 'can hardly', category: 'grammar', tag: 'Double', note: 'Avoid double negative' },
    { id: 'pro-me-and', regex: /\bme\s+and\s+my\s+(friend|brother|sister|team|colleague|manager|boss|mom|dad|partner|wife|husband)\b/gi, replace: 'my $1 and I', category: 'grammar', tag: 'Pronoun', note: 'Put the other person first: "… and I"' },
    { id: 'wc-their-is', regex: /\btheir\s+(is|are|was|were)\b/gi, replace: 'there $1', category: 'grammar', tag: 'Word', note: 'Use "there" (not "their")' },
    { id: 'wc-there-ing', regex: /\bthere\s+(going|coming|working|doing|making|saying|trying)\b/gi, replace: "they're $1", category: 'grammar', tag: 'Word', note: 'Use "they\'re" (= they are)' },
    { id: 'wc-your-adj', regex: /\byour\s+(right|wrong|welcome|going|doing|saying|late|early|sure|busy|ready|correct)\b/gi, replace: "you're $1", category: 'grammar', tag: 'Word', note: 'Use "you\'re" (= you are)' },
    {
      id: 'wc-do-mistake',
      regex: new RegExp(`\\b(do|did|done|doing)\\s+(${'(?:a|the|this|that|some|any|many|few|several|one)\\s+'}${OPT_ADJ}|${OPT_ADJ})(mistake|mistakes|error|errors)\\b`, 'gi'),
      replace: (m, v, mid, n) => {
        const mk = { do: 'make', did: 'made', done: 'made', doing: 'making' }[v.toLowerCase()];
        let fixedMid = mid || '';
        let fixedNoun = n;
        if (/\b(some|many|few|several)\s+/i.test(fixedMid) && !n.toLowerCase().endsWith('s')) {
          fixedNoun = `${n}s`;
        }
        return `${mk} ${fixedMid}${fixedNoun}`;
      },
      category: 'grammar',
      tag: 'Verb',
      note: 'Use "make" (not "do") a mistake / error'
    },
    { id: 'wc-make-photo', regex: /\bmake\s+a\s+(photo|picture|selfie)\b/gi, replace: 'take a $1', category: 'vocab', tag: 'Collocation', note: 'Use "take a photo"' },
    { id: 'wc-say-me', regex: /\bsay\s+me\b/gi, replace: 'tell me', category: 'grammar', tag: 'Verb', note: 'Use "tell me" or "say to me"' },
    { id: 'wc-make-party', regex: /\bdo\s+a\s+party\b/gi, replace: 'have a party', category: 'vocab', tag: 'Collocation', note: 'Use "have" or "throw" a party', alts: ['throw a party'] },
    { id: 'wc-take-coffee', regex: /\btake\s+(coffee|tea|lunch|dinner|breakfast)\b/gi, replace: 'have $1', category: 'vocab', tag: 'Natural', note: 'More natural: "have $1"', alts: ['grab $1'] },
    { id: 'wc-give-exam', regex: /\b(give|gave|giving)\s+(an|the|my)?\s*exam\b/gi, replace: (m, v, d) => `${{ give: 'take', gave: 'took', giving: 'taking' }[v.toLowerCase()]} ${d ? d + ' ' : ''}exam`, category: 'vocab', tag: 'Collocation', note: 'Students "take" an exam' },
    { id: 'wc-lose-loose', regex: /\bloose\s+(my|the|your|our|their|weight|time|focus|track|control|patience|access|money|data)\b/gi, replace: 'lose $1', category: 'grammar', tag: 'Word', note: 'Lose = misplace; loose = not tight' },
    { id: 'wc-more-then', regex: /\b(more|less|better|worse|bigger|smaller|faster|slower|higher|lower|earlier|later|other|rather)\s+then\b/gi, replace: '$1 than', category: 'grammar', tag: 'Word', note: 'Use "than" for comparisons' },
    { id: 'wc-borrow-me', regex: /\bborrow\s+me\b/gi, replace: 'lend me', category: 'vocab', tag: 'Word', note: 'Lend = give temporarily' },
    { id: 'wc-open-light', regex: /\bopen\s+the\s+(light|fan|ac|tv|mic|camera|screen)\b/gi, replace: 'turn on the $1', category: 'vocab', tag: 'Natural', note: 'Use "turn on" for devices' },
    { id: 'wc-close-light', regex: /\bclose\s+the\s+(light|fan|ac|tv|mic|camera)\b/gi, replace: 'turn off the $1', category: 'vocab', tag: 'Natural', note: 'Use "turn off" for devices' },
    { id: 'wc-cut-call', regex: /\bcut\s+the\s+call\b/gi, replace: 'end the call', category: 'vocab', tag: 'Natural', note: 'Use "end" or "hang up"', alts: ['hang up'] },
    { id: 'wc-pick-call', regex: /\bpick\s+the\s+call\b/gi, replace: 'answer the call', category: 'vocab', tag: 'Natural', note: 'Use "answer" or "pick up"', alts: ['pick up the call'] },
    { id: 'wc-tell-about', regex: /\btell\s+that\b/gi, replace: 'say that', category: 'grammar', tag: 'Verb', note: 'Tell needs a listener (tell me that)' },

    // ── Common spoken / regional phrasing -> crisp global English ──
    { id: 'sp-myself', regex: /\bmyself\s+(?!only\b)([A-Z][a-z]+)\b/g, replace: "I'm $1", category: 'grammar', tag: 'Intro', note: 'Never introduce with "Myself…"', alts: ['My name is $1'] },
    { id: 'sp-good-name', regex: /\bwhat(?:'s|\s+is)\s+your\s+good\s+name\b/gi, replace: "what's your name", category: 'vocab', tag: 'Natural', note: 'Drop "good" — sounds unnatural globally' },
    { id: 'sp-pass-out', regex: /\bpassed?\s+out\s+(from|in)\s+(college|school|university|20\d\d)\b/gi, replace: 'graduated $1 $2', category: 'vocab', tag: 'Natural', note: 'Pass out means faint in global English' },
    { id: 'sp-prepone', regex: /\bprepon(e|ed|ing)\b/gi, replace: (m, suf) => ({ e: 'move up', ed: 'moved up', ing: 'moving up' }[suf.toLowerCase()]), category: 'vocab', tag: 'Natural', note: 'Use "move up" or "reschedule earlier"', alts: ['bring forward'] },
    { id: 'sp-do-needful', regex: /\bdo\s+the\s+needful\b/gi, replace: 'take care of this', category: 'outdated', tag: 'Outdated', note: 'Archaic office phrase', alts: ['handle this', 'please follow up'] },
    { id: 'sp-out-station', regex: /\bout\s+of\s+station\b/gi, replace: 'out of town', category: 'vocab', tag: 'Natural', note: 'Global phrasing is "out of town"', alts: ['traveling'] },
    { id: 'sp-cousin-bro', regex: /\bcousin\s+(brother|sister)\b/gi, replace: 'cousin', category: 'vocab', tag: 'Natural', note: 'Just say "cousin"' },
    { id: 'sp-today-morning', regex: /\btoday\s+(morning|afternoon|evening)\b/gi, replace: 'this $1', category: 'vocab', tag: 'Natural', note: 'Say "this $1"' },
    { id: 'sp-yesterday-night', regex: /\byesterday\s+night\b/gi, replace: 'last night', category: 'vocab', tag: 'Natural', note: 'Always "last night"' },
    { id: 'sp-years-back', regex: /\b(\d+|two|three|four|five|a\s+few|some|many)\s+(years?|months?|weeks?|days?)\s+back\b/gi, replace: '$1 $2 ago', category: 'vocab', tag: 'Natural', note: 'Clearer phrasing: "$2 ago"' },
    { id: 'sp-have-doubt', regex: /\bi\s+have\s+a\s+doubt\b/gi, replace: 'I have a question', category: 'vocab', tag: 'Natural', note: 'Doubt means skepticism; use question' },
    { id: 'sp-too-much-good', regex: /\btoo\s+much\s+(good|nice|happy|tired|busy|easy|hard|fast|slow|big|small)\b/gi, replace: 'really $1', category: 'grammar', tag: 'Usage', note: 'Use "really" or "so" with adjectives', alts: ['so $1'] },
    { id: 'sp-didnt-got', regex: /\bdidn'?t\s+got\b/gi, replace: "didn't get", category: 'grammar', tag: 'Tense', note: 'Use base verb "get" after didn’t' },
    { id: 'sp-i-am-from-here', regex: /\bi\s+am\s+having\s+one\s+doubt\b/gi, replace: 'I have a question', category: 'vocab', tag: 'Natural', note: 'More concise & natural' },
    { id: 'sp-biodata', regex: /\bbiodata\b/gi, replace: 'resume', category: 'outdated', tag: 'Outdated', note: 'Modern word is resume / CV', alts: ['CV'] },
    { id: 'sp-xerox', regex: /\bxerox\b/gi, replace: 'photocopy', category: 'vocab', tag: 'Natural', note: 'Use copy or print', alts: ['copy', 'printout'] },
    { id: 'sp-telephonic', regex: /\btelephonic\s+(interview|call|meeting|discussion|round)\b/gi, replace: 'phone $1', category: 'outdated', tag: 'Outdated', note: 'Use "phone $1"' },
    { id: 'sp-in-regards-to', regex: /\bin\s+regards\s+to\b/gi, replace: 'regarding', category: 'grammar', tag: 'Phrase', note: 'Say "about" or "with regard to"', alts: ['about'] },
    { id: 'sp-please-find-attached', regex: /\bplease\s+find\s+attached\b/gi, replace: "I've attached", category: 'outdated', tag: 'Outdated', note: 'Modern, warmer phrasing' },
    { id: 'sp-kindly-revert', regex: /\bkindly\s+revert\b/gi, replace: 'please reply', category: 'outdated', tag: 'Outdated', note: 'Sounds archaic — say "please reply"', alts: ['please let me know'] },
    { id: 'sp-as-per', regex: /\bas\s+per\s+(our|your|the|my)\b/gi, replace: 'according to $1', category: 'outdated', tag: 'Formal', note: 'Simpler in speech: "based on" / "per"', alts: ['based on $1'] },
    { id: 'sp-real-brother', regex: /\breal\s+(brother|sister)\b/gi, replace: 'older/younger $1', category: 'vocab', tag: 'Natural', note: 'Say brother/sister or full $1', alts: ['full $1'] },
    { id: 'sp-years-old', regex: /\bi\s+am\s+having\s+(\d+)\s+years\b/gi, replace: "I'm $1 years old", category: 'grammar', tag: 'Phrase', note: 'Use "I am X years old"' },
    { id: 'sp-i-have-years', regex: /\bi\s+have\s+(\d+)\s+years\s+old\b/gi, replace: "I'm $1 years old", category: 'grammar', tag: 'Phrase', note: 'Use "be" for age, not "have"' },
    { id: 'sp-every-people', regex: /\bevery\s+peoples?\b/gi, replace: 'everyone', category: 'grammar', tag: 'Word', note: 'Use "everyone" or "every person"', alts: ['every person'] },
    { id: 'sp-very-much-good', regex: /\bvery\s+much\s+good\b/gi, replace: 'really good', category: 'grammar', tag: 'Natural', note: 'Say "really good" or "great"', alts: ['great'] },
    { id: 'sp-actually-wait', regex: /\bi\s+have\s+been\s+to\s+([a-z]+)\s+(yesterday|last\s+week|last\s+month|last\s+year)\b/gi, replace: 'I went to $1 $2', category: 'grammar', tag: 'Tense', note: 'Use simple past with specific past time' }
  ];
})();
