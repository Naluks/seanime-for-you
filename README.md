# For You

A Seanime plugin that adds its own page (heart icon in the sidebar) with anime recommendations made for you.

- It takes the anime you rated highest (within 15 points of your best score, at least 8 shows) and reads AniList's community recommendations for each one.
- Recommendations that show up for several of your favorites rank higher, weighted by how highly you rated them. Each card says which of your anime it came from.
- Anything already on your list is hidden. Hover a card and press **Not interested** to hide it, **Show hidden** brings them back.
- Filters: format, status (airing, upcoming, finished) and sort (best match, highest score, newest). Click a card to open the anime page.

It only reads from AniList and never changes your list. Requests are spaced out and cached for 7 days, so the first load takes a little while. **Refresh** reloads everything.

## Install
Add the manifest URL in Seanime > Extensions:
`https://raw.githubusercontent.com/Naluks/seanime-for-you/main/for-you.json`
Then reload the page (Ctrl+R) and grant the permissions.

## Permissions
- anilist, anilist-token, database: reads your list and asks AniList for recommendations
- storage: remembers hidden anime and the cache

Note: Seanime only passes data to plugin pages while an AniList account is logged in.

## Changelog

- 1.0.1: Dropdowns are black with white text.
- 1.0.2: Not interested is a button on the card image. Slower AniList requests.
