// Verba Offline Grammar & Spoken-English Rule Set
// Every rule: { id, regex, replace, category, tag, note, alts? }
// Categories: 'grammar' | 'vocab' | 'outdated' | 'style'

window.VERBA_GRAMMAR_RULES = [
  // ── Subject–verb agreement ──
  { id: 'sv-he-dont', regex: /\b(he|she|it|everyone|everybody|someone|somebody|nobody|anyone|anybody)\s+don't\b/gi, replace: "$1 doesn't", category: 'grammar', tag: 'Verb', note: "Singular subject uses doesn't" },
  { id: 'sv-he-do-not', regex: /\b(he|she|it|everyone|everybody|someone|somebody|nobody|anyone|anybody)\s+do\s+not\b/gi, replace: '$1 does not', category: 'grammar', tag: 'Verb', note: 'Singular subject uses does not' },
  { id: 'sv-he-have', regex: /\b(he|she|it|everyone|everybody|someone|somebody|nobody|anyone|anybody)\s+have\b(?!\s+a\s+good)/gi, replace: '$1 has', category: 'grammar', tag: 'Verb', note: 'Use has with singular subjects' },
  { id: 'sv-they-was', regex: /\b(they|we|you)\s+was\b/gi, replace: '$1 were', category: 'grammar', tag: 'Verb', note: 'Use were with plural / you' },
  { id: 'sv-they-is', regex: /\b(they|we|you|people|children|men|women)\s+is\b/gi, replace: '$1 are', category: 'grammar', tag: 'Verb', note: 'Use are with plural subjects' },
  { id: 'sv-i-is', regex: /\bi\s+is\b/gi, replace: 'I am', category: 'grammar', tag: 'Verb', note: 'Use am with I' },
  { id: 'sv-i-are', regex: /\bi\s+are\b/gi, replace: 'I am', category: 'grammar', tag: 'Verb', note: 'Use am with I' },
  { id: 'sv-he-are', regex: /\b(he|she|it)\s+are\b/gi, replace: '$1 is', category: 'grammar', tag: 'Verb', note: 'Use is with singular subjects' },
  { id: 'sv-he-were', regex: /\b(he|she|it)\s+were\b(?!\s+(?:going|to|me|you|able))/gi, replace: '$1 was', category: 'grammar', tag: 'Verb', note: 'Use was (unless hypothetical)' },
  { id: 'sv-she-go', regex: /\b(he|she)\s+(go|come|work|play|say|know|think|want|need|like|make|take|get|live|speak|talk)\s+(?=to\b|in\b|at\b|on\b|with\b|for\b|that\b|a\b|the\b|it\b|me\b|him\b|her\b|very\b|so\b|well\b|fast\b|every\b|always\b|here\b|there\b)/gi, replace: (m, s, v) => `${s} ${v === 'go' ? 'goes' : v + 's'}`, category: 'grammar', tag: 'Verb', note: 'Add -s / -es for he or she' },
  { id: 'sv-does-verb-s', regex: /\b(doesn't|does\s+not|does\s+(?:he|she|it))\s+(goes|comes|works|wants|needs|likes|knows|thinks|says|makes|takes|gets|lives|speaks|plays|has)\b/gi, replace: (m, aux, v) => {
    const base = { goes: 'go', has: 'have' }[v.toLowerCase()] || v.slice(0, -1);
    return `${aux} ${base}`;
  }, category: 'grammar', tag: 'Verb', note: 'Use base verb after does / doesn’t' },
  { id: 'sv-news-are', regex: /\b(the\s+)?news\s+are\b/gi, replace: '$1news is', category: 'grammar', tag: 'Verb', note: 'News is uncountable (singular)' },
  { id: 'sv-one-of-my', regex: /\bone\s+of\s+(my|the|our|your|his|her|their)\s+(friend|colleague|team\s+member|manager|client|student|teacher|book|idea|option|reason|problem|question|issue|project|feature|goal|mistake|example|thing|person)\b/gi, replace: (m, det, noun) => `one of ${det} ${noun.toLowerCase() === 'person' ? 'people' : noun + 's'}`, category: 'grammar', tag: 'Plural', note: 'Use plural noun after "one of"' },
  { id: 'sv-there-is-plural', regex: /\bthere\s+(is|was)\s+(many|several|multiple|two|three|four|five|six|some|a\s+lot\s+of|lots\s+of)\s+(\w+s)\b/gi, replace: (m, be, q, n) => `there ${be.toLowerCase() === 'is' ? 'are' : 'were'} ${q} ${n}`, category: 'grammar', tag: 'Verb', note: 'Match verb with plural noun' },

  // ── Did / tense errors ──
  { id: 'tense-did-past', regex: /\b(didn't|did\s+not|did\s+(?:i|you|we|they|he|she|it))\s+(went|saw|knew|came|told|did|made|took|got|gave|wrote|spoke|ate|drank|bought|brought|thought|found|felt|left|lost|met|paid|put|ran|said|sent|slept|stood|understood|won|wore|began|broke|chose|drove|fell|forgot|heard|kept|meant|caught|taught|sold|spent|built|sent)\b/gi, replace: (m, aux, v) => {
    const map = {
      went: 'go', saw: 'see', knew: 'know', came: 'come', told: 'tell', did: 'do',
      made: 'make', took: 'take', got: 'get', gave: 'give', wrote: 'write', spoke: 'speak',
      ate: 'eat', drank: 'drink', bought: 'buy', brought: 'bring', thought: 'think',
      found: 'find', felt: 'feel', left: 'leave', lost: 'lose', met: 'meet', paid: 'pay',
      ran: 'run', said: 'say', sent: 'send', slept: 'sleep', stood: 'stand',
      understood: 'understand', won: 'win', wore: 'wear', began: 'begin', broke: 'break',
      chose: 'choose', drove: 'drive', fell: 'fall', forgot: 'forget', heard: 'hear',
      kept: 'keep', meant: 'mean', caught: 'catch', taught: 'teach', sold: 'sell',
      spent: 'spend', built: 'build', put: 'put'
    };
    return `${aux} ${map[v.toLowerCase()] || v}`;
  }, category: 'grammar', tag: 'Tense', note: 'Use base verb after did / didn’t' },
  { id: 'tense-have-went', regex: /\b(have|has|had|'ve|'s|'d)\s+went\b/gi, replace: '$1 gone', category: 'grammar', tag: 'Tense', note: 'Past participle of go is gone' },
  { id: 'tense-have-saw', regex: /\b(have|has|had|'ve)\s+saw\b/gi, replace: '$1 seen', category: 'grammar', tag: 'Tense', note: 'Past participle of see is seen' },
  { id: 'tense-have-did', regex: /\b(have|has|had|'ve)\s+did\b/gi, replace: '$1 done', category: 'grammar', tag: 'Tense', note: 'Past participle of do is done' },
  { id: 'tense-have-came', regex: /\b(have|has|had|'ve)\s+came\b/gi, replace: '$1 come', category: 'grammar', tag: 'Tense', note: 'Past participle of come is come' },
  { id: 'tense-have-spoke', regex: /\b(have|has|had|'ve)\s+spoke\b/gi, replace: '$1 spoken', category: 'grammar', tag: 'Tense', note: 'Use spoken with have / has' },
  { id: 'tense-have-wrote', regex: /\b(have|has|had|'ve)\s+wrote\b/gi, replace: '$1 written', category: 'grammar', tag: 'Tense', note: 'Use written with have / has' },
  { id: 'tense-have-took', regex: /\b(have|has|had|'ve)\s+took\b/gi, replace: '$1 taken', category: 'grammar', tag: 'Tense', note: 'Use taken with have / has' },
  { id: 'tense-have-gave', regex: /\b(have|has|had|'ve)\s+gave\b/gi, replace: '$1 given', category: 'grammar', tag: 'Tense', note: 'Use given with have / has' },
  { id: 'tense-have-broke', regex: /\b(have|has|had|'ve)\s+broke\b/gi, replace: '$1 broken', category: 'grammar', tag: 'Tense', note: 'Use broken with have / has' },
  { id: 'tense-have-forgot', regex: /\b(have|has|had|'ve)\s+forgot\b/gi, replace: '$1 forgotten', category: 'grammar', tag: 'Tense', note: 'Use forgotten with have / has' },
  { id: 'tense-will-went', regex: /\b(will|would|can|could|should|may|might|must)\s+went\b/gi, replace: '$1 go', category: 'grammar', tag: 'Tense', note: 'Use base verb after modals' },
  { id: 'tense-to-past', regex: /\bto\s+(went|came|did|made|saw|told|bought|wrote|spoke|took|gave|knew)\b/gi, replace: (m, v) => {
    const map = { went: 'go', came: 'come', did: 'do', made: 'make', saw: 'see', told: 'tell', bought: 'buy', wrote: 'write', spoke: 'speak', took: 'take', gave: 'give', knew: 'know' };
    return `to ${map[v.toLowerCase()]}`;
  }, category: 'grammar', tag: 'Tense', note: 'Use base verb after "to"' },
  { id: 'tense-can-able', regex: /\b(can|could|will|may|might)\s+(?:be\s+)?able\s+to\b/gi, replace: '$1', category: 'grammar', tag: 'Redundant', note: 'Don’t combine can with "able to"', alts: ['am able to', 'will be able to'] },
  { id: 'tense-yesterday-go', regex: /\byesterday\s+i\s+go\b/gi, replace: 'yesterday I went', category: 'grammar', tag: 'Tense', note: 'Use past tense with yesterday' },
  { id: 'tense-yesterday-come', regex: /\byesterday\s+i\s+come\b/gi, replace: 'yesterday I came', category: 'grammar', tag: 'Tense', note: 'Use past tense with yesterday' },
  { id: 'tense-since-duration', regex: /\bsince\s+(a\s+few|\d+|two|three|four|five|six|seven|eight|nine|ten|many|several|last\s+couple\s+of)\s+(seconds?|minutes?|hours?|days?|weeks?|months?|years?)\b/gi, replace: 'for $1 $2', category: 'grammar', tag: 'Prep', note: 'Use "for" with a duration of time' },
  { id: 'tense-from-yesterday', regex: /\bfrom\s+(yesterday|monday|tuesday|wednesday|thursday|friday|saturday|sunday|last\s+(?:week|month|year)|morning|20\d\d)\b/gi, replace: 'since $1', category: 'grammar', tag: 'Prep', note: 'Use "since" with a start point' },
  { id: 'tense-should-of', regex: /\b(should|could|would|must|might)\s+of\b/gi, replace: '$1 have', category: 'grammar', tag: 'Grammar', note: 'Use "have" (not "of")' },
  { id: 'tense-used-to-go', regex: /\bi\s+use\s+to\b/gi, replace: 'I used to', category: 'grammar', tag: 'Tense', note: 'Past habit takes "used to"' },
  { id: 'tense-suppose-to', regex: /\b(is|am|are|was|were)\s+suppose\s+to\b/gi, replace: '$1 supposed to', category: 'grammar', tag: 'Tense', note: 'Use "supposed to"' },

  // ── Stative verbs wrongly in -ing ──
  { id: 'stative-agree', regex: /\b(i am|i'm|we are|we're|they are|they're|he is|she is)\s+agree\b/gi, replace: (m, p) => p.toLowerCase().startsWith('i') ? 'I agree' : p.toLowerCase().startsWith('we') ? 'we agree' : p.toLowerCase().startsWith('they') ? 'they agree' : `${p.split(' ')[0]} agrees`, category: 'grammar', tag: 'Verb', note: 'Agree is a verb — drop am/is/are' },
  { id: 'stative-understand', regex: /\b(i am|i'm)\s+understanding\b/gi, replace: 'I understand', category: 'grammar', tag: 'Verb', note: 'Use simple present for state verbs' },
  { id: 'stative-knowing', regex: /\b(i am|i'm|we are|we're|he is|she is)\s+knowing\b/gi, replace: (m, p) => p.toLowerCase().startsWith('i') ? 'I know' : p.toLowerCase().startsWith('we') ? 'we know' : `${p.split(' ')[0]} knows`, category: 'grammar', tag: 'Verb', note: 'Know is rarely used with -ing' },
  { id: 'stative-having', regex: /\b(i am|i'm)\s+having\s+(a\s+(?:car|bike|house|laptop|phone|question|doubt|problem|issue|meeting|idea|brother|sister|dog|cat|cold|fever|headache)|two|three|no\s+idea|some\s+questions)\b/gi, replace: 'I have $2', category: 'grammar', tag: 'Verb', note: 'Use "I have" for possession/states' },
  { id: 'stative-belong', regex: /\b(i am|i'm)\s+belong(?:ing)?\s+to\b/gi, replace: 'I am from', category: 'grammar', tag: 'Verb', note: 'More natural: "I am from"', alts: ['I belong to'] },
  { id: 'stative-depend', regex: /\b(it is|it's|i am|i'm)\s+depend(?:s)?\s+(on|of)\b/gi, replace: (m, p) => p.toLowerCase().startsWith('it') ? 'it depends on' : 'I depend on', category: 'grammar', tag: 'Verb', note: 'Drop is/am — "it depends on"' },
  { id: 'stative-wanting', regex: /\b(i am|i'm)\s+wanting\b/gi, replace: 'I want', category: 'grammar', tag: 'Verb', note: 'Use simple "I want"' },
  { id: 'stative-needing', regex: /\b(i am|i'm)\s+needing\b/gi, replace: 'I need', category: 'grammar', tag: 'Verb', note: 'Use simple "I need"' },
  { id: 'stative-liking', regex: /\b(i am|i'm)\s+liking\b/gi, replace: 'I like', category: 'grammar', tag: 'Verb', note: 'Use simple "I like"' },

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
  { id: 'unc-childs', regex: /\bchilds\b/gi, replace: 'children', category: 'grammar', tag: 'Plural', note: 'Irregular plural: children' },
  { id: 'unc-womens', regex: /\bwomens\b/gi, replace: 'women', category: 'grammar', tag: 'Plural', note: 'Irregular plural: women' },
  { id: 'unc-mens', regex: /\bmens\b/gi, replace: 'men', category: 'grammar', tag: 'Plural', note: 'Irregular plural: men' },
  { id: 'unc-peoples', regex: /\bpeoples\b/gi, replace: 'people', category: 'grammar', tag: 'Plural', note: 'People is already plural' },
  { id: 'unc-a-advice', regex: /\ban?\s+(advice|information|feedback|furniture|equipment|luggage|news)\b/gi, replace: 'some $1', category: 'grammar', tag: 'Article', note: 'Uncountable noun — skip a/an', alts: ['a piece of $1'] },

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
  { id: 'prep-return-back', regex: /\breturn\s+back\b/gi, replace: 'return', category: 'grammar', tag: 'Redundant', note: 'Return already means go back', alts: ['go back', 'come back'] },
  { id: 'prep-revert-back', regex: /\brevert\s+back\b/gi, replace: 'reply', category: 'grammar', tag: 'Redundant', note: 'Say reply or get back to you', alts: ['get back', 'respond'] },
  { id: 'prep-reply-back', regex: /\breply\s+back\b/gi, replace: 'reply', category: 'grammar', tag: 'Redundant', note: 'Drop "back" after reply' },
  { id: 'prep-repeat-again', regex: /\brepeat\s+again\b/gi, replace: 'repeat', category: 'grammar', tag: 'Redundant', note: 'Repeat already means again', alts: ['say that again'] },
  { id: 'prep-enter-into', regex: /\benter\s+into\s+(the\s+|a\s+)?(room|meeting|call|office|building|car|house|chat)\b/gi, replace: 'enter $1$2', category: 'grammar', tag: 'Prep', note: 'Drop "into" for physical spaces', alts: ['join $1$2'] },
  { id: 'prep-married-with', regex: /\bmarried\s+with\b/gi, replace: 'married to', category: 'grammar', tag: 'Prep', note: 'Use "married to"' },
  { id: 'prep-cope-up', regex: /\bcope\s+up\s+with\b/gi, replace: 'cope with', category: 'grammar', tag: 'Prep', note: 'Drop "up" — cope with', alts: ['handle', 'keep up with'] },
  { id: 'prep-comprise-of', regex: /\bcomprise\s+of\b/gi, replace: 'include', category: 'grammar', tag: 'Prep', note: 'Comprise takes no "of"', alts: ['consist of', 'comprise'] },
  { id: 'prep-listen-me', regex: /\blisten\s+(me|him|her|them|us|this|that|music|podcast)\b/gi, replace: 'listen to $1', category: 'grammar', tag: 'Prep', note: 'Always "listen to"' },
  { id: 'prep-wait-me', regex: /\bwait\s+(me|him|her|them|us|you)\b/gi, replace: 'wait for $1', category: 'grammar', tag: 'Prep', note: 'Use "wait for"' },
  { id: 'prep-tell-to', regex: /\btell\s+to\s+(me|him|her|them|us|you)\b/gi, replace: 'tell $1', category: 'grammar', tag: 'Prep', note: 'Drop "to" after tell' },
  { id: 'prep-ask-to', regex: /\bask\s+to\s+(me|him|her|them|us|you)\b/gi, replace: 'ask $1', category: 'grammar', tag: 'Prep', note: 'Drop "to" after ask' },
  { id: 'prep-good-in', regex: /\bgood\s+in\s+(english|math|coding|speaking|writing|design|sports|communication|managing)\b/gi, replace: 'good at $1', category: 'grammar', tag: 'Prep', note: 'Use "good at" for skills' },
  { id: 'prep-interested-on', regex: /\binterested\s+on\b/gi, replace: 'interested in', category: 'grammar', tag: 'Prep', note: 'Use "interested in"' },
  { id: 'prep-afraid-from', regex: /\bafraid\s+from\b/gi, replace: 'afraid of', category: 'grammar', tag: 'Prep', note: 'Use "afraid of"' },
  { id: 'prep-angry-on', regex: /\bangry\s+on\b/gi, replace: 'angry at', category: 'grammar', tag: 'Prep', note: 'Use angry at / with', alts: ['angry with', 'upset with'] },
  { id: 'prep-proud-for', regex: /\bproud\s+for\b/gi, replace: 'proud of', category: 'grammar', tag: 'Prep', note: 'Use "proud of"' },
  { id: 'prep-depend-of', regex: /\b(depend|depends|depended|depending)\s+of\b/gi, replace: '$1 on', category: 'grammar', tag: 'Prep', note: 'Use "depend on"' },
  { id: 'prep-reach-to', regex: /\b(reach|reaches|reached|reaching)\s+to\s+(the\s+)?(office|home|airport|station|meeting|destination|work)\b/gi, replace: '$1 $2$3', category: 'grammar', tag: 'Prep', note: 'Drop "to" after reach', alts: ['got to $2$3'] },
  { id: 'prep-order-for', regex: /\b(order|orders|ordered|ordering)\s+for\s+(a|the|some|food|coffee|lunch|dinner|pizza)\b/gi, replace: '$1 $2', category: 'grammar', tag: 'Prep', note: 'Drop "for" after order' },
  { id: 'prep-senior-than', regex: /\b(senior|junior|superior|inferior)\s+than\b/gi, replace: '$1 to', category: 'grammar', tag: 'Prep', note: 'Use "to" after senior/junior' },
  { id: 'prep-prefer-than', regex: /\bprefer\s+(\w+)\s+than\s+(\w+)\b/gi, replace: 'prefer $1 to $2', category: 'grammar', tag: 'Prep', note: 'Use "prefer X to Y"' },
  { id: 'prep-in-monday', regex: /\bin\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, replace: 'on $1', category: 'grammar', tag: 'Prep', note: 'Use "on" with days of the week' },
  { id: 'prep-on-morning', regex: /\bon\s+the\s+(morning|afternoon|evening)\b/gi, replace: 'in the $1', category: 'grammar', tag: 'Prep', note: 'Use "in the" with parts of day' },
  { id: 'prep-at-tomorrow', regex: /\b(at|on|in)\s+(tomorrow|yesterday|today|next\s+week|last\s+week)\b/gi, replace: '$2', category: 'grammar', tag: 'Prep', note: 'No preposition before today/tomorrow' },
  { id: 'prep-reason-because', regex: /\breason\s+(?:is|was)\s+because\b/gi, replace: 'reason is that', category: 'grammar', tag: 'Syntax', note: 'Use "reason is that"' },
  { id: 'prep-on-meeting', regex: /\bon\s+the\s+meeting\b/gi, replace: 'in the meeting', category: 'grammar', tag: 'Prep', note: 'Use "in the meeting"', alts: ['on the call'] },
  { id: 'prep-on-google', regex: /\bon\s+google\s+it\b/gi, replace: 'google it', category: 'grammar', tag: 'Prep', note: 'Google is a verb here' },

  // ── Articles ──
  { id: 'art-a-vowel', regex: /\ba\s+(apple|orange|hour|honest|idea|issue|error|update|email|option|example|office|interview|engineer|answer|event|app|account|umbrella|evening|afternoon|action|item|opportunity)\b/gi, replace: 'an $1', category: 'grammar', tag: 'Article', note: 'Use "an" before a vowel sound' },
  { id: 'art-an-cons', regex: /\ban\s+(university|user|useful|european|unique|unit|one|meeting|project|team|book|car|laptop|phone|question|problem|friend|manager|company|website|browser|tool)\b/gi, replace: 'a $1', category: 'grammar', tag: 'Article', note: 'Use "a" before a consonant sound' },

  // ── Double negatives & word confusion ──
  { id: 'dn-dont-no', regex: /\b(don't|doesn't|didn't|can't|won't)\s+have\s+no\b/gi, replace: '$1 have any', category: 'grammar', tag: 'Double', note: 'Avoid double negative' },
  { id: 'dn-didnt-nothing', regex: /\bdidn't\s+do\s+nothing\b/gi, replace: "didn't do anything", category: 'grammar', tag: 'Double', note: 'Avoid double negative' },
  { id: 'dn-cant-hardly', regex: /\bcan't\s+hardly\b/gi, replace: 'can hardly', category: 'grammar', tag: 'Double', note: 'Avoid double negative' },
  { id: 'wc-do-mistake', regex: /\b(do|did|done|doing)\s+(a|the|this|that|some)?\s*(mistake|mistakes)\b/gi, replace: (m, v, d, n) => {
    const mk = { do: 'make', did: 'made', done: 'made', doing: 'making' }[v.toLowerCase()];
    return `${mk} ${d ? d + ' ' : ''}${n}`;
  }, category: 'vocab', tag: 'Collocation', note: 'You "make" a mistake, not do' },
  { id: 'wc-make-photo', regex: /\bmake\s+a\s+(photo|picture|selfie)\b/gi, replace: 'take a $1', category: 'vocab', tag: 'Collocation', note: 'Use "take a photo"' },
  { id: 'wc-say-me', regex: /\bsay\s+me\b/gi, replace: 'tell me', category: 'grammar', tag: 'Verb', note: 'Use "tell me" or "say to me"' },
  { id: 'wc-make-party', regex: /\bdo\s+a\s+party\b/gi, replace: 'have a party', category: 'vocab', tag: 'Collocation', note: 'Use "have" or "throw" a party', alts: ['throw a party'] },
  { id: 'wc-take-coffee', regex: /\btake\s+(coffee|tea|lunch|dinner|breakfast)\b/gi, replace: 'have $1', category: 'vocab', tag: 'Natural', note: 'More natural: "have $1"', alts: ['grab $1'] },
  { id: 'wc-give-exam', regex: /\b(give|gave|giving)\s+(an|the|my)?\s*exam\b/gi, replace: (m, v, d) => {
    const tk = { give: 'take', gave: 'took', giving: 'taking' }[v.toLowerCase()];
    return `${tk} ${d ? d + ' ' : ''}exam`;
  }, category: 'vocab', tag: 'Collocation', note: 'Students "take" an exam' },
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
  { id: 'sp-didnt-got', regex: /\bdidn't\s+got\b/gi, replace: "didn't get", category: 'grammar', tag: 'Tense', note: 'Use base verb "get" after didn’t' },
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
  { id: 'sp-same-only', regex: /\bvery\s+much\s+good\b/gi, replace: 'really good', category: 'grammar', tag: 'Natural', note: 'Say "really good" or "great"', alts: ['great'] },
  { id: 'sp-actually-wait', regex: /\bi\s+have\s+been\s+to\s+([a-z]+)\s+(yesterday|last\s+week|last\s+month|last\s+year)\b/gi, replace: 'I went to $1 $2', category: 'grammar', tag: 'Tense', note: 'Use simple past with specific past time' }
];
