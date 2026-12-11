/* Lunar — games section.
 * Catalog of self-hosted HTML5/WebGL games (under /games/<slug>/) plus popular
 * browser games, all launched through Lunar's proxy (Scramjet),
 * with search, category chips, Recently Played, Favorites and a fullscreen viewer. */
(function () {
  "use strict";
  // The site's name in visible text (brand-config.js; src/brand.mjs).
  var brandText = self.lunarBrandText || function (s) { return s; };

  var GAMES = [

    /* -------- Shooters & Battle (official sites via Lunar proxy) -------- */
    { id: "krunker-io", title: "Krunker.io", cat: "Shooter", img: "/assets/img/games/krunker-io.jpg", tint: "#f87171", popular: true,
      desc: "Fast-paced browser FPS arena.", url: "https://krunker.io/" },
    { id: "shell-shockers", title: "Shell Shockers", cat: "Shooter", img: "/assets/img/games/shell-shockers.png", tint: "#fbbf24", popular: true,
      desc: "Egg-themed multiplayer 3D FPS.", url: "https://shellshock.io/" },
    { id: "deadshot-io", title: "Deadshot.io", cat: "Shooter", img: "/assets/img/games/deadshot-io.png", tint: "#ef4444", desc: "Crisp browser multiplayer tactical FPS.", url: "https://deadshot.io/" },
    { id: "kirka-io", title: "Kirka.io", cat: "Shooter", img: "/assets/img/games/kirka-io.png", tint: "#818cf8", desc: "Voxel-style fast multiplayer FPS.", url: "https://kirka.io/" },
    { id: "voxiom-io", title: "Voxiom.io", cat: "Shooter", img: "/assets/img/games/voxiom-io.jpg", tint: "#fb923c", proxied: true,
      desc: "3D voxel battle royale & capture the gems FPS.", url: "https://voxiom.io/" },
    { id: "ev-io", title: "Ev.io", cat: "Shooter", img: "/assets/img/games/ev-io.png", tint: "#38bdf8", desc: "Halo-inspired futuristic arena FPS.", url: "https://ev.io/" },
    { id: "venge-io", title: "Venge.io", cat: "Shooter", img: "/assets/img/games/venge-io.png", tint: "#f43f5e", desc: "Objective-based multiplayer browser FPS.", url: "https://venge.io/" },
    { id: "suroi-io", title: "Suroi.io", cat: "Shooter", img: "/assets/img/games/suroi-io.png", tint: "#4ade80", desc: "Open-source 2D top-down battle royale.", url: "https://suroi.io/" },
    { id: "zombsroyale-io", title: "ZombsRoyale.io", cat: "Shooter", img: "/assets/img/games/zombsroyale-io.png", tint: "#22c55e", desc: "100-player 2D battle royale.", url: "https://zombsroyale.io/" },
    { id: "narrow-one", title: "Narrow.One", cat: "Shooter", img: "/assets/img/games/narrow-one.png", tint: "#f59e0b", desc: "3D multiplayer medieval archery capture-the-flag.", url: "https://narrow.one/" },
    { id: "diep-io", title: "Diep.io", cat: "Shooter", img: "/assets/img/games/diep-io.png", tint: "#60a5fa", desc: "Upgrade your tank and battle in the arena.", url: "https://diep.io/" },
    { id: "arras-io", title: "Arras.io", cat: "Shooter", img: "/assets/img/games/arras-io.png", tint: "#22d3ee", desc: "Expanded tank-upgrade arena sequel to Diep.io.", url: "https://arras.io/" },
    { id: "starblast-io", title: "Starblast.io", cat: "Shooter", img: "/assets/img/games/starblast-io.png", tint: "#a78bfa", desc: "Multiplayer space mining & ship combat arena.", url: "https://starblast.io/" },
    { id: "q1k3", title: "Q1K3", cat: "Shooter", img: "/assets/img/games/q1k3.png", tint: "#d97706", desc: "Quake-inspired 3D WebGL FPS by Dominic Szablewski.", url: "https://phoboslab.org/q1k3/" },
    { id: "buildroyale-io", title: "BuildRoyale.io", cat: "Shooter", img: "/assets/img/games/buildroyale-io.jpg", tint: "#67e8f9", desc: "2D build-and-battle royale.", url: "https://buildroyale.io/" },

    /* -------- Racing & Flight -------- */
    { id: "smash-karts", title: "Smash Karts", cat: "Racing", img: "/assets/img/games/smash-karts.png", tint: "#38bdf8", popular: true,
      desc: "3D multiplayer kart battle arena.", url: "https://smashkarts.io/" },
    { id: "polytrack", title: "PolyTrack", cat: "Racing", img: "/assets/img/games/polytrack.png", tint: "#f43f5e", popular: true,
      desc: "Trackmania-style low-poly 3D stunt time-trial racer.", url: "https://www.kodub.com/apps/polytrack" },
    { id: "slow-roads", title: "Slow Roads", cat: "Racing", img: "/assets/img/games/slow-roads.png", tint: "#fbbf24", proxied: true,
      desc: "Endless procedural 3D scenic driving.", url: "https://slowroads.io/" },
    { id: "kartbros", title: "KartBros", cat: "Racing", img: "/assets/img/games/kartbros.png", tint: "#fb923c", desc: "Fast browser arcade kart racing.", url: "https://kartbros.io/" },
    { id: "geofs", title: "GeoFS", cat: "3D", img: "/assets/img/games/geofs.png", tint: "#60a5fa", proxied: true,
      desc: "Free 3D global multiplayer flight simulator.", url: "https://www.geo-fs.com/" },

    /* -------- Sandbox & Survival -------- */
    { id: "minecraft-classic", title: "Minecraft Classic", cat: "Sandbox", img: "/assets/img/games/minecraft-classic.png", tint: "#8b7cf6", popular: true,
      desc: "Official 2009 browser Minecraft from Mojang.", url: "https://classic.minecraft.net/" },
    { id: "bloxd-io", title: "Bloxd.io", cat: "Sandbox", img: "/assets/img/games/bloxd-io.png", tint: "#34d399", popular: true,
      desc: "Voxel parkour, BedWars, survival & creative sandbox.", url: "https://bloxd.io/" },
    { id: "sandspiel", title: "Sandspiel", cat: "Sandbox", img: "/assets/img/games/sandspiel.png", tint: "#f59e0b", desc: "Creative falling-sand physics & chemistry sandbox.", url: "https://sandspiel.club/" },
    { id: "infinite-craft", title: "Infinite Craft", cat: "Sandbox", img: "/assets/img/games/infinite-craft.png", tint: "#e879f9", proxied: true,
      desc: "Combine elements infinitely to discover anything.", url: "https://neal.fun/infinite-craft/" },
    { id: "little-alchemy-2", title: "Little Alchemy 2", cat: "Sandbox", img: "/assets/img/games/little-alchemy-2.png", tint: "#a78bfa", desc: "Mix 700+ elements to craft the world from scratch.", url: "https://littlealchemy2.com/" },
    { id: "neal-fun", title: "Neal.fun", cat: "Sandbox", img: "/assets/img/games/neal-fun.png", tint: "#38bdf8", proxied: true,
      desc: "Collection of viral interactive web toys & games.", url: "https://neal.fun/" },
    { id: "moomoo-io", title: "MooMoo.io", cat: "Sandbox", img: "/assets/img/games/moomoo-io.png", tint: "#a3e635", proxied: true,
      desc: "Gather resources, build a village, defend against raiders.", url: "https://moomoo.io/" },
    { id: "starve-io", title: "Starve.io", cat: "Sandbox", img: "/assets/img/games/starve-io.png", tint: "#fb923c", proxied: true,
      desc: "Craft, stay warm, and survive the wilderness.", url: "https://starve.io/" },

    /* -------- Arcade & .io -------- */
    { id: "agar-io", title: "Agar.io", cat: "Arcade", img: "/assets/img/games/agar-io.png", tint: "#34d399", proxied: true,
      desc: "Eat cells, grow huge, avoid getting absorbed.", url: "https://agar.io/" },
    { id: "slither-io", title: "Slither.io", cat: "Arcade", img: "/assets/img/games/slither-io.png", tint: "#4ade80", desc: "Multiplayer glowing snake arena.", url: "https://slither.io/" },
    { id: "paper-io", title: "Paper.io 2", cat: "Arcade", img: "/assets/img/games/paper-io.png", tint: "#fb7185", desc: "Claim territory and cut off rival trails.", url: "https://www.crazygames.com/game/paper-io-2" },
    { id: "hole-io", title: "Hole.io", cat: "Arcade", img: "/assets/img/games/hole-io.png", tint: "#94a3b8", desc: "Swallow entire cities with a growing black hole.", url: "https://poki.com/en/g/hole-io" },
    { id: "bonk-io", title: "Bonk.io", cat: "Arcade", img: "/assets/img/games/bonk-io.jpg", tint: "#f87171", proxied: true,
      desc: "Multiplayer physics knock-off brawler with custom maps.", url: "https://bonk.io/" },
    { id: "powerline-io", title: "Powerline.io", cat: "Arcade", img: "/assets/img/games/powerline-io.png", tint: "#22d3ee", desc: "Neon Tron-style electric snake arena.", url: "https://powerline.io/" },
    { id: "wings-io", title: "Wings.io", cat: "Arcade", img: "/assets/img/games/wings-io.png", tint: "#60a5fa", desc: "2D multiplayer dogfighting sky arena.", url: "https://wings.io/" },
    { id: "tetrio", title: "TETR.IO", cat: "Puzzle", img: "/assets/img/games/tetrio.png", tint: "#c084fc", proxied: true, popular: true,
      desc: "Modern competitive online stacker.", url: "https://tetr.io/" },
    { id: "jstris", title: "Jstris", cat: "Puzzle", img: "/assets/img/games/jstris.png", tint: "#fb923c", proxied: true,
      desc: "Ultra-fast minimal multiplayer block stacker.", url: "https://jstris.jezevec10.com/" },

    /* -------- Sports -------- */
    { id: "haxball", title: "HaxBall", cat: "Sports", img: "/assets/img/games/haxball.png", tint: "#34d399", proxied: true,
      desc: "Real-time physics multiplayer soccer.", url: "https://www.haxball.com/" },
    { id: "basketbros", title: "BasketBros", cat: "Sports", img: "/assets/img/games/basketbros.png", tint: "#f97316", proxied: true,
      desc: "Fast-paced 1v1 arcade basketball.", url: "https://basketbros.io/" },
    { id: "soccerbros", title: "SoccerBros", cat: "Sports", img: "/assets/img/games/soccerbros.png", tint: "#22c55e", desc: "Arcade multiplayer 1v1 soccer.", url: "https://soccerbros.gg/" },
    { id: "wrestlebros", title: "WrestleBros", cat: "Sports", img: "/assets/img/games/wrestlebros.png", tint: "#ef4444", desc: "Over-the-top multiplayer arcade wrestling.", url: "https://wrestlebros.io/" },

    /* -------- Strategy & RPG -------- */
    { id: "territorial-io", title: "Territorial.io", cat: "Strategy", img: "/assets/img/games/territorial-io.jpg", tint: "#38bdf8", popular: true,
      desc: "Massive multiplayer territory conquest.", url: "https://territorial.io/" },
    { id: "openfront-io", title: "OpenFront.io", cat: "Strategy", img: "/assets/img/games/openfront-io.svg", tint: "#60a5fa", proxied: true,
      desc: "Open-source grand strategy multiplayer .io.", url: "https://openfront.io/" },
    { id: "colonist-io", title: "Colonist.io", cat: "Strategy", img: "/assets/img/games/colonist-io.jpg", tint: "#fbbf24", desc: "Online Catan-style hex trading & building.", url: "https://colonist.io/" },
    { id: "pokemon-showdown", title: "Pokémon Showdown", cat: "Strategy", img: "/assets/img/games/pokemon-showdown.png", tint: "#facc15", popular: true,
      desc: "Official community competitive battle simulator.", url: "https://play.pokemonshowdown.com/" },
    { id: "pokerogue", title: "PokéRogue", cat: "Strategy", img: "/assets/img/games/pokerogue.png", tint: "#a78bfa", popular: true,
      desc: "Open-source roguelite creature-battling RPG.", url: "https://pokerogue.net/" },

    /* -------- Idle -------- */
    { id: "cookie-clicker", title: "Cookie Clicker", cat: "Idle", img: "/assets/img/games/cookie-clicker.png", tint: "#f59e0b", proxied: true, popular: true,
      desc: "Bake billions of cookies by Orteil.", url: "https://orteil.dashnet.org/cookieclicker/" },
    { id: "universal-paperclips", title: "Universal Paperclips", cat: "Idle", img: "/assets/img/games/universal-paperclips.svg", tint: "#cbd5e1", desc: "Play as an AI turning the universe into paperclips.", url: "https://www.decisionproblem.com/paperclips/index2.html" },
    { id: "antimatter-dimensions", title: "Antimatter Dimensions", cat: "Idle", img: "/assets/img/games/antimatter-dimensions.png", tint: "#38bdf8", desc: "Deep open-source incremental math idle game.", url: "https://ivark.github.io/AntimatterDimensions/" },
    { id: "kittens-game", title: "Kittens Game", cat: "Idle", img: "/assets/img/games/kittens-game.svg", tint: "#fb923c", desc: "Deep text-based village & space-age civilization idle.", url: "https://kittensgame.com/web/" },
    { id: "candy-box-2", title: "Candy Box 2", cat: "Idle", img: "/assets/img/games/candy-box-2.png", tint: "#f472b6", desc: "Quirky ASCII idle adventure RPG.", url: "https://candybox2.github.io/" },
    { id: "clicker-heroes", title: "Clicker Heroes", cat: "Idle", img: "/assets/img/games/clicker-heroes.jpg", tint: "#fbbf24", desc: "Hire heroes, slay monsters, ascend.", url: "https://clickerheroes.com/play.html" },

    /* -------- Party & Social -------- */
    { id: "skribbl-io", title: "Skribbl.io", cat: "Party", img: "/assets/img/games/skribbl-io.png", tint: "#60a5fa", desc: "Free multiplayer drawing & guessing party game.", url: "https://skribbl.io/" },
    { id: "gartic-phone", title: "Gartic Phone", cat: "Party", img: "/assets/img/games/gartic-phone.png", tint: "#c084fc", proxied: true,
      desc: "Hilarious multiplayer telephone drawing game.", url: "https://garticphone.com/" },
    { id: "codenames", title: "Codenames", cat: "Party", img: "/assets/img/games/codenames.png", tint: "#f87171", desc: "Official online team word-association spy game.", url: "https://codenames.game/" },
    { id: "betrayal-io", title: "Betrayal.io", cat: "Party", img: "/assets/img/games/betrayal-io.png", tint: "#f43f5e", desc: "Multiplayer social deduction mystery game.", url: "https://betrayal.io/" },

    /* -------- Board & Word -------- */
    { id: "lichess", title: "Lichess", cat: "Board", img: "/assets/img/games/lichess.png", tint: "#e6e9ff", proxied: true,
      desc: "Free open-source chess vs AI or players worldwide.", url: "https://lichess.org/" },
    { id: "chess-com", title: "Chess.com", cat: "Board", img: "/assets/img/games/chess-com.png", tint: "#4ade80", proxied: true,
      desc: "Online chess matches, bots & daily puzzles.", url: "https://www.chess.com/" },
    { id: "openguessr", title: "OpenGuessr", cat: "Puzzle", img: "/assets/img/games/openguessr.jpg", tint: "#34d399", desc: "Free street-view geography guessing game.", url: "https://openguessr.com/" },

    /* -------- Official Free Game Portals -------- */
    { id: "poki", title: "Poki", cat: "Portal", img: "/assets/img/games/poki.png", tint: "#22d3ee", popular: true,
      desc: "Browse thousands of free browser games.", url: "https://poki.com/" },
    { id: "crazygames", title: "CrazyGames", cat: "Portal", img: "/assets/img/games/crazygames.png", tint: "#a78bfa", proxied: true,
      desc: "Huge catalog of 3D, action & multiplayer web games.", url: "https://www.crazygames.com/" },
    { id: "coolmath", title: "Coolmath Games", cat: "Portal", img: "/assets/img/games/coolmath.png", tint: "#fb923c", desc: "Classic Run, Papa's, Moto X3M & logic games.", url: "https://www.coolmathgames.com/" },
    { id: "armor-games", title: "Armor Games", cat: "Portal", img: "/assets/img/games/armor-games.png", tint: "#fbbf24", proxied: true,
      desc: "Classic indie web strategy, RPG & defense games.", url: "https://armorgames.com/" },
    { id: "kongregate", title: "Kongregate", cat: "Portal", img: "/assets/img/games/kongregate.png", tint: "#f87171", proxied: true,
      desc: "Thousands of indie browser & idle games.", url: "https://www.kongregate.com/" },
    { id: "itch-io", title: "itch.io Web Games", cat: "Portal", img: "/assets/img/games/itch-io.png", tint: "#fb7185", proxied: true,
      desc: "Free playable indie browser games from creators.", url: "https://itch.io/games/platform-web" },
    { id: "newgrounds", title: "Newgrounds Games", cat: "Portal", img: "/assets/img/games/newgrounds.jpg", tint: "#f59e0b", proxied: true,
      desc: "Community-made HTML5 & Ruffle web games.", url: "https://www.newgrounds.com/games" },
    { id: "hooda-math", title: "Hooda Math", cat: "Portal", img: "/assets/img/games/hooda-math.png", tint: "#4ade80", desc: "Logic, escape & classic school-friendly browser games.", url: "https://www.hoodamath.com/" },
    { id: "y8", title: "Y8 Games", cat: "Portal", img: "/assets/img/games/y8.png", tint: "#e879f9", proxied: true,
      desc: "Massive catalog of HTML5 & WebGL browser games.", url: "https://www.y8.com/" },

    /* -------- Mega Game Expansion (+105 popular browser games) -------- */
    /* Shooters & Battle Royale */
    { id: "kour-io", title: "Kour.io", cat: "Shooter", tint: "#f97316", popular: true, isNew: true,
      desc: "Fast-paced browser 3D FPS with classes & parkour.", url: "https://kour.io/" },
    { id: "cryzen-io", title: "Cryzen.io", cat: "Shooter", tint: "#22d3ee", isNew: true,
      desc: "Tactical 3D Counter-Strike-style browser FPS.", url: "https://cryzen.io/" },
    { id: "repuls-io", title: "Repuls.io", cat: "Shooter", tint: "#60a5fa", isNew: true,
      desc: "Halo-inspired sci-fi 3D multiplayer shooter with vehicles.", url: "https://repuls.io/" },
    { id: "warbrokers-io", title: "War Brokers", cat: "Shooter", tint: "#4ade80", isNew: true,
      desc: "3D voxel FPS with tanks, helicopters, and battle royale.", url: "https://warbrokers.io/" },
    { id: "survev-io", title: "Survev.io", cat: "Shooter", tint: "#84cc16", popular: true, isNew: true,
      desc: "Classic 2D top-down battle royale survival shooter.", url: "https://survev.io/" },
    { id: "rooftop-snipers", title: "Rooftop Snipers", cat: "Shooter", tint: "#facc15", popular: true, isNew: true,
      desc: "Chaotic 2-button physics sniper duel on rooftops.", url: "https://poki.com/en/g/rooftop-snipers" },
    { id: "getaway-shootout", title: "Getaway Shootout", cat: "Shooter", tint: "#fb7185", isNew: true,
      desc: "Race and blast rivals to the getaway vehicle.", url: "https://poki.com/en/g/getaway-shootout" },
    { id: "ragdoll-archers", title: "Ragdoll Archers", cat: "Shooter", tint: "#ef4444", proxied: true, popular: true, isNew: true,
      desc: "Physics bow-and-arrow duels with trick arrows.", url: "https://www.crazygames.com/game/ragdoll-archers" },
    { id: "time-shooter-2", title: "Time Shooter 2", cat: "Shooter", tint: "#e2e8f0", proxied: true, isNew: true,
      desc: "Time only moves when you move — tactical FPS.", url: "https://www.crazygames.com/game/time-shooter-2" },
    { id: "masked-forces", title: "Masked Forces", cat: "Shooter", tint: "#94a3b8", proxied: true, isNew: true,
      desc: "3D multiplayer tactical arena shooter.", url: "https://www.crazygames.com/game/masked-forces" },
    { id: "forward-assault", title: "Forward Assault Remix", cat: "Shooter", tint: "#38bdf8", proxied: true, isNew: true,
      desc: "Competitive 3D tactical bomb-defusal shooter.", url: "https://www.crazygames.com/game/forward-assault" },
    { id: "pixel-warfare", title: "Pixel Warfare", cat: "Shooter", tint: "#a78bfa", proxied: true, isNew: true,
      desc: "Blocky multiplayer 3D FPS with custom lobbies.", url: "https://www.crazygames.com/game/pixel-warfare" },

    /* 3D, Voxel & Runners */
    { id: "minecraft-26-3-tiny", title: "Minecraft 26.3 Tiny", cat: "Sandbox", tint: "#4ade80", popular: true, isNew: true,
      desc: "Fast-loading local Minecraft 26.3 web build right inside Lunar.", url: "/games/minecraft/minecraft-26.3-tiny.html" },
    { id: "minecraft-26-3-offline", title: "Minecraft 26.3 Offline", cat: "Sandbox", tint: "#22c55e", popular: true, isNew: true,
      desc: "Full offline silent Minecraft 26.3 build hosted locally on Lunar.", url: "/games/minecraft/minecraft-26.3-offline-silent.xhtml" },
    { id: "miniblox-io", title: "Miniblox", cat: "Sandbox", tint: "#4ade80", popular: true, isNew: true,
      desc: "Browser voxel sandbox with Bedwars, Skywars & survival.", url: "https://miniblox.io/" },
    { id: "vectaria-io", title: "Vectaria.io", cat: "Sandbox", tint: "#34d399", isNew: true,
      desc: "Multiplayer 3D voxel survival and creative world.", url: "https://vectaria.io/" },
    { id: "minefun-io", title: "MineFun.io", cat: "Sandbox", tint: "#22c55e", isNew: true,
      desc: "Parkour, Bedwars, and blocky minigames in your browser.", url: "https://minefun.io/" },
    { id: "classicube", title: "ClassiCube", cat: "Sandbox", tint: "#86efac", isNew: true,
      desc: "Open-source classic voxel block builder in WebGL.", url: "https://www.classicube.net/server/play/" },
    { id: "run-3", title: "Run 3", cat: "3D", tint: "#818cf8", popular: true, isNew: true,
      desc: "Gravity-shifting endless space tunnel runner.", url: "https://www.coolmathgames.com/0-run-3" },
    { id: "subway-surfers", title: "Subway Surfers", cat: "3D", tint: "#facc15", popular: true, isNew: true,
      desc: "Classic endless train-dodging street runner.", url: "https://poki.com/en/g/subway-surfers" },
    { id: "temple-run-2", title: "Temple Run 2", cat: "3D", tint: "#f59e0b", isNew: true,
      desc: "Sprint through ancient cliffs, ziplines & mines.", url: "https://poki.com/en/g/temple-run-2" },
    { id: "snow-rider-3d", title: "Snow Rider 3D", cat: "3D", tint: "#38bdf8", proxied: true, popular: true, isNew: true,
      desc: "Dodge snowmen and trees down a fast snowy mountain.", url: "https://www.crazygames.com/game/snow-rider-3d" },
    { id: "tunnel-rush", title: "Tunnel Rush", cat: "3D", tint: "#ec4899", isNew: true,
      desc: "Hypnotic high-speed neon 3D obstacle tunnel.", url: "https://poki.com/en/g/tunnel-rush" },
    { id: "tanuki-sunset", title: "Tanuki Sunset", cat: "3D", tint: "#f472b6", proxied: true, isNew: true,
      desc: "Synthwave downhill longboarding as a raccoon.", url: "https://rewindgames.itch.io/tanuki-sunset", frameBlocked: true, credit: "Rewind Games" },
    { id: "lolbeans-io", title: "LOLBeans.io", cat: "3D", tint: "#c084fc", popular: true, isNew: true,
      desc: "Fall Guys-style multiplayer obstacle race royale.", url: "https://lolbeans.io/" },
    { id: "stumble-guys-web", title: "Fall Beans", cat: "3D", tint: "#fbbf24", proxied: true, isNew: true,
      desc: "Knockout party obstacle course mayhem.", url: "https://pitoygames.itch.io/fall-beans", frameBlocked: true, credit: "Pitoy Games" },

    /* Racing & Driving */
    { id: "drive-mad", title: "Drive Mad", cat: "Racing", tint: "#f97316", popular: true, isNew: true,
      desc: "Physics monster-truck stunt & bridge-crossing levels.", url: "https://poki.com/en/g/drive-mad" },
    { id: "drift-hunters", title: "Drift Hunters", cat: "Racing", tint: "#ef4444", proxied: true, popular: true, isNew: true,
      desc: "3D drift simulator with tuned JDM & supercars.", url: "https://ilyakaminetsky.itch.io/drift-hunters", frameBlocked: true, credit: "Ilya Kaminetsky" },
    { id: "drift-boss", title: "Drift Boss", cat: "Racing", tint: "#38bdf8", proxied: true, popular: true, isNew: true,
      desc: "One-button endless corner-drifting challenge.", url: "https://www.crazygames.com/game/drift-boss" },
    { id: "moto-x3m", title: "Moto X3M", cat: "Racing", tint: "#facc15", popular: true, isNew: true,
      desc: "High-speed dirt bike stunts, flips & explosive traps.", url: "https://poki.com/en/g/moto-x3m" },
    { id: "eggy-car", title: "Eggy Car", cat: "Racing", tint: "#fde047", isNew: true,
      desc: "Drive over bumpy hills without dropping your egg.", url: "https://www.coolmathgames.com/0-eggy-car" },
    { id: "escape-road", title: "Escape Road 2", cat: "Racing", tint: "#60a5fa", proxied: true, popular: true, isNew: true,
      desc: "Outrun endless police chases across a destructible city.", url: "https://www.crazygames.com/game/escape-road-2" },
    { id: "madalin-stunt-cars-2", title: "Madalin Stunt Cars 2", cat: "Racing", tint: "#fb7185", proxied: true, isNew: true,
      desc: "Open-world 3D supercar stunt playground.", url: "https://www.crazygames.com/game/madalin-stunt-cars-2" },
    { id: "hill-climb-racing", title: "Hill Climb Racing Lite", cat: "Racing", tint: "#ef4444", isNew: true,
      desc: "Physics hill climbing with upgrades & flips.", url: "https://poki.com/en/g/hill-climb-racing-lite" },
    { id: "traffic-rider", title: "Mr Racer", cat: "Racing", tint: "#22d3ee", proxied: true, isNew: true,
      desc: "Weave through highway traffic at 200 mph.", url: "https://www.crazygames.com/game/mr-racer---car-racing" },
    { id: "burnin-rubber-5", title: "Burnin' Rubber 5 XS", cat: "Racing", tint: "#f43f5e", proxied: true, isNew: true,
      desc: "Weaponized arcade combat racing.", url: "https://www.crazygames.com/game/burnin-rubber-5-xs" },
    { id: "racing-limits", title: "Racing Limits", cat: "Racing", tint: "#34d399", proxied: true, isNew: true,
      desc: "Realistic 3D highway & city street racing.", url: "https://www.crazygames.com/game/racing-limits" },

    /* Sports */
    { id: "retro-bowl", title: "Retro Bowl", cat: "Sports", tint: "#22c55e", popular: true, isNew: true,
      desc: "Iconic pixel-art football GM & quarterback simulator.", url: "https://poki.com/en/g/retro-bowl" },
    { id: "retro-bowl-college", title: "Retro Bowl College", cat: "Sports", tint: "#38bdf8", isNew: true,
      desc: "Lead a college football dynasty to the championship.", url: "https://poki.com/en/g/retro-bowl-college" },
    { id: "basketball-stars", title: "Basketball Stars", cat: "Sports", tint: "#f97316", popular: true, isNew: true,
      desc: "1v1 and 2v2 arcade basketball with mega dunks.", url: "https://poki.com/en/g/basketball-stars" },
    { id: "football-bros", title: "Football Bros", cat: "Sports", tint: "#4ade80", proxied: true, isNew: true,
      desc: "Fast multiplayer arcade football by Blue Wizard.", url: "https://footballbros.io/" },
    { id: "baseball-bros", title: "Baseball Bros", cat: "Sports", tint: "#ef4444", proxied: true, isNew: true,
      desc: "Over-the-top multiplayer arcade baseball.", url: "https://baseballbros.io/" },
    { id: "basket-random", title: "Basket Random", cat: "Sports", tint: "#fb923c", proxied: true, isNew: true,
      desc: "Hilarious 1-button ragdoll basketball chaos.", url: "https://www.crazygames.com/game/basket-random" },
    { id: "soccer-random", title: "Soccer Random", cat: "Sports", tint: "#34d399", proxied: true, isNew: true,
      desc: "Two-player physics ragdoll soccer with wild courts.", url: "https://www.crazygames.com/game/soccer-random" },
    { id: "volley-random", title: "Volley Random", cat: "Sports", tint: "#facc15", proxied: true, isNew: true,
      desc: "Wacky physics beach & indoor volleyball.", url: "https://www.crazygames.com/game/volley-random" },
    { id: "boxing-random", title: "Boxing Random", cat: "Sports", tint: "#f43f5e", proxied: true, isNew: true,
      desc: "Unpredictable 1-button physics boxing rounds.", url: "https://www.crazygames.com/game/boxing-random" },
    { id: "8-ball-billiards", title: "8 Ball Billiards Classic", cat: "Sports", tint: "#22d3ee", proxied: true, isNew: true,
      desc: "Clean 8-ball pool vs AI or local 2-player.", url: "https://www.crazygames.com/game/8-ball-billiards-classic" },
    { id: "penalty-shooters-2", title: "Penalty Shooters 2", cat: "Sports", tint: "#4ade80", proxied: true, isNew: true,
      desc: "Score and save penalty kicks across world leagues.", url: "https://www.crazygames.com/game/penalty-shooters-2" },
    { id: "small-world-cup", title: "A Small World Cup", cat: "Sports", tint: "#60a5fa", isNew: true,
      desc: "Slingshot ragdoll soccer tournament.", url: "https://poki.com/en/g/a-small-world-cup" },
    { id: "golf-orbit", title: "Golf Orbit", cat: "Sports", tint: "#a78bfa", proxied: true, isNew: true,
      desc: "Launch golf balls literally into outer space.", url: "https://www.crazygames.com/game/golf-orbit" },

    /* Action, Platformer & Arcade */
    { id: "stickman-hook", title: "Stickman Hook", cat: "Action", tint: "#fbbf24", popular: true, isNew: true,
      desc: "Grapple and swing through acrobatic physics stages.", url: "https://poki.com/en/g/stickman-hook" },
    { id: "ovo", title: "OvO", cat: "Action", tint: "#e2e8f0", popular: true, isNew: true,
      desc: "Ultra-tight speedrun parkour stickman platformer.", url: "https://www.coolmathgames.com/0-ovo" },
    { id: "vex-7", title: "Vex 7", cat: "Action", tint: "#f43f5e", proxied: true, isNew: true,
      desc: "Precision stickman parkour with saws, spikes & grappling.", url: "https://www.coolmathgames.com/0-vex-7" },
    { id: "vex-8", title: "Vex 8", cat: "Action", tint: "#fb7185", proxied: true, isNew: true,
      desc: "Newest Vex chapter with infinite mode & traps.", url: "https://www.y8.com/games/vex_8" },
    { id: "monkey-mart", title: "Monkey Mart", cat: "Arcade", tint: "#f59e0b", popular: true, isNew: true,
      desc: "Build and manage a bustling monkey supermarket.", url: "https://poki.com/en/g/monkey-mart" },
    { id: "bitlife", title: "BitLife", cat: "Arcade", tint: "#ef4444", proxied: true, popular: true, isNew: true,
      desc: "Interactive text-based life simulator.", url: "https://www.y8.com/games/bitlife" },
    { id: "papas-freezeria", title: "Papa's Freezeria", cat: "Arcade", img: "/games/papas-freezeria/papasfreezeria_400x226.jpg", tint: "#38bdf8", popular: true, isNew: true,
      desc: "Mix and top sundaes for picky island customers.", url: "/games/flash/?game=papas-freezeria", credit: "Flipline Studios", creditUrl: "https://www.flipline.com/games/papasfreezeria/" },
    { id: "papas-pizzeria", title: "Papa's Pizzeria", cat: "Arcade", img: "/games/papas-pizzeria/papaspizzeria_400x226.jpg", tint: "#f97316", isNew: true,
      desc: "Bake, slice, and serve custom pizzas on time.", url: "/games/flash/?game=papas-pizzeria", credit: "Flipline Studios", creditUrl: "https://www.flipline.com/games/papaspizzeria/" },
    { id: "papas-burgeria", title: "Papa's Burgeria", cat: "Arcade", tint: "#fbbf24", proxied: true, isNew: true,
      desc: "Grill patties and stack towering custom burgers.", url: "https://www.coolmathgames.com/0-papas-burgeria" },
    { id: "duck-life-4", title: "Duck Life 4", cat: "Arcade", tint: "#fde047", proxied: true, isNew: true,
      desc: "Train your duck in running, swimming & flying races.", url: "https://www.coolmathgames.com/0-duck-life-4" },
    { id: "red-ball-4", title: "Red Ball 4", cat: "Action", tint: "#ef4444", isNew: true,
      desc: "Roll and bounce to stop the evil square minions.", url: "https://poki.com/en/g/red-ball-4" },
    { id: "stick-merge", title: "Stick Merge", cat: "Action", tint: "#f87171", isNew: true,
      desc: "Merge weapons and clear waves of stickman targets.", url: "https://poki.com/en/g/stick-merge" },
    { id: "iron-snout", title: "Iron Snout", cat: "Action", tint: "#fb7185", isNew: true,
      desc: "Fast kung-fu pig fighting waves of wolves.", url: "https://poki.com/en/g/iron-snout" },
    { id: "short-life", title: "Short Life", cat: "Action", tint: "#a78bfa", isNew: true,
      desc: "Hilarious ragdoll obstacle course survival.", url: "https://poki.com/en/g/short-life" },
    { id: "happy-wheels", title: "Happy Wheels", cat: "Action", tint: "#f59e0b", proxied: true, isNew: true,
      desc: "Legendary physics ragdoll obstacle course creator.", url: "https://totaljerkface.com/happy_wheels.tjf" },
    { id: "friday-night-funkin", title: "Friday Night Funkin'", cat: "Arcade", tint: "#ec4899", proxied: true, popular: true, isNew: true,
      desc: "Hit the arrows to the beat in rap battles.", url: "https://www.newgrounds.com/portal/view/770371" },
    { id: "bad-ice-cream", title: "Bad Ice Cream", cat: "Arcade", tint: "#67e8f9", isNew: true,
      desc: "Break and create ice walls to collect fruit.", url: "https://www.nitrome.com/html5-games/badicecream/", frameBlocked: true, credit: "Nitrome" },

    /* .io Multiplayer Arenas */
    { id: "zombs-io", title: "Zombs.io", cat: "Strategy", tint: "#22c55e", isNew: true,
      desc: "Build a base by day, defend against zombie hordes at night.", url: "https://zombs.io/" },
    { id: "mope-io", title: "Mope.io", cat: "Arcade", tint: "#34d399", isNew: true,
      desc: "Evolve up the animal food chain in a live arena.", url: "https://mope.io/" },
    { id: "deeeep-io", title: "Deeeep.io", cat: "Arcade", tint: "#38bdf8", proxied: true, isNew: true,
      desc: "Underwater ocean food-chain survival multiplayer.", url: "https://deeeep.io/" },
    { id: "yohoho-io", title: "YoHoHo.io", cat: "Action", tint: "#f59e0b", isNew: true,
      desc: "Pirate battle royale — slash rivals on a shrinking island.", url: "https://yohoho.io/" },
    { id: "evowars-io", title: "EvoWars.io", cat: "Action", tint: "#f97316", isNew: true,
      desc: "Swing a giant evolving sword in a top-down arena.", url: "https://evowars.io/" },
    { id: "defly-io", title: "Defly.io", cat: "Arcade", tint: "#60a5fa", isNew: true,
      desc: "Fly helicopters, build towers, and capture territory.", url: "https://defly.io/" },
    { id: "lordz-io", title: "Lordz.io", cat: "Strategy", tint: "#fbbf24", isNew: true,
      desc: "Recruit knights, archers & dragons in real-time RTS.", url: "https://lordz.io/" },
    { id: "hordes-io", title: "Hordes.io", cat: "3D", tint: "#a78bfa", isNew: true,
      desc: "3D browser MMORPG with PvP, classes & dungeons.", url: "https://hordes.io/" },
    { id: "flyordie-io", title: "EvoWorld.io", cat: "Arcade", tint: "#67e8f9", isNew: true,
      desc: "Fly, eat, and evolve from a tiny fly to a grim reaper.", url: "https://evoworld.io/" },
    { id: "brutal-io", title: "Brutal.io", cat: "Arcade", tint: "#ec4899", isNew: true,
      desc: "Physics flail-swinging neon multiplayer arena.", url: "https://brutal.io/" },
    { id: "devast-io", title: "Devast.io", cat: "Action", tint: "#f87171", isNew: true,
      desc: "Post-apocalyptic crafting and survival multiplayer.", url: "https://devast.io/" },

    /* Strategy, Idle, Puzzle & Party */
    { id: "kingdom-rush", title: "Kingdom Rush", cat: "Strategy", tint: "#fbbf24", proxied: true, isNew: true,
      desc: "Legendary fantasy tower defense with heroes & spells.", url: "https://www.crazygames.com/game/kingdom-rush" },
    { id: "age-of-war", title: "Age of War", cat: "Strategy", tint: "#f97316", proxied: true, isNew: true,
      desc: "Evolve your army from cavemen to futuristic mechs.", url: "https://www.crazygames.com/game/age-of-war" },
    { id: "stick-war", title: "Stick War", cat: "Strategy", tint: "#94a3b8", proxied: true, isNew: true,
      desc: "Command miners, swordwrath, and archers in battle.", url: "https://www.crazygames.com/game/stick-war" },
    { id: "capybara-clicker", title: "Capybara Clicker", cat: "Idle", tint: "#fb923c", proxied: true, popular: true, isNew: true,
      desc: "Multiply capybaras and unlock crazy outfits & weather.", url: "https://www.crazygames.com/game/capybara-clicker" },
    { id: "dogeminer-2", title: "DogeMiner 2", cat: "Idle", tint: "#facc15", proxied: true, isNew: true,
      desc: "Mine Dogecoin to the moon and beyond.", url: "https://dogeminer2.com/" },
    { id: "idle-breakout", title: "Idle Breakout", cat: "Idle", tint: "#38bdf8", isNew: true,
      desc: "Upgrade plasma, sniper, and poison balls to smash bricks.", url: "https://www.coolmathgames.com/0-idle-breakout" },
    { id: "grindcraft", title: "Grindcraft", cat: "Idle", tint: "#4ade80", proxied: true, isNew: true,
      desc: "Minecraft-inspired resource crafting clicker.", url: "https://www.crazygames.com/game/grindcraft" },
    { id: "evolve-idle", title: "Evolve Idle", cat: "Idle", tint: "#a78bfa", isNew: true,
      desc: "Deep incremental civilization from single cell to galaxy.", url: "https://pmotschmann.github.io/Evolve/" },
    { id: "password-game", title: "The Password Game", cat: "Puzzle", tint: "#f87171", proxied: true, popular: true, isNew: true,
      desc: "Absurdly chaotic password rules by Neal.fun.", url: "https://neal.fun/password-game/" },
    { id: "spend-bill-gates", title: "Spend Bill Gates' Money", cat: "Idle", tint: "#22c55e", proxied: true, isNew: true,
      desc: "Try to spend $100 billion on jets, islands & teams.", url: "https://neal.fun/spend/" },
    { id: "contexto", title: "Contexto", cat: "Puzzle", tint: "#60a5fa", proxied: true, isNew: true,
      desc: "Guess the secret word using AI similarity rankings.", url: "https://contexto.me/" },
    { id: "globle", title: "Globle", cat: "Puzzle", tint: "#34d399", isNew: true,
      desc: "Find the daily mystery country on a 3D spinning globe.", url: "https://globle-game.com/" },
    { id: "timeguessr", title: "TimeGuessr", cat: "Puzzle", tint: "#fbbf24", isNew: true,
      desc: "Guess both the year and location of historical photos.", url: "https://timeguessr.com/" },
    { id: "higher-lower", title: "Higher Lower Game", cat: "Party", tint: "#facc15", proxied: true, isNew: true,
      desc: "Guess which topic gets more monthly Google searches.", url: "https://www.higherlowergame.com/" },
    { id: "akinator", title: "Akinator", cat: "Party", tint: "#38bdf8", proxied: true, isNew: true,
      desc: "The web genie that reads your mind in 20 questions.", url: "https://en.akinator.com/" },
    { id: "make-it-meme", title: "Make It Meme", cat: "Party", tint: "#c084fc", proxied: true, popular: true, isNew: true,
      desc: "Multiplayer caption-the-meme party game with friends.", url: "https://makeitmeme.com/" },
    { id: "jklm-fun", title: "JKLM.fun (BombParty)", cat: "Party", tint: "#f43f5e", popular: true, isNew: true,
      desc: "Fast multiplayer word-bomb party game.", url: "https://jklm.fun/" },
    { id: "quick-draw", title: "Quick, Draw!", cat: "Party", tint: "#fde047", proxied: true, isNew: true,
      desc: "Draw objects in 20 seconds while Google's AI guesses.", url: "https://quickdraw.withgoogle.com/" },
    { id: "slope-3d", title: "Slope", cat: "3D", tint: "#22c55e", popular: true,
      desc: "High-speed neon 3D downhill ball runner.", url: "https://www.y8.com/games/slope" },
    { id: "fireboy-watergirl", title: "Fireboy & Watergirl", cat: "Puzzle", tint: "#fb923c", popular: true,
      desc: "Classic 2-player co-op Forest Temple puzzle platformer.", url: "https://www.coolmathgames.com/0-fireboy-and-water-girl-in-the-forest-temple" }
  ];

  var LS_KEY = "lunar:games";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function loadStore() {
    try {
      var d = JSON.parse(localStorage.getItem(LS_KEY) || "{}");
      return {
        recent: Array.isArray(d.recent) ? d.recent : [],
        favorites: Array.isArray(d.favorites) ? d.favorites : [],
        plays: d.plays || {},
        custom: Array.isArray(d.custom) ? d.custom : [],
        sort: typeof d.sort === "string" ? d.sort : "featured"
      };
    } catch (e) {
      return { recent: [], favorites: [], plays: {}, custom: [], sort: "featured" };
    }
  }
  function saveStore(s) {
    try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch (e) {}
  }

  var store = loadStore();
  var SORTS = ["featured", "popular", "played", "new", "az"];
  if (SORTS.indexOf(store.sort) < 0) store.sort = "featured";
  var state = { q: "", cat: "All", sort: store.sort };

  // Games the nightly checker found broken two nights running (/api/game-health,
  // scripts/game-check.mjs) are left out until they work again. Custom games
  // (added by the visitor) are never hidden.
  var HIDDEN = {};
  function shown(g) { return !HIDDEN[g.id]; }
  function allGames() {
    return store.custom.concat(GAMES.filter(shown));
  }

  /* ---------------- licensed publisher games (GamePix / GameDistribution) ----------------
   * Served by /api/licensed-games when the owner has set a publisher ID.
   * Only the count is fetched up front; the catalog loads the first time
   * someone opens the Licensed chip or searches. They show under "Licensed"
   * and in search results, not in "All". */
  var LICENSED = [];
  var licensedCount = 0;
  var licensedLoad = null;
  var SOURCE_NAMES = { gamepix: "GamePix", gamedistribution: "GameDistribution" };
  function licensedApi(q) {
    var p = "/api/licensed-games" + (q || "");
    return window.LunarBackend ? window.LunarBackend.http(p) : p;
  }
  function ensureLicensed() {
    if (!licensedCount || !window.fetch) return Promise.resolve(false);
    if (!licensedLoad) {
      licensedLoad = fetch(licensedApi(""), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          LICENSED = (d && Array.isArray(d.games) ? d.games : []).filter(function (g) {
            return g && g.id && g.title && /^https:\/\//.test(String(g.url || ""));
          }).map(function (g) { g.licensed = true; g.cat = "Licensed"; return g; });
          licensedCount = LICENSED.length;
          buildChips();
          render();
          return true;
        })
        .catch(function () { licensedLoad = null; return false; });
    }
    return licensedLoad;
  }
  function libraryGames() {
    return allGames().concat(LICENSED.filter(shown));
  }

  /* ---------------- elements ---------------- */
  var view = $("#games-view");
  if (!view) return;
  var grid = $("#games-grid");
  var gridTitle = $("#games-grid-title");
  var recentRow = $("#games-recent");
  var recentWrap = $("#games-recent-wrap");
  var favRow = $("#games-favorites");
  var favWrap = $("#games-favorites-wrap");
  var searchInput = $("#games-search");
  var chipsWrap = $("#games-chips");
  var viewer = $("#game-viewer");
  var frame = $("#game-frame");
  var viewerTitle = $("#game-viewer-title");
  var viewerStatus = $("#game-viewer-status");
  var viewerNewTab = $("#game-viewer-newtab");
  var viewerOfficial = $("#game-viewer-official");
  var viewerCredit = $("#game-viewer-credit");
  var emptyEl = $("#games-empty");
  var addBtn = $("#btn-add-game");
  var customModal = $("#custom-game-modal");
  var customForm = $("#custom-game-form");
  var cgTitle = $("#cg-title");
  var cgUrl = $("#cg-url");
  var cgCat = $("#cg-cat");
  var cgIcon = $("#cg-icon");
  var cgError = $("#cg-error");
  var cgGhHint = $("#cg-gh-hint");
  var cgTitleOpt = $("#cg-title-opt");
  var cgSubmit = $("#cg-submit");
  var cgPacksWrap = $("#cg-packs-wrap");
  var cgPacks = $("#cg-packs");
  var randomBtn = $("#games-random");
  var sortSelect = $("#games-sort");
  var recentClear = $("#games-recent-clear");
  var lastList = [];
  var activeGameUrl = "";
  var openSeq = 0;

  /* ---------------- helpers ---------------- */
  var PACK_TINTS = ["#f87171", "#fb923c", "#fbbf24", "#4ade80", "#34d399", "#22d3ee", "#38bdf8", "#60a5fa", "#818cf8", "#a78bfa", "#c084fc", "#f472b6"];
  function tintForTitle(title) {
    var s = String(title || ""), h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return PACK_TINTS[Math.abs(h) % PACK_TINTS.length];
  }
  function isGitHubRepoUrl(raw) {
    var s = String(raw || "").trim();
    if (!s) return false;
    try {
      var u = new URL(/^https?:\/\//i.test(s) ? s : "https://" + s);
      if (!/^(www\.)?github\.com$/i.test(u.hostname)) return false;
      var segs = u.pathname.split("/").filter(Boolean);
      return segs.length >= 2;
    } catch (e) {
      return false;
    }
  }
  function showToast(msg) {
    msg = brandText(msg);
    if (window.LunarToast) return window.LunarToast(msg); // same timing and tap/swipe to dismiss (app.js)
    var t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._lunarTimer);
    t._lunarTimer = setTimeout(function () { t.classList.remove("show"); }, 4000);
  }
  function fmtPlays(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + "M";
    if (n >= 1000) return (n / 1000).toFixed(1) + "k";
    return String(n || 0);
  }
  function initials(title) {
    var words = String(title || "G").trim().split(/[\s.-]+/).filter(Boolean);
    if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
    return String(title || "G").trim().slice(0, 2).toUpperCase();
  }
  function autoIconForUrl(url) {
    try {
      var u = new URL(url, location.origin);
      if (u.origin === location.origin) return "";
      return "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(u.hostname) + "&sz=128";
    } catch (e) {
      return "";
    }
  }
  function gameById(id) {
    return libraryGames().filter(function (g) { return g.id === id; })[0];
  }
  function isFav(id) { return store.favorites.indexOf(id) >= 0; }
  function toggleFav(id) {
    var i = store.favorites.indexOf(id);
    if (i >= 0) store.favorites.splice(i, 1); else store.favorites.unshift(id);
    saveStore(store);
    // The Favorites chip and its count change with every toggle.
    if (!store.favorites.length && state.cat === "Favorites") state.cat = "All";
    buildChips();
    render();
  }
  function recordPlay(id) {
    store.plays[id] = (store.plays[id] || 0) + 1;
    store.recent = [id].concat(store.recent.filter(function (r) { return r !== id; })).slice(0, 8);
    saveStore(store);
  }
  function normalizeGameUrl(raw) {
    var t = String(raw || "").trim();
    if (!t) return null;
    if (t.charAt(0) === "/") return t;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(t)) t = "https://" + t;
    try {
      var u = new URL(t);
      if (u.protocol !== "https:" && u.protocol !== "http:") return null;
      return u.href;
    } catch (e) {
      return null;
    }
  }
  function removeCustomGame(id) {
    store.custom = store.custom.filter(function (g) { return g.id !== id; });
    store.recent = store.recent.filter(function (r) { return r !== id; });
    store.favorites = store.favorites.filter(function (f) { return f !== id; });
    delete store.plays[id];
    saveStore(store);
    if (state.cat !== "All" && libraryGames().every(function (g) { return g.cat !== state.cat; })) {
      state.cat = "All";
    }
    buildChips();
    render();
  }
  function removePack(packName) {
    var removed = {};
    store.custom = store.custom.filter(function (g) {
      if (g.pack === packName) { removed[g.id] = true; return false; }
      return true;
    });
    store.recent = store.recent.filter(function (r) { return !removed[r]; });
    store.favorites = store.favorites.filter(function (f) { return !removed[f]; });
    Object.keys(removed).forEach(function (id) { delete store.plays[id]; });
    saveStore(store);
    if (state.cat !== "All" && libraryGames().every(function (g) { return g.cat !== state.cat; })) {
      state.cat = "All";
    }
    renderPacks();
    buildChips();
    render();
    showToast("Removed pack " + packName);
  }
  /* ---------------- search + sort ---------------- */
  // Lowercase and strip punctuation/accents so "papas", "papa's" and "Papa’s" all match.
  function norm(s) {
    s = String(s || "").toLowerCase();
    if (s.normalize) s = s.normalize("NFD").replace(/[̀-ͯ]/g, "");
    return s.replace(/[^a-z0-9]+/g, " ").trim();
  }
  function inCat(g, cat) {
    if (cat === "All") return !g.licensed || !!state.q.trim();
    if (cat === "Favorites") return isFav(g.id);
    return g.cat === cat;
  }
  // Every word in the query must appear somewhere; title hits score highest.
  // Returns 0 for no match.
  function searchScore(g, words) {
    var title = norm(g.title);
    var squashed = title.replace(/ /g, "");
    var rest = norm(g.cat + " " + (g.genre || "") + " " + (g.desc || ""));
    var score = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (title === w) score += 100;
      else if (title.indexOf(w) === 0) score += 60;
      else if ((" " + title).indexOf(" " + w) >= 0) score += 40;
      else if (title.indexOf(w) >= 0 || squashed.indexOf(w) >= 0) score += 25;
      else if (rest.indexOf(w) >= 0) score += 8;
      else return 0;
    }
    return score;
  }
  function sortList(list) {
    var order = {};
    libraryGames().forEach(function (g, i) { order[g.id] = i; });
    var plays = function (g) { return store.plays[g.id] || 0; };
    var byOrder = function (a, b) { return order[a.id] - order[b.id]; };
    var cmp = {
      featured: byOrder,
      popular: function (a, b) { return (b.popular ? 1 : 0) - (a.popular ? 1 : 0) || plays(b) - plays(a) || byOrder(a, b); },
      played: function (a, b) { return plays(b) - plays(a) || byOrder(a, b); },
      "new": function (a, b) { return (b.isNew || b.custom ? 1 : 0) - (a.isNew || a.custom ? 1 : 0) || byOrder(a, b); },
      az: function (a, b) { return norm(a.title).localeCompare(norm(b.title)); }
    }[state.sort] || byOrder;
    return list.slice().sort(cmp);
  }
  function filtered() {
    var words = norm(state.q).split(" ").filter(Boolean);
    var list = libraryGames().filter(function (g) { return inCat(g, state.cat); });
    if (!words.length) return sortList(list);
    // With a query, best match first; sort order breaks ties.
    var scored = sortList(list)
      .map(function (g, i) { return { g: g, s: searchScore(g, words), i: i }; })
      .filter(function (x) { return x.s > 0; });
    scored.sort(function (a, b) { return b.s - a.s || a.i - b.i; });
    return scored.map(function (x) { return x.g; });
  }

  /* ---------------- counts ---------------- */
  function updateCounts() {
    var all = allGames();
    var homeCount = $("#games-home-count");
    if (homeCount) homeCount.textContent = all.length + " games" + (licensedCount ? " + " + licensedCount + " licensed" : "");
    var pageCount = $("#games-page-count");
    if (pageCount) pageCount.textContent = all.length + " games from their official sites" + (licensedCount ? " + " + licensedCount + " licensed" : "");
  }
  function setViewerStatus(text) {
    if (!viewerStatus) return;
    if (text) {
      viewerStatus.textContent = text;
      viewerStatus.hidden = false;
    } else {
      viewerStatus.textContent = "";
      viewerStatus.hidden = true;
    }
  }

  /* ---------------- tiles ---------------- */
  function makeTile(g, compact) {
    var plays = (store.plays[g.id] || 0);
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "game-tile" + (compact ? " compact" : "");
    btn.style.setProperty("--tint", g.tint || "#34d399");
    btn.setAttribute("aria-label", "Play " + g.title);
    if (g.desc) btn.setAttribute("title", brandText(g.desc));

    var art = document.createElement("span");
    art.className = "game-art";
    var imgSrc = g.img || (!g.pack && g.url ? autoIconForUrl(g.url) : "");
    if (imgSrc) {
      var img = document.createElement("img");
      img.className = "game-art-img" + (g.proxied ? " icon" : "");
      img.src = imgSrc;
      img.alt = "";
      img.loading = "lazy";
      img.decoding = "async";
      img.addEventListener("error", function () {
        img.remove();
        art.textContent = initials(g.title);
      });
      art.appendChild(img);
    } else {
      art.textContent = initials(g.title);
    }

    var body = document.createElement("span");
    body.className = "game-body";
    var title = document.createElement("span");
    title.className = "game-title";
    title.textContent = g.title;
    var meta = document.createElement("span");
    meta.className = "game-meta";
    meta.textContent = (plays > 0 ? fmtPlays(plays) + " plays · " : "") +
      (g.licensed ? (g.genre ? g.genre + " · " : "") + (SOURCE_NAMES[g.source] || "Licensed") : g.cat);
    body.append(title, meta);

    btn.append(art, body);

    if (!compact && (g.custom || g.popular || g.isNew || g.licensed)) {
      var badge = document.createElement("span");
      if (g.licensed) {
        badge.className = "game-badge licensed";
        badge.textContent = "LICENSED";
      } else if (g.custom) {
        badge.className = "game-badge custom";
        badge.textContent = "CUSTOM";
      } else if (g.popular) {
        badge.className = "game-badge";
        badge.textContent = "POPULAR";
      } else {
        badge.className = "game-badge new";
        badge.textContent = "NEW";
      }
      btn.appendChild(badge);
    }

    if (g.custom && !compact) {
      var del = document.createElement("span");
      del.className = "game-del";
      del.textContent = "×";
      del.setAttribute("role", "button");
      del.setAttribute("aria-label", "Remove " + g.title);
      del.setAttribute("title", "Remove custom game");
      del.addEventListener("click", function (e) {
        e.stopPropagation();
        removeCustomGame(g.id);
      });
      btn.appendChild(del);
    }

    var fav = document.createElement("span");
    fav.className = "game-fav" + (isFav(g.id) ? " on" : "");
    fav.textContent = isFav(g.id) ? "★" : "☆";
    fav.setAttribute("role", "button");
    fav.setAttribute("aria-label", isFav(g.id) ? "Remove from favorites" : "Add to favorites");
    fav.setAttribute("title", isFav(g.id) ? "Remove from favorites" : "Add to favorites");
    fav.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleFav(g.id);
    });
    btn.appendChild(fav);

    btn.addEventListener("click", function () { openGame(g); });
    return btn;
  }

  function renderRow(container, wrap, ids) {
    container.textContent = "";
    var games = ids.map(gameById).filter(Boolean);
    wrap.hidden = games.length === 0;
    games.forEach(function (g) { container.appendChild(makeTile(g, true)); });
  }

  function render() {
    renderRow(recentRow, recentWrap, store.recent);
    renderRow(favRow, favWrap, store.favorites);

    var list = filtered();
    lastList = list;
    if (gridTitle) {
      var label = state.q.trim() ? "Results for “" + state.q.trim() + "”" : state.cat === "All" ? "All games" : state.cat;
      gridTitle.textContent = label + " · " + list.length;
    }
    emptyEl.hidden = list.length !== 0;
    if (randomBtn) randomBtn.disabled = list.length === 0;
    var FEED_EVERY = 16;
    var ads = window.LunarAds;
    var canFeed = ads && ads.isActive() && typeof ads.createSlot === "function";
    var seq = ++renderSeq;
    var shown = 0;
    var batchSize = list.some(function (g) { return g.licensed; }) ? TILE_BATCH : list.length;
    // Tiles go in batches as you scroll, so big lists (the licensed catalog)
    // don't build hundreds of tiles at once.
    function addBatch() {
      if (seq !== renderSeq) return;
      var frag = document.createDocumentFragment();
      var end = Math.min(list.length, shown + batchSize);
      for (var i = shown; i < end; i++) {
        frag.appendChild(makeTile(list[i], false));
        if (canFeed && (i + 1) % FEED_EVERY === 0 && i + 1 < list.length) {
          var slot = ads.createSlot("gamesFeed", "ad-slot ad-slot-feed");
          if (slot) frag.appendChild(slot);
        }
      }
      shown = end;
      if (moreSentinel.parentNode) moreSentinel.parentNode.removeChild(moreSentinel);
      grid.appendChild(frag);
      if (shown < list.length) grid.appendChild(moreSentinel);
      if (canFeed) ads.scan(grid);
      // The observer only fires when the marker comes INTO view. If it's still
      // in view after this batch (fast scrolling, a slow device), nothing would
      // load the next one: check once the batch is laid out.
      if (shown < list.length) requestAnimationFrame(function () {
        if (seq !== renderSeq || !moreSentinel.parentNode) return;
        if (moreSentinel.getBoundingClientRect().top < window.innerHeight + 800) addBatch();
      });
    }
    grid.textContent = "";
    addBatch();
    loadMore = addBatch;
    updateCounts();
  }
  // Only lists with licensed games (hundreds of tiles) load in batches; the
  // built-in library still draws in one go.
  var TILE_BATCH = 96;
  var renderSeq = 0;
  var loadMore = function () {};
  var moreSentinel = document.createElement("div");
  moreSentinel.className = "games-more";
  moreSentinel.setAttribute("aria-hidden", "true");
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) loadMore();
    }, { rootMargin: "800px 0px" }).observe(moreSentinel);
  } else {
    TILE_BATCH = 100000; // old browsers: render everything
  }

  /* ---------------- viewer ---------------- */
  function focusGameFrame() {
    if (viewer.hidden) return;
    try {
      frame.focus();
      if (frame.contentWindow) frame.contentWindow.focus();
    } catch (e) {}
  }

  // The game viewer must never end up showing Lunar itself (e.g. a game or
  // an error page navigating to "/"): blank it instead of nesting the site.
  function blockNestedGame() {
    frame.src = "about:blank";
    setViewerStatus("stopped");
    showToast("That game tried to open Lunar inside itself — stopped.");
  }
  function gameFrameIsLunar() {
    try {
      var w = frame.contentWindow;
      if (w.LUNAR_APP || w.LUNAR_NESTED) return true;
      var loc = w.location;
      return loc.origin === location.origin && (loc.pathname === "/" || loc.pathname === "/index.html");
    } catch (e) { return false; } // a cross-origin frame isn't Lunar
  }
  frame.addEventListener("load", function () {
    if (viewer.hidden || !frame.src || frame.src === "about:blank") return;
    if (gameFrameIsLunar()) { blockNestedGame(); return; }
    focusGameFrame();
    try {
      var cw = frame.contentWindow;
      if (cw) {
        cw.addEventListener("mousedown", focusGameFrame, true);
        cw.addEventListener("pointerdown", focusGameFrame, true);
      }
    } catch (e) {}
  });

  document.addEventListener("fullscreenchange", function () {
    if (!viewer.hidden) focusGameFrame();
  });

  function enterGameFullscreen() {
    if (document.fullscreenElement || document.webkitFullscreenElement) return;
    var target = viewer;
    var req = target && (target.requestFullscreen || target.webkitRequestFullscreen);
    if (!req) return;
    try {
      var p = req.call(target);
      if (p && p.then) p.then(focusGameFrame).catch(function () {});
    } catch (e) {}
  }

  var openGameRef = null; // the game in the viewer, for cloud saves
  async function openGame(g, opts) {
    // Switching straight to another game: save the one that was open first.
    if (openGameRef && openGameRef !== g && window.LunarSync && window.LunarSync.afterGame) window.LunarSync.afterGame(openGameRef);
    openGameRef = g;
    returnTo = (opts && opts.returnTo) || "";
    var backBtn = document.getElementById("game-viewer-close");
    if (backBtn) backBtn.setAttribute("aria-label", returnTo === "apps" ? "Back to Apps" : "Back to games");
    // Apps (e.g. Linux) reuse this viewer but shouldn't show up in Recently played.
    if (!(opts && opts.noRecord)) recordPlay(g.id);
    if (window.LunarStats) window.LunarStats.event("game", g.id);
    var seq = ++openSeq;
    viewerTitle.textContent = g.title;
    viewer.hidden = false;
    document.body.classList.add("viewing");
    // Licensed games run their publisher's own ads; Lunar adds none around them.
    viewer.classList.toggle("licensed", !!g.licensed);
    if (!g.licensed && window.LunarAds && window.LunarAds.refresh) window.LunarAds.refresh(viewer);
    showCredit(g);
    enterGameFullscreen();
    focusGameFrame();

    hideBlocked();
    // Cloud saves (sync.js): bring this game's save from the account before it
    // starts, or ask "this device vs cloud" when both changed. Never blocks for
    // more than a few seconds.
    if (window.LunarSync && window.LunarSync.beforeGame) {
      frame.src = "about:blank";
      setViewerStatus("checking cloud save…");
      try { await window.LunarSync.beforeGame(g); } catch (e) {}
      if (seq !== openSeq || viewer.hidden) return;
    }
    // Optional pre-game video ad (AdinPlay, ads-adinplay.js): only here, before
    // the game loads, never over a running one. Resolves at once when off.
    if (!(opts && opts.noRecord) && window.LunarAds && window.LunarAds.beforeGame) {
      frame.src = "about:blank";
      try { await window.LunarAds.beforeGame(viewer, g); } catch (e) {}
      if (seq !== openSeq || viewer.hidden) return;
    }
    // Lunar's own pages (the emulator, Linux) load as they are. Every other
    // game — catalog, licensed and the visitor's own — runs through the proxy;
    // there is no direct mode. If the proxy can't load it, the visitor gets
    // the "can't open here" card (Open in new tab), never a direct frame.
    var isLocal = typeof g.url === "string" && g.url.charAt(0) === "/";
    if (isLocal) {
      activeGameUrl = g.url;
      setViewerStatus("built-in");
      watchBuiltInFrame(g, opts, seq);
      frame.src = g.url;
      return;
    }

    activeGameUrl = g.url;
    frame.src = "about:blank";
    setViewerStatus("connecting via proxy…");
    try {
      if (!window.LunarProxy) throw new Error("Proxy engine unavailable");
      await window.LunarProxy.ensureReady();
      if (seq !== openSeq || viewer.hidden) return;
      var target = window.LunarProxy.encode(g.url);
      activeGameUrl = target;
      var engineName = "scramjet";
      setViewerStatus("proxy · " + engineName + (g.licensed ? " · via " + (SOURCE_NAMES[g.source] || "publisher") : ""));
      watchProxiedFrame(g, seq);
      frame.src = target;
    } catch (e) {
      if (seq !== openSeq || viewer.hidden) return;
      console.warn("[lunar] proxied game failed:", e);
      showBlocked(g, "The proxy couldn't start right now.");
    }
  }



  /* Selene's own pages (Minecraft, Linux, the Emulator) are the only pages
   * loaded from Selene's server after it starts, so when something in front
   * of Selene stops letting this visitor through (the gateway's session ran
   * out), they're where it shows: a 404 "Page not found" in the viewer. Spot
   * that (page-safety.js), reload Selene once to renew the session and reopen
   * the page; if it just did that, say so instead of looping. */
  var REOPEN_KEY = "selene:reopen-builtin";
  var BUILTIN_RELOAD_KEY = "selene:builtin-reload";
  function frameStatus() {
    try {
      var nav = frame.contentWindow.performance.getEntriesByType("navigation")[0];
      return nav && typeof nav.responseStatus === "number" ? nav.responseStatus : 0;
    } catch (e) { return 0; }
  }
  function probeSelene() {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var t = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, 5000);
    return fetch("/version.json?fresh=" + Date.now(), { cache: "no-store", credentials: "same-origin", redirect: "manual", signal: ctl ? ctl.signal : undefined })
      .then(function (r) {
        var json = /json/i.test((r.headers && r.headers.get("content-type")) || "");
        return { ok: r.ok, json: json };
      })
      .catch(function () { return null; })
      .finally(function () { clearTimeout(t); });
  }
  function watchBuiltInFrame(g, opts, seq) {
    var S = window.SelenePageSafety;
    if (!S) return;
    function onLoad() {
      frame.removeEventListener("load", onLoad);
      if (seq !== openSeq || viewer.hidden) return;
      if (!S.builtInFailed(frameStatus())) return;
      probeSelene().then(function (probe) {
        if (seq !== openSeq || viewer.hidden) return;
        var kind = S.classifyFailure(probe);
        var last = 0;
        try { last = Number(sessionStorage.getItem(BUILTIN_RELOAD_KEY)) || 0; } catch (e) {}
        var plan = S.reloadPlan(kind, last, Date.now());
        if (window.LunarStats && window.LunarStats.report) window.LunarStats.report("error", { where: "page", msg: "built-in page came back wrong: " + kind + " → " + plan });
        if (plan === "reload") {
          try {
            var rec = S.reopenRecord(g, opts, Date.now());
            if (rec) sessionStorage.setItem(REOPEN_KEY, JSON.stringify(rec));
            sessionStorage.setItem(BUILTIN_RELOAD_KEY, String(Date.now()));
          } catch (e) {}
          frame.src = "about:blank";
          setViewerStatus("reconnecting to " + brandName() + "…");
          setTimeout(function () { location.reload(); }, 300);
          return;
        }
        frame.src = "about:blank";
        setViewerStatus(kind === "missing" ? "not found" : "couldn't load");
        showToast(kind === "missing" ? "That page isn't on " + brandName() + " any more."
          : kind === "offline" ? brandName() + " couldn't be reached. Check your connection and try again."
          : "Something on this network answered instead of " + brandName() + ". Reload the page; if it keeps happening, a web filter is probably blocking it here.");
      });
    }
    frame.addEventListener("load", onLoad);
  }
  function brandName() {
    return (window.LUNAR_BRAND && window.LUNAR_BRAND.name) || "Selene";
  }
  // After that reload: open the page again (only a built-in path, only if fresh).
  function reopenAfterReload() {
    var S = window.SelenePageSafety, raw = null;
    if (!S) return;
    try { raw = sessionStorage.getItem(REOPEN_KEY); sessionStorage.removeItem(REOPEN_KEY); } catch (e) {}
    var r = raw && S.readReopen(raw, Date.now());
    if (r) setTimeout(function () { openGame(r.game, r.opts); }, 0);
  }

  /* After a proxied game loads, look for the proxy's own error page (same
   * origin, so readable) and replace it with the friendly card. */
  function watchProxiedFrame(g, seq) {
    // Every load while this game is open (a game can navigate and fail later).
    function onLoad() {
      if (seq !== openSeq) { frame.removeEventListener("load", onLoad); return; }
      if (!frame.src || frame.src === "about:blank") return;
      var bad = false;
      try {
        var d = frame.contentDocument;
        var txt = d && d.body ? (d.body.innerText || "") : "";
        bad = /^\s*Internal Service Worker Error/.test(txt) || !!(d && d.getElementById("uvVersion") && d.getElementById("errorTrace"));
      } catch (e) {}
      if (bad) { frame.removeEventListener("load", onLoad); showBlocked(g, "The proxy couldn't load this game right now."); }
    }
    frame.addEventListener("load", onLoad);
    // The proxy on its own origin (proxy-remote.js): the viewer says when the
    // proxy showed its error page, since this page can't look inside.
    function onViewer(e) {
      if (seq !== openSeq) { frame.removeEventListener("selene:viewer", onViewer); return; }
      var d = e.detail || {};
      if ((d.ev === "load" && d.error) || d.ev === "start-error") {
        frame.removeEventListener("selene:viewer", onViewer);
        showBlocked(g, "The proxy couldn't load this game right now.");
      }
    }
    frame.addEventListener("selene:viewer", onViewer);
  }

  /* Credit and the official page (docs/game-sources-2026-12.md):
   * - credit: who made it, linked to the original (creditUrl, else the game's
   *   own page). Shown under the game.
   * - frameBlocked: the official page refuses to be shown inside other pages
   *   (itch.io, Nitrome, Armor Games…). It still plays through the proxy, and
   *   "Official site" opens the developer's own page in a new tab. */
  function officialUrl(g) {
    var u = g.creditUrl || g.url;
    return /^https:\/\//.test(u || "") ? u : "";
  }
  function showCredit(g) {
    var href = officialUrl(g);
    if (viewerOfficial) {
      viewerOfficial.hidden = !(g.frameBlocked && /^https:\/\//.test(g.url || ""));
      if (!viewerOfficial.hidden) viewerOfficial.href = g.url;
    }
    if (!viewerCredit) return;
    viewerCredit.textContent = "";
    // Selene's own game pages (the Flash player) show their credit themselves.
    var local = typeof g.url === "string" && g.url.charAt(0) === "/";
    viewerCredit.hidden = !g.credit || local;
    if (viewerCredit.hidden) return;
    var by = /\bby\b/i.test(g.credit) ? "" : g.title + " by ";
    viewerCredit.appendChild(document.createTextNode(by));
    if (href) {
      var a = document.createElement("a");
      a.href = href; a.target = "_blank"; a.rel = "noopener noreferrer";
      a.textContent = g.credit;
      viewerCredit.appendChild(a);
    } else {
      viewerCredit.appendChild(document.createTextNode(g.credit));
    }
  }

  /* The "can't show it here" card: open in a new tab, or try another relay. */
  var blockedCard = null;
  function hideBlocked() { if (blockedCard) blockedCard.hidden = true; }
  function showBlocked(g, why) {
    frame.src = "about:blank";
    setViewerStatus("");
    if (!blockedCard) {
      blockedCard = document.createElement("div");
      blockedCard.className = "game-blocked";
      blockedCard.setAttribute("role", "status");
      blockedCard.innerHTML = '<div class="game-blocked-card"><b class="game-blocked-title">This game can\u2019t open here</b><p class="game-blocked-why"></p><div class="game-blocked-actions"><button type="button" class="primary-btn game-blocked-newtab">Open in new tab</button><button type="button" class="ghost-btn game-blocked-retry">Try another relay</button></div></div>';
      frame.parentNode.appendChild(blockedCard);
    }
    blockedCard.querySelector(".game-blocked-why").textContent = why;
    blockedCard.querySelector(".game-blocked-newtab").onclick = function () { window.open(g.url, "_blank", "noopener"); };
    var retry = blockedCard.querySelector(".game-blocked-retry");
    retry.hidden = !(window.LunarProxy && window.LunarProxy.failover);
    retry.onclick = function () {
      retry.disabled = true;
      Promise.resolve(window.LunarProxy.failover()).catch(function () {}).then(function () {
        retry.disabled = false;
        openGame(g, { noRecord: true });
      });
    };
    blockedCard.hidden = false;
  }
  // Where the viewer goes back to: Linux and the Emulator are opened from Apps,
  // so Back (the viewer's button or Escape) returns there, not Home.
  var returnTo = "";
  function closeGame(how) {
    var back = !(how && how.noReturn) ? returnTo : "";
    returnTo = "";
    // Clicks made during the close mustn't land on the games grid behind (app.js).
    if (window.LunarExitShield) window.LunarExitShield.arm();
    openSeq++;
    if (document.fullscreenElement) {
      try { document.exitFullscreen().catch(function () {}); } catch (e) {}
    } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
      try { document.webkitExitFullscreen(); } catch (e) {}
    }
    viewer.hidden = true;
    viewer.classList.remove("licensed");
    if (viewerOfficial) viewerOfficial.hidden = true;
    if (viewerCredit) viewerCredit.hidden = true;
    hideBlocked();
    frame.src = "about:blank";
    // Upload this game's save if it changed (sync.js waits for the game to unload).
    if (window.LunarSync && window.LunarSync.afterGame && openGameRef) window.LunarSync.afterGame(openGameRef);
    openGameRef = null;
    activeGameUrl = "";
    setViewerStatus("");
    document.body.classList.remove("viewing");
    render(); // refresh play counts / recents
    if (back && window.LunarViews) window.LunarViews.open(back);
  }

  /* ---------------- custom game modal ---------------- */
  function showCgError(msg) {
    if (!cgError) return;
    if (msg) {
      cgError.textContent = msg;
      cgError.hidden = false;
    } else {
      cgError.textContent = "";
      cgError.hidden = true;
    }
  }
  function updateGhMode() {
    var gh = isGitHubRepoUrl(cgUrl && cgUrl.value);
    if (cgGhHint) cgGhHint.hidden = !gh;
    if (cgTitleOpt) cgTitleOpt.hidden = !gh;
    if (cgSubmit && !cgSubmit.disabled) {
      cgSubmit.textContent = gh ? "Import Games from GitHub" : "Save Game";
    }
  }
  function renderPacks() {
    if (!cgPacksWrap || !cgPacks) return;
    var counts = {};
    store.custom.forEach(function (g) {
      if (g.pack) counts[g.pack] = (counts[g.pack] || 0) + 1;
    });
    var names = Object.keys(counts);
    cgPacks.textContent = "";
    cgPacksWrap.hidden = names.length === 0;
    names.forEach(function (name) {
      var row = document.createElement("div");
      row.className = "cg-pack-row";
      var info = document.createElement("span");
      var b = document.createElement("b");
      b.textContent = name;
      var sm = document.createElement("small");
      sm.textContent = "(" + counts[name] + ")";
      info.append(b, sm);
      var del = document.createElement("button");
      del.type = "button";
      del.className = "cg-pack-del";
      del.textContent = "Remove";
      del.addEventListener("click", function () { removePack(name); });
      row.append(info, del);
      cgPacks.appendChild(row);
    });
  }
  if (addBtn && customModal && customForm) {
    addBtn.addEventListener("click", function () {
      customForm.reset();
      showCgError("");
      updateGhMode();
      renderPacks();
      customModal.hidden = false;
      setTimeout(function () { if (cgUrl) cgUrl.focus(); }, 40);
    });

    if (cgUrl) {
      cgUrl.addEventListener("input", function () {
        showCgError("");
        updateGhMode();
      });
    }

    customForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      showCgError("");
      var rawUrl = (cgUrl && cgUrl.value || "").trim();
      var cat = (cgCat && cgCat.value) || "Custom";
      var proxied = true; // every game runs through the proxy
      var rawIcon = (cgIcon && cgIcon.value || "").trim();
      var iconUrl = rawIcon ? normalizeGameUrl(rawIcon) : "";
      if (rawIcon && !iconUrl) { showCgError("Icon URL must be a valid http(s):// URL or /path."); cgIcon.focus(); return; }

      if (isGitHubRepoUrl(rawUrl)) {
        if (cgSubmit) { cgSubmit.disabled = true; cgSubmit.textContent = "Importing from GitHub…"; }
        try {
          var ghUrl = "/api/github-import?url=" + encodeURIComponent(rawUrl);
          var resp = await fetch(window.LunarBackend ? window.LunarBackend.http(ghUrl) : ghUrl, { cache: "no-store" });
          var data = await resp.json().catch(function () { return {}; });
          if (!resp.ok) throw new Error(data.error || ("Import failed (HTTP " + resp.status + ")"));
          var found = Array.isArray(data.games) ? data.games : [];
          if (!found.length) throw new Error("No playable game folders or HTML files were found in that repository.");

          var existingUrls = {};
          allGames().forEach(function (g) { if (g.url) existingUrls[g.url] = true; });
          var baseStamp = Date.now().toString(36);
          var added = 0;
          var batch = [];
          for (var i = 0; i < found.length; i++) {
            var item = found[i];
            if (!item || !item.url || existingUrls[item.url]) continue;
            existingUrls[item.url] = true;
            var itemTitle = String(item.title || "Game").trim().slice(0, 40);
            batch.push({
              id: "gh-" + baseStamp + "-" + i,
              title: itemTitle,
              cat: cat,
              img: iconUrl || "",
              tint: tintForTitle(itemTitle),
              desc: data.pack + " · " + item.url,
              url: item.url,
              proxied: proxied,
              custom: true,
              pack: data.pack
            });
            added++;
          }
          if (added === 0) throw new Error("All games from " + data.pack + " are already in your library.");
          store.custom = batch.concat(store.custom);
          saveStore(store);
          customModal.hidden = true;
          buildChips();
          render();
          showToast("Imported " + added + (added === 1 ? " game" : " games") + " from " + data.pack);
        } catch (err) {
          showCgError(err && err.message ? err.message : "Could not import from GitHub.");
        } finally {
          if (cgSubmit) { cgSubmit.disabled = false; updateGhMode(); }
        }
        return;
      }

      var title = (cgTitle.value || "").trim().slice(0, 40);
      var url = normalizeGameUrl(rawUrl);
      if (!url) { showCgError("Enter a valid http(s):// URL, /path, or GitHub repo link."); cgUrl.focus(); return; }
      if (!title) { showCgError("Enter a title for your game."); cgTitle.focus(); return; }

      var entry = {
        id: "custom-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6),
        title: title,
        cat: cat,
        img: iconUrl || autoIconForUrl(url),
        tint: tintForTitle(title),
        desc: url,
        url: url,
        proxied: proxied,
        custom: true
      };
      store.custom.unshift(entry);
      saveStore(store);
      customModal.hidden = true;
      buildChips();
      render();
      showToast("Added " + title);
    });
  }

  /* ---------------- events ---------------- */
  $("#game-viewer-close").addEventListener("click", function () { closeGame(); });
  if (viewerNewTab) {
    viewerNewTab.addEventListener("click", function () {
      if (activeGameUrl) window.open(activeGameUrl, "_blank", "noopener");
    });
  }
  $("#game-viewer-fullscreen").addEventListener("click", function () {
    if (document.fullscreenElement) { document.exitFullscreen(); focusGameFrame(); return; }
    var target = viewer;
    if (target.requestFullscreen) target.requestFullscreen().then(focusGameFrame).catch(function () {});
  });
  $("#games-close").addEventListener("click", function () { closeView(view); });

  var searchTimer = 0;
  searchInput.addEventListener("input", function () {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.q = searchInput.value;
      render();
      if (state.q.trim()) ensureLicensed();
    }, 60);
  });
  searchInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      // Enter plays the top result.
      e.preventDefault();
      clearTimeout(searchTimer);
      state.q = searchInput.value;
      render();
      if (lastList.length) openGame(lastList[0]);
    } else if (e.key === "Escape" && searchInput.value) {
      // First Esc clears the search; the next one closes the page as before.
      e.preventDefault();
      e.stopPropagation();
      searchInput.value = "";
      state.q = "";
      render();
    }
  });

  // "/" jumps to the games search while the games page is open.
  // Capture phase so it runs before app.js's home-search shortcut.
  window.addEventListener("keydown", function (e) {
    if (e.key !== "/" || view.hidden || !viewer.hidden) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    searchInput.focus();
    searchInput.select();
  }, true);

  if (sortSelect) {
    sortSelect.value = state.sort;
    sortSelect.addEventListener("change", function () {
      state.sort = sortSelect.value;
      store.sort = state.sort;
      saveStore(store);
      render();
    });
  }

  if (randomBtn) {
    randomBtn.addEventListener("click", function () {
      if (!lastList.length) return;
      // Avoid repeating the game you just played when there's a choice.
      var pool = lastList.length > 1 ? lastList.filter(function (g) { return g.id !== store.recent[0]; }) : lastList;
      openGame(pool[Math.floor(Math.random() * pool.length)]);
    });
  }

  if (recentClear) {
    recentClear.addEventListener("click", function () {
      store.recent = [];
      saveStore(store);
      render();
    });
  }

  function buildChips() {
    var all = allGames();
    var counts = {};
    all.forEach(function (g) { counts[g.cat] = (counts[g.cat] || 0) + 1; });
    var cats = ["All"];
    if (store.favorites.some(function (id) { return gameById(id); })) cats.push("Favorites");
    Object.keys(counts).forEach(function (c) { cats.push(c); });
    if (licensedCount) cats.push("Licensed");
    if (cats.indexOf(state.cat) < 0) state.cat = "All";
    chipsWrap.textContent = "";
    cats.forEach(function (cat) {
      var n = cat === "Licensed" ? licensedCount : all.filter(function (g) { return inCat(g, cat); }).length;
      var chip = document.createElement("button");
      chip.type = "button";
      chip.className = "chip" + (cat === state.cat ? " active" : "") + (cat === "Favorites" ? " chip-fav" : "");
      chip.dataset.cat = cat;
      chip.setAttribute("aria-pressed", cat === state.cat ? "true" : "false");
      chip.textContent = (cat === "Favorites" ? "★ " : "") + cat;
      var num = document.createElement("span");
      num.className = "chip-count";
      num.textContent = n;
      chip.appendChild(num);
      chip.addEventListener("click", function () {
        state.cat = cat;
        $$(".chip", chipsWrap).forEach(function (c) {
          c.classList.toggle("active", c === chip);
          c.setAttribute("aria-pressed", c === chip ? "true" : "false");
        });
        render();
        if (cat === "Licensed") ensureLicensed();
      });
      chipsWrap.appendChild(chip);
    });
  }
  buildChips();

  if (window.fetch) {
    fetch(window.LunarBackend ? window.LunarBackend.http("/api/game-health") : "/api/game-health")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d) return;
        if (!Array.isArray(d.hidden) || !d.hidden.length) return;
        d.hidden.forEach(function (id) { HIDDEN[id] = true; });
        buildChips();
        render();
      })
      .catch(function () {});
    // Licensed catalog: just the count for now (adds the chip if it's on).
    fetch(licensedApi("?meta=1"), { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.count) return;
        licensedCount = d.count;
        buildChips();
        // Recently played / favorites may hold licensed games: load them in.
        if (store.recent.concat(store.favorites).some(function (id) { return /^(gpx|gd)-/.test(id); })) ensureLicensed();
      })
      .catch(function () {});
  }

  /* ---------------- view switching (shared with app.js) ---------------- */
  var views = [view, $("#apps-view")];
  function closeView(v) {
    if (v) v.hidden = true;
    document.body.classList.remove("viewing");
  }
  window.LunarViews = {
    open: function (name) {
      views.forEach(function (v) { if (v) v.hidden = true; });
      var target = name === "games" ? view : name === "apps" ? $("#apps-view") : null;
      if (target) {
        target.hidden = false;
        document.body.classList.add("viewing");
        var input = $("input", target);
        if (input) setTimeout(function () { input.focus(); }, 60);
      }
    },
    closeAll: function () {
      views.forEach(closeView);
      if (viewer && !viewer.hidden) closeGame({ noReturn: true });
    },
    anyOpen: function () {
      return views.some(function (v) { return v && !v.hidden; }) || (viewer && !viewer.hidden);
    }
  };

  /* expose openGame so app.js can deep-link if ever needed */
  window.LunarGames = {
    open: openGame,
    openById: function (id) { var g = gameById(id); if (g) openGame(g); },
    // Ids of the games the library can show right now (hidden ones left out).
    ids: function () { return libraryGames().map(function (g) { return g.id; }); },
    // A nested copy of Lunar stopped itself inside the game viewer.
    blockNested: function (win) { try { if (frame.contentWindow === win) blockNestedGame(); } catch (e) {} },
    close: function () { closeGame(); },
    isOpen: function () { return !!(viewer && !viewer.hidden); },
  };

  /* homepage featured games cards */
  $$("[data-launch-game]").forEach(function (card) {
    card.addEventListener("click", function () {
      var g = gameById(card.getAttribute("data-launch-game"));
      if (g) openGame(g);
    });
  });
  var browseAllBtn = $("#home-browse-all");
  if (browseAllBtn) {
    browseAllBtn.addEventListener("click", function () {
      if (window.LunarViews && window.LunarViews.open) window.LunarViews.open("games");
    });
  }

  render();
  reopenAfterReload();
  // Ads switch on after an async server check; redraw once so in-feed slots appear.
  window.addEventListener("lunar:ads-ready", function () { render(); });
})();
