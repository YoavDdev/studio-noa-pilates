import { Button, SearchIcon } from '@/components/site'

/** Search entry point: a plain GET form to /videos/explore?q=… (works without JS). */
export function SearchForm({ className }: { className?: string }) {
  return (
    <form action="/videos/explore" method="get" role="search" className={`lib-search ${className ?? ''}`}>
      <label htmlFor="lib-search-q" className="sr-only">
        חיפוש שיעור
      </label>
      <span className="lib-search-field">
        <SearchIcon className="lib-search-icon" />
        <input
          id="lib-search-q"
          name="q"
          type="search"
          className="ng-input"
          placeholder="חפשי שיעור"
          autoComplete="off"
          enterKeyHint="search"
        />
      </span>
      <Button type="submit" variant="secondary">
        חיפוש
      </Button>
    </form>
  )
}
