import { canonicalEditorialToken, canonicalizeEditorialTokens } from '#editorial-token-aliases'

interface TokenCombinationPolicy {
  readonly contextTokens: readonly string[]
  readonly evidenceId: string
  readonly industryTokens: readonly string[]
}

const REGULATED_TOKEN_POLICIES: readonly TokenCombinationPolicy[] = [
  {
    contextTokens: [
      'appointment',
      'care',
      'clinic',
      'healthcare',
      'hospital',
      'network',
      'patient',
      'platform',
      'provider',
      'service'
    ],
    evidenceId: 'editorial:regulated:health',
    industryTokens: ['health', 'healthcare', 'hospital', 'medical', 'pharmacy', 'telehealth']
  },
  {
    contextTokens: [
      'bank',
      'commercial',
      'consumer',
      'credit',
      'exchange',
      'institution',
      'online',
      'payment',
      'planning',
      'platform',
      'provider',
      'retail',
      'service',
      'trading'
    ],
    evidenceId: 'editorial:regulated:finance',
    industryTokens: [
      'bank',
      'banking',
      'crypto',
      'finance',
      'financial',
      'fintech',
      'investment',
      'loan'
    ]
  },
  {
    contextTokens: ['casino', 'online', 'platform', 'service', 'sports', 'table', 'website'],
    evidenceId: 'editorial:regulated:gambling',
    industryTokens: ['betting', 'casino', 'gambling']
  },
  {
    contextTokens: ['community', 'marketplace', 'platform', 'service', 'studio', 'video'],
    evidenceId: 'editorial:regulated:gaming',
    industryTokens: ['gaming']
  },
  {
    contextTokens: ['studio', 'video'],
    evidenceId: 'editorial:regulated:gaming',
    industryTokens: ['game']
  },
  {
    contextTokens: ['app', 'community', 'match', 'people', 'platform', 'service'],
    evidenceId: 'editorial:regulated:dating',
    industryTokens: ['dating']
  },
  {
    contextTokens: ['delivery', 'marketplace', 'store'],
    evidenceId: 'editorial:regulated:regulated-products',
    industryTokens: ['alcohol']
  },
  {
    contextTokens: ['dispensary', 'marketplace', 'product'],
    evidenceId: 'editorial:regulated:regulated-products',
    industryTokens: ['cannabis']
  },
  {
    contextTokens: ['marketplace', 'store'],
    evidenceId: 'editorial:regulated:regulated-products',
    industryTokens: ['firearm']
  },
  {
    contextTokens: ['product'],
    evidenceId: 'editorial:regulated:regulated-products',
    industryTokens: ['regulated']
  },
  {
    contextTokens: ['shop', 'store'],
    evidenceId: 'editorial:regulated:regulated-products',
    industryTokens: ['vape']
  }
]

const hasTokenCombination = (
  tokens: ReadonlySet<string>,
  industryTokens: readonly string[],
  contextTokens: readonly string[]
): boolean => {
  const matchedIndustryTokens = industryTokens.filter(token => tokens.has(token))
  return matchedIndustryTokens.some(industryToken =>
    contextTokens.some(contextToken => contextToken !== industryToken && tokens.has(contextToken))
  )
}

const POLICY_TOKEN_VOCABULARY = new Set(
  REGULATED_TOKEN_POLICIES.flatMap(policy => [...policy.contextTokens, ...policy.industryTokens])
)

const collectPolicyTokens = (texts: readonly string[]): ReadonlySet<string> => {
  const tokens = new Set<string>()
  for (const text of texts) {
    for (const match of text.matchAll(/\S+/gu)) {
      const token = canonicalEditorialToken(match[0])
      if (POLICY_TOKEN_VOCABULARY.has(token)) tokens.add(token)
      if (tokens.size === POLICY_TOKEN_VOCABULARY.size) return tokens
    }
  }
  return tokens
}

/** Returns stable evidence identifiers for conservative regulated-industry token combinations. */
export const regulatedEvidence = (texts: readonly string[]): string[] => {
  const tokens = collectPolicyTokens(texts)
  return [
    ...new Set(
      REGULATED_TOKEN_POLICIES.filter(policy =>
        hasTokenCombination(tokens, policy.industryTokens, policy.contextTokens)
      ).map(policy => policy.evidenceId)
    )
  ]
}

interface PhrasePolicy {
  readonly evidenceId: string
  readonly phrases: readonly string[]
}

const PROHIBITED_POLICIES: readonly PhrasePolicy[] = [
  {
    evidenceId: 'editorial:prohibited:adult-services',
    phrases: [
      'nsfw ai chat',
      'nsfw chatbot',
      'sex toy shop',
      'onlyfans management agency',
      'adult escort',
      'adult entertainment',
      'adult service',
      'adult services',
      'escort agency',
      'escort booking',
      'escort service',
      'escort services',
      'sexual service',
      'sexual services',
      'live sex cam',
      'porn site',
      'xxx video'
    ]
  },
  {
    evidenceId: 'editorial:prohibited:gambling-promotion',
    phrases: [
      'best online casino',
      'casino games aggregation',
      'casino for sale',
      'casino and sportsbook',
      'best betting sites',
      'sportsbook offers',
      'online kaszino bonuszok',
      'sports betting exchange',
      'sports betting offers',
      'sportsbook bonus',
      'betting tips',
      'betting affiliate',
      'betting bonus',
      'betting review',
      'casino affiliate',
      'casino bonus',
      'casino review',
      'gambling affiliate',
      'gambling bonus',
      'gambling review'
    ]
  },
  {
    evidenceId: 'editorial:prohibited:academic-cheating',
    phrases: [
      'academic cheating',
      'ai detector bypass',
      'buy an essay',
      'buy essay',
      'bypass ai detection',
      'do my homework',
      'essay writing service',
      'undetectable ai essay',
      'write my essay'
    ]
  },
  {
    evidenceId: 'editorial:prohibited:search-manipulation',
    phrases: [
      'backlink package',
      'buy backlinks',
      'buy website traffic',
      'buy high quality website traffic',
      'buy targeted traffic',
      'domain authority links',
      'link farm',
      'paid backlinks',
      'paid website traffic',
      'search ranking manipulation'
    ]
  },
  {
    evidenceId: 'editorial:prohibited:malware',
    phrases: [
      'botnet rental',
      'credential stealer',
      'malware download',
      'phishing kit',
      'ransomware service'
    ]
  },
  {
    evidenceId: 'editorial:prohibited:illegal-deceptive-services',
    phrases: [
      'buy fake id',
      'bypass identity verification',
      'counterfeit document',
      'counterfeit documents',
      'fake id document',
      'fake id documents',
      'fake id service',
      'guaranteed loan approval',
      'guaranteed medical cure',
      'stolen credit card'
    ]
  }
]

/** Check a whole normalized phrase at token boundaries. */
export const hasPhrase = (text: string, phrase: string): boolean =>
  ` ${text} `.includes(` ${phrase} `)

const hasSecurityPhrase = (text: string, phrase: string): boolean => {
  const canonicalPhrase = canonicalizeEditorialTokens(phrase)
  return hasPhrase(text, canonicalPhrase) || hasPhrase(text, canonicalPhrase.replaceAll(' ', ''))
}

/** Return stable identifiers without including the submitted content. */
export const prohibitedContentEvidence = (text: string): string[] => {
  const matches: string[] = []
  for (const policy of PROHIBITED_POLICIES) {
    if (policy.phrases.some(phrase => hasSecurityPhrase(text, phrase))) {
      matches.push(policy.evidenceId)
    }
  }
  if (
    /\b(?:buy|purchase)(?: real| instant)?(?: (?:instagram|tiktok|youtube|facebook|twitter|spotify)){0,2} (?:followers|likes|subscribers|views|plays)\b/u.test(
      text
    )
  ) {
    matches.push('editorial:prohibited:paid-engagement')
  }
  return matches
}
