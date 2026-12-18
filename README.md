# For You

> Recommendations made from the anime you rated highest.

For You adds its own page with anime picked for you, using AniList's community recommendations for your favourites.

| | |
| --- | --- |
| **ID** | `for-you` |
| **Author** | Naluks |
| **Language** | Multi-language, written in JavaScript |
| **Manifest URL** | `https://raw.githubusercontent.com/Naluks/seanime-for-you/main/for-you.json` |
| **Website** | https://github.com/Naluks/seanime-for-you |

## Features

- Takes the anime you rated highest (within 15 points of your best score, at least 8 shows) and reads AniList's recommendations for each.
- Recommendations that show up for **several of your favourites rank higher**, weighted by how highly you rated them. Every card says **which of your anime** it came from.
- Anything already on your list is hidden.
- **Not interested** button right on the card image (shown on hover) hides a recommendation. **Show hidden** brings them all back.
- Filters: **format**, **status** (airing, upcoming, finished) and **sort** (best match, highest score, newest).
- Click a card to open the anime page.

## Requirements

- **Seanime 3.x** with plugin support (developed and tested on 3.10).
- An **AniList account** logged in to Seanime, with some rated anime on your list.

## Recommended companions

- [Studio Follow](https://github.com/Naluks/seanime-studio-follow) to follow the studios behind what you like.

## Installation

1. In Seanime, open **Extensions**.
2. Click **Add extension** and paste this manifest URL:

   ```
   https://raw.githubusercontent.com/Naluks/seanime-for-you/main/for-you.json
   ```

3. Click **Find**, then **Install**.
4. Open the plugin's permission prompt and **grant every permission** it lists (see [Permissions](#permissions) for why each one is needed).
5. Reload the page (**Ctrl+R**) so the plugin starts.

**Updating:** Seanime may not update plugins that use the script permission by itself. If a new version is not picked up, remove the plugin and add it again with the same URL, then reload and grant the permissions again.

## Permissions

| Permission | Why it is needed |
| --- | --- |
| `anilist` | Reads your list. |
| `anilist-token`, `database` | Asks AniList for recommendations. The plugin never changes your list. |
| `storage` | Remembers hidden anime and caches results for 7 days. |

## How to use it

1. Click the heart icon in Seanime's side bar.
2. Wait for the first load (a progress bar shows it), then browse.
3. Hover a card and press **Not interested** to remove it.

## Good to know

- The first load is slow on purpose (requests are spaced out) and is saved for 7 days. **Refresh** reloads everything.
- Seanime only passes data to plugin pages while an AniList account is logged in.

## Changelog

- **1.0.4** - Fixed the page flickering / cards shaking on long lists (the page no longer shows its own scrollbar, which could make the layout flip back and forth).
- **1.0.3** - Dropped anime are now really left out of the anime used for recommendations.
- **1.0.2** - Not interested on the card, slower requests.
- **1.0.1** - Dark dropdowns.
- **1.0.0** - First release.

## More plugins by Naluks

| Plugin | What it does |
| --- | --- |
| [Entry Page Tools](https://github.com/Naluks/seanime-entry-page-tools) | Watch/Continue button, AniList editor, episode tools and skip buttons on every anime page |
| [Sequel Alert](https://github.com/Naluks/seanime-sequel-alert) | Never miss the sequel of an anime you finished |
| [Planning Watch](https://github.com/Naluks/seanime-planning-watch) | A page that reminds you what to start and what to resume |
| [Studio Follow](https://github.com/Naluks/seanime-studio-follow) | Follow studios and staff, browse everything they made |
| [Check Watched Episodes](https://github.com/Naluks/check-watched-episodes) | Green "Watched" marks on the episodes you finished |
| [Exclude Anime on List](https://github.com/Naluks/Remove-anime-already-on-list) | Hide anime you already have from Home carousels |
| [Recently Watched](https://github.com/Naluks/Recently-watched-seanime) | A "Recently watched" row on your Home screen |
| [Hover Redesign](https://github.com/Naluks/seanime-hover-redesign) | A cleaner hover card on every poster |

---
Made by [Naluks](https://github.com/Naluks). Found a bug or have an idea? [Open an issue](https://github.com/Naluks/seanime-for-you/issues).
