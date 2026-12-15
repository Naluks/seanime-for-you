/// <reference path="./plugin.d.ts" />
/// <reference path="./app.d.ts" />
/// <reference path="./core.d.ts" />

function init() {
    $ui.register((ctx) => {
        const ICON = "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><path d=\"M12 21s-7-4.4-9.3-9A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 9.3 6c-2.3 4.6-9.3 9-9.3 9z\"/></svg>"
        const TTL = 7 * 24 * 3600 * 1000
        const TOP_LIMIT = 20
        const GAP = 2000

        function load(key, fallback) {
            try {
                const v = $storage.get(key)
                return v === undefined || v === null ? fallback : v
            }
            catch (e) { return fallback }
        }
        let dismissed = load("dismissed", {})
        let cache = load("cache", {}) // "r:<id>" -> { at, data: [rec] }
        function saveDismissed() { $storage.set("dismissed", dismissed) }
        function saveCache() {
            try { $storage.set("cache", cache) } catch (e) { console.warn("for-you: could not save the cache", e) }
        }

        function getToken() {
            try { return String($database.anilist.getToken() || "") }
            catch (e) { return "" }
        }
        function gql(query, variables) {
            const res = $anilist.customQuery({ query: query, variables: variables }, getToken())
            if (res && res.errors && res.errors.length) throw new Error(String(res.errors[0].message))
            return res && res.data ? res.data : res
        }

        function collectionEntries() {
            const out = []
            const col = $anilist.getAnimeCollection(false)
            const lists = col && col.MediaListCollection && col.MediaListCollection.lists ? col.MediaListCollection.lists : []
            for (let i = 0; i < lists.length; i++) {
                const entries = lists[i] && lists[i].entries ? lists[i].entries : []
                for (let j = 0; j < entries.length; j++) if (entries[j] && entries[j].media) out.push(entries[j])
            }
            return out
        }

        function topRated() {
            const rated = collectionEntries().filter((e) => Number(e.score) > 0 && String(e.status) !== "DROPPED")
            rated.sort((a, b) => Number(b.score) - Number(a.score))
            const best = Number(rated[0] && rated[0].score) || 0
            let cut = rated.filter((e) => Number(e.score) >= best - 15)
            if (cut.length < 8) cut = rated.slice(0, 8)
            return cut.slice(0, TOP_LIMIT).map((e) => ({ id: Number(e.media.id), title: String((e.media.title && (e.media.title.userPreferred || e.media.title.romaji)) || e.media.id), score: Number(e.score) }))
        }

        function onListIds() {
            const set = {}
            collectionEntries().forEach((e) => { set[Number(e.media.id)] = true })
            return set
        }

        const REC_FIELDS = "id title{userPreferred} coverImage{large} format status season seasonYear startDate{year} meanScore genres"

        function fetchRecs(ids) {
            let body = ""
            ids.forEach((id, i) => {
                body += "r" + i + ":Media(id:" + Number(id) + ",type:ANIME){id recommendations(sort:RATING_DESC,perPage:12){nodes{rating mediaRecommendation{" + REC_FIELDS + "}}}} "
            })
            const data = gql("query{" + body + "}", {})
            const out = {}
            ids.forEach((id, i) => {
                const m = data && data["r" + i]
                const list = []
                ;((m && m.recommendations && m.recommendations.nodes) || []).forEach((n) => {
                    const r = n && n.mediaRecommendation
                    if (!r || !r.id) return
                    list.push({
                        id: Number(r.id),
                        rating: Math.max(0, Number(n.rating) || 0),
                        title: String((r.title && r.title.userPreferred) || "Anime " + r.id),
                        cover: String((r.coverImage && r.coverImage.large) || ""),
                        format: String(r.format || ""),
                        status: String(r.status || ""),
                        year: Number(r.seasonYear || (r.startDate && r.startDate.year) || 0),
                        score: Number(r.meanScore) || 0,
                        genres: (r.genres || []).slice(0, 3).map(String),
                    })
                })
                out[id] = list
            })
            return out
        }

        // ---------------------------------------------------------------- loader
        let running = false
        let progress = { done: 0, total: 0 }
        let lastError = ""
        const failedAt = {}

        function startLoader(force) {
            if (running) return
            let top = []
            try { top = topRated() }
            catch (e) { lastError = "could not read your list: " + String(e && e.message ? e.message : e) }
            if (force) top.forEach((t) => { delete cache["r:" + t.id] })
            const need = top.map((t) => t.id).filter((id) => !(cache["r:" + id] && Date.now() - cache["r:" + id].at < TTL) && !(failedAt[id] && Date.now() - failedAt[id] < 10 * 60 * 1000))
            const jobs = []
            for (let i = 0; i < need.length; i += 5) jobs.push(need.slice(i, i + 5))
            if (!jobs.length) {
                publish()
                return
            }
            running = true
            lastError = ""
            progress = { done: 0, total: jobs.length }
            publish()
            const step = () => {
                const ids = jobs.shift()
                if (!ids) {
                    running = false
                    saveCache()
                    publish()
                    return
                }
                try {
                    const res = fetchRecs(ids)
                    ids.forEach((id) => { cache["r:" + id] = { at: Date.now(), data: res[id] || [] } })
                }
                catch (e) {
                    ids.forEach((id) => { failedAt[id] = Date.now() })
                    lastError = String(e && e.message ? e.message : e)
                    console.warn("for-you: request failed", e)
                }
                progress.done++
                publish()
                ctx.setTimeout(step, GAP)
            }
            ctx.setTimeout(step, 50)
        }

        // ---------------------------------------------------------------- ranking
        function compute() {
            const top = topRated()
            const onList = onListIds()
            const pool = {}
            top.forEach((t) => {
                const c = cache["r:" + t.id]
                if (!c || !c.data) return
                const weight = t.score / 100
                c.data.forEach((r) => {
                    if (onList[r.id] || r.format === "MUSIC") return
                    const o = pool[r.id] || (pool[r.id] = Object.assign({}, r, { points: 0, because: [] }))
                    o.points += (1 + Math.min(r.rating, 50)) * weight
                    if (o.because.length < 3) o.because.push(t.title)
                    o.count = (o.count || 0) + 1
                })
            })
            let all = Object.keys(pool).map((k) => pool[k])
            const dismissedCount = all.filter((o) => dismissed[o.id]).length
            all = all.filter((o) => !dismissed[o.id])
            all.sort((a, b) => b.points - a.points || b.score - a.score)
            return {
                items: all.slice(0, 120),
                total: all.length,
                dismissedCount: dismissedCount,
                topCount: top.length,
                loading: running,
                progress: progress,
                error: lastError,
                noToken: !getToken(),
            }
        }

        // ---------------------------------------------------------------- page
        const wv = ctx.newWebview({
            slot: "screen",
            fullWidth: true,
            autoHeight: true,
            sidebar: { label: "For You", icon: ICON },
        })
        const dataState = ctx.state(null)
        wv.channel.sync("fy:data", dataState)
        let seq = 0
        function publish() {
            try {
                const d = compute()
                d.seq = ++seq
                dataState.set(d)
            }
            catch (e) {
                console.warn("for-you: could not build the page data", e)
            }
        }

        function html() {
            return "<!doctype html><html><head><meta charset=\"utf-8\"><style>"
                + ":root{color-scheme:dark}html{overflow:hidden}*{box-sizing:border-box}body{margin:0;padding:1.25rem 1.5rem 3rem;background:transparent;color:#e4e4e7;font:14px/1.4 Inter,system-ui,sans-serif}"
                + "h1{font-size:1.6rem;margin:0 0 .25rem}.sub{color:#a1a1aa;margin-bottom:1rem}"
                + ".bar{display:flex;gap:.6rem;margin:1rem 0;flex-wrap:wrap;align-items:center}.sp{flex:1}"
                + "select,button{font:inherit;color:#fff;background:#18181b;border:1px solid rgba(255,255,255,.18);border-radius:.5rem;padding:.35rem .7rem;cursor:pointer}button:hover{background:#27272a}select option{background:#000;color:#fff}"
                + ".grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(11rem,1fr));gap:1rem}"
                + ".c{position:relative}.cv{position:relative;aspect-ratio:6/8;border-radius:.6rem;overflow:hidden;background:#161616;cursor:pointer}.cv img{width:100%;height:100%;object-fit:cover;transition:transform .25s}.cv:hover img{transform:scale(1.06)}"
                + ".pill{position:absolute;left:.4rem;top:.4rem;font-size:.7rem;font-weight:700;padding:.15rem .45rem;border-radius:.4rem;background:rgba(97,82,223,.92);color:#fff}.pill.g{background:rgba(22,163,74,.92)}.pill.o{background:rgba(217,119,6,.95)}"
                + ".sc{position:absolute;right:.4rem;top:.4rem;font-size:.72rem;font-weight:700;padding:.12rem .4rem;border-radius:.4rem;background:rgba(0,0,0,.7)}"
                + ".x{position:absolute;left:.4rem;right:.4rem;bottom:.4rem;z-index:3;opacity:0;transition:opacity .15s;padding:.35rem .5rem;font-size:.75rem;font-weight:600;text-align:center;background:rgba(0,0,0,.85);border-color:rgba(255,255,255,.25)}.cv:hover .x{opacity:1}.x:hover{background:#7f1d1d;border-color:#ef4444}"
                + ".t{margin-top:.45rem;font-weight:600;color:#fff;line-height:1.25;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;cursor:pointer}.m{color:#a1a1aa;font-size:.75rem;margin-top:.1rem}.why{color:#8b8b96;font-size:.72rem;margin-top:.15rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}"
                + ".note{padding:1.5rem 0;color:#a1a1aa}.err{color:#fca5a5}.prog{height:.3rem;background:rgba(255,255,255,.1);border-radius:9999px;overflow:hidden;margin:.5rem 0;max-width:20rem}.prog i{display:block;height:100%;background:#6152df}"
                + "</style></head><body><h1>For You</h1><div class=\"sub\" id=\"sub\">Recommendations from AniList based on your highest rated anime. Anime already on your list are hidden.</div>"
                + "<div class=\"bar\">Format <select id=\"fmt\"><option value=\"\">All</option><option value=\"TV\">TV</option><option value=\"MOVIE\">Movie</option><option value=\"OVA\">OVA / ONA / Special</option></select>"
                + "Status <select id=\"st\"><option value=\"\">All</option><option value=\"RELEASING\">Airing</option><option value=\"NOT_YET_RELEASED\">Upcoming</option><option value=\"FINISHED\">Finished</option></select>"
                + "Sort <select id=\"so\"><option value=\"rel\">Best match</option><option value=\"score\">Highest score</option><option value=\"new\">Newest</option></select>"
                + "<span class=\"sp\"></span><button id=\"unhide\" style=\"display:none\"></button><button id=\"reload\">Refresh</button></div>"
                + "<div id=\"status\"></div><div id=\"out\"><div class=\"note\">Loading...</div></div>"
                + "<script>"
                + "var D=null;"
                + "function esc(s){return String(s).replace(/[&<>\"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;',\"'\":'&#39;'}[c]})}"
                + "var ST={RELEASING:['Airing','g'],NOT_YET_RELEASED:['Upcoming','o']};"
                + "function pass(m){var f=document.getElementById('fmt').value,s=document.getElementById('st').value;"
                + "if(f==='TV'&&m.format!=='TV'&&m.format!=='TV_SHORT')return false;if(f==='MOVIE'&&m.format!=='MOVIE')return false;if(f==='OVA'&&['OVA','ONA','SPECIAL'].indexOf(m.format)<0)return false;"
                + "if(s&&m.status!==s)return false;return true;}"
                + "function card(m){var p=ST[m.status];return '<div class=\"c\"><div class=\"cv\" data-a=\"open\" data-id=\"'+m.id+'\"><img src=\"'+esc(m.cover)+'\" alt=\"\">'+(p?'<span class=\"pill '+p[1]+'\">'+p[0]+'</span>':'')+(m.score?'<span class=\"sc\">'+m.score+'%</span>':'')+'<button class=\"x\" data-a=\"hide\" data-id=\"'+m.id+'\">Not interested</button></div>'"
                + "+'<div class=\"t\" data-a=\"open\" data-id=\"'+m.id+'\">'+esc(m.title)+'</div><div class=\"m\">'+esc([m.year||'',m.format].filter(Boolean).join(' | '))+'</div>'"
                + "+'<div class=\"why\">Because you liked '+esc(m.because.join(', '))+'</div></div>';}"
                + "function draw(){if(!D)return;var o=document.getElementById('out'),s='';"
                + "if(D.noToken)s='<div class=\"note err\">Log in to AniList in Seanime first.</div>';"
                + "else if(D.loading)s='<div class=\"note\">Loading recommendations... '+D.progress.done+' / '+D.progress.total+'<div class=\"prog\"><i style=\"width:'+(D.progress.total?Math.round(100*D.progress.done/D.progress.total):0)+'%\"></i></div></div>';"
                + "if(D.error&&!D.loading)s+='<div class=\"note err\">Some requests failed: '+esc(D.error)+' (Refresh to retry)</div>';"
                + "document.getElementById('status').innerHTML=s;"
                + "var u=document.getElementById('unhide');u.style.display=D.dismissedCount?'inline-block':'none';u.textContent='Show hidden ('+D.dismissedCount+')';"
                + "var list=D.items.filter(pass),so=document.getElementById('so').value;"
                + "if(so==='score')list.sort(function(a,b){return b.score-a.score});else if(so==='new')list.sort(function(a,b){return b.year-a.year});"
                + "if(!list.length){o.innerHTML='<div class=\"note\">'+(D.topCount?(D.loading?'':'Nothing matches right now.'):'Rate some anime on your list first, recommendations come from your highest rated.')+'</div>';return;}"
                + "o.innerHTML='<div class=\"grid\">'+list.map(card).join('')+'</div>';}"
                + "window.webview.on('fy:data',function(d){D=d;draw();});"
                + "['fmt','st','so'].forEach(function(id){document.getElementById(id).addEventListener('change',draw)});"
                + "document.addEventListener('click',function(e){var t=e.target.closest('[data-a],#reload,#unhide');if(!t)return;"
                + "if(t.id==='reload'){window.webview.send('fy:reload',{});return;}if(t.id==='unhide'){window.webview.send('fy:unhide',{});return;}"
                + "window.webview.send('fy:act',{a:t.dataset.a,id:Number(t.dataset.id)});});"
                + "window.webview.send('fy:ready',{});"
                + "</script></body></html>"
        }
        wv.setContent(() => html())

        wv.channel.on("fy:ready", () => startLoader(false))
        wv.channel.on("fy:reload", () => {
            Object.keys(failedAt).forEach((k) => delete failedAt[k])
            startLoader(true)
        })
        wv.channel.on("fy:unhide", () => {
            dismissed = {}
            saveDismissed()
            publish()
        })
        wv.channel.on("fy:act", (p) => {
            if (!p || !p.id) return
            const id = Number(p.id)
            if (p.a === "open") ctx.screen.navigateTo("/entry", { id: String(id) })
            else if (p.a === "hide") {
                dismissed[id] = true
                saveDismissed()
                publish()
            }
        })
    })
}
