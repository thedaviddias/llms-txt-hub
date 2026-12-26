import { render, screen, waitFor } from '@testing-library/react'
import { FavoritesProvider, useFavorites } from '@/contexts/favorites-context'

const mockUseAuth = jest.fn()

jest.mock('@thedaviddias/auth', () => ({
  useAuth: () => mockUseAuth()
}))

const STORAGE_KEY = 'llms-txt-hub-favorites'

/**
 * Prints the provider's favorites once they have loaded.
 */
function FavoritesProbe() {
  const { favorites, isLoading } = useFavorites()
  return <output data-testid="favorites">{isLoading ? 'loading' : favorites.join(',')}</output>
}

describe('FavoritesProvider with renamed listings', () => {
  const originalFetch = global.fetch
  const mockFetch = jest.fn()

  beforeEach(() => {
    localStorage.clear()
    mockFetch.mockReset()
    global.fetch = mockFetch
  })

  afterAll(() => {
    global.fetch = originalFetch
  })

  it('moves a saved lambdatest-llms-txt favorite to testmu-ai-llms-txt', async () => {
    mockUseAuth.mockReturnValue({ user: null, isSignedIn: false })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['lambdatest-llms-txt', 'stripe-llms-txt']))

    render(
      <FavoritesProvider>
        <FavoritesProbe />
      </FavoritesProvider>
    )

    await waitFor(() =>
      expect(screen.getByTestId('favorites')).toHaveTextContent(
        'testmu-ai-llms-txt,stripe-llms-txt'
      )
    )
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]')).toEqual([
      'testmu-ai-llms-txt',
      'stripe-llms-txt'
    ])
  })

  it('moves a synced lambdatest-llms-txt favorite and saves the new slug to the account', async () => {
    mockUseAuth.mockReturnValue({ user: { id: 'user_1' }, isSignedIn: true })
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ favorites: ['lambdatest-llms-txt'] })
      })
      .mockResolvedValue({ ok: true, json: async () => ({}) })

    render(
      <FavoritesProvider>
        <FavoritesProbe />
      </FavoritesProvider>
    )

    await waitFor(() =>
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/user/favorites',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ favorites: ['testmu-ai-llms-txt'] })
        })
      )
    )
    expect(screen.getByTestId('favorites')).toHaveTextContent('testmu-ai-llms-txt')
  })

  it('saves the new slug to the account when local storage was migrated before sign-in', async () => {
    mockUseAuth.mockReturnValue({ user: null, isSignedIn: false })
    localStorage.setItem(STORAGE_KEY, JSON.stringify(['lambdatest-llms-txt']))

    const { rerender } = render(
      <FavoritesProvider>
        <FavoritesProbe />
      </FavoritesProvider>
    )
    await waitFor(() =>
      expect(screen.getByTestId('favorites')).toHaveTextContent('testmu-ai-llms-txt')
    )

    mockUseAuth.mockReturnValue({ user: { id: 'user_1' }, isSignedIn: true })
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ favorites: ['lambdatest-llms-txt'] })
      })
      .mockResolvedValue({ ok: true, json: async () => ({}) })

    rerender(
      <FavoritesProvider>
        <FavoritesProbe />
      </FavoritesProvider>
    )

    await waitFor(() =>
      expect(mockFetch).toHaveBeenCalledWith(
        '/api/user/favorites',
        expect.objectContaining({ method: 'POST' })
      )
    )
    const posts = mockFetch.mock.calls.filter(([, init]) => init?.method === 'POST')
    expect(posts).toHaveLength(1)
    expect(posts[0][1].body).toBe(JSON.stringify({ favorites: ['testmu-ai-llms-txt'] }))
  })
})
