import { migrateRenamedWebsiteSlugs, resolveRenamedWebsiteSlug } from '@/lib/renamed-websites'

describe('renamed website slugs', () => {
  it('maps the old LambdaTest slug to the TestMu AI listing', () => {
    expect(resolveRenamedWebsiteSlug('lambdatest-llms-txt')).toBe('testmu-ai-llms-txt')
  })

  it('leaves slugs that were not renamed unchanged', () => {
    expect(resolveRenamedWebsiteSlug('stripe-llms-txt')).toBe('stripe-llms-txt')
  })

  it('does not treat object keys as renamed slugs', () => {
    expect(resolveRenamedWebsiteSlug('constructor')).toBe('constructor')
  })

  it('keeps one entry when both the old and new slugs are saved', () => {
    expect(
      migrateRenamedWebsiteSlugs(['lambdatest-llms-txt', 'stripe-llms-txt', 'testmu-ai-llms-txt'])
    ).toEqual(['testmu-ai-llms-txt', 'stripe-llms-txt'])
  })
})
