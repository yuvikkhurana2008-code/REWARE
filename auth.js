const byId = id => document.getElementById(id);

const authForm = byId("auth-form");
const accountScreen = byId("account-screen");
const accountEmail = byId("account-email");
const piecesList = byId("pieces");
const message = byId("message");

let client;
let creatingAccount = false;
let userId = null;
let sessionVersion = 0;
let loadVersion = 0;
let wardrobe = [];
let savedLooks = [];

// Private wardrobe form
const pieceForm = document.createElement("form");
pieceForm.className = "panel";
pieceForm.innerHTML = `
  <h3>Add a piece</h3>

  <label for="piece-name">Clothing name</label>
  <input id="piece-name" placeholder="e.g. Beige crewneck" required>

  <label for="piece-category">Category</label>
  <select id="piece-category" required>
    <option value="">Choose a category</option>
    <option value="top">Top</option>
    <option value="bottom">Bottom</option>
    <option value="layer">Layer</option>
    <option value="shoes">Shoes</option>
  </select>

  <label for="piece-colour">Colour (optional)</label>
  <input id="piece-colour" placeholder="e.g. Beige">

  <label for="piece-photo">Photo (optional, max 500 KB)</label>
  <input id="piece-photo" type="file" accept="image/jpeg,image/png,image/webp">

  <button type="submit">Save to my wardrobe</button>
`;
accountEmail.after(pieceForm);

// index.html moves these controls into their dashboard tabs.
const stylist = document.createElement("section");
stylist.hidden = true;
stylist.className = "stylist";
stylist.innerHTML = `
  <h2>Outfit ideas</h2>

  <form id="outfit-form">
    <label>Occasion
      <select id="occasion">
        <option value="college">College</option>
        <option value="casual">Casual outing</option>
        <option value="presentation">Presentation</option>
      </select>
    </label>

    <label>Weather
      <select id="weather">
        <option value="mild">Pleasant</option>
        <option value="cold">Cold</option>
        <option value="warm">Warm</option>
      </select>
    </label>

    <button type="submit">Suggest outfits</button>
  </form>

  <p id="outfit-status" role="status"></p>
  <div id="suggestions" class="look-grid"></div>

  <h2>Saved looks</h2>
  <div id="saved-looks" class="look-grid"></div>
`;
message.after(stylist);

const styles = document.createElement("style");
styles.textContent = `
  .stylist { margin-top: 36px; border-top: 1px solid var(--line); }
  .stylist h2 { margin: 26px 0 14px; font-size: 32px; }

  #outfit-form {
    display: flex;
    flex-wrap: wrap;
    align-items: end;
    gap: 12px;
    padding: 16px;
    border-radius: 12px;
    background: var(--sage);
  }

  #outfit-form label { flex: 1 1 150px; margin: 0; }
  #outfit-form select { margin-top: 4px; }
  #outfit-form button { margin: 0; }
  #outfit-status:not(:empty) { margin-top: 12px; }

  .look-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 245px), 1fr));
    gap: 14px;
    margin-top: 12px;
  }

  .look-card {
    display: grid;
    align-content: start;
    gap: 12px;
    padding: 16px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 12px;
  }

  .look-card h3 { font-size: 22px; overflow-wrap: anywhere; }

  .look-pieces {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  .look-pieces figure {
    margin: 0;
    padding: 8px;
    border-radius: 6px;
    background: var(--sage);
    overflow-wrap: anywhere;
  }

  .look-pieces img { width: 100%; height: 100px; object-fit: contain; }

  button.remove-button {
    justify-self: start;
    min-height: 36px;
    margin-top: 6px;
    padding: 5px 10px;
    color: #803b32;
    background: transparent;
    border: 1px solid #d6bdb7;
    font-size: 14px;
  }

  button.remove-button:hover:enabled { background: #faeee9; }
`;
document.head.append(styles);

function showAuthMode() {
  const title = creatingAccount ? "Create account" : "Sign in";
  byId("form-title").textContent = title;
  byId("submit-button").textContent = title;

  byId("switch-mode").textContent = creatingAccount
    ? "Already registered? Sign in"
    : "New here? Create an account";

  byId("password").autocomplete = creatingAccount
    ? "new-password"
    : "current-password";
}

function setAuthBusy(busy) {
  byId("submit-button").disabled = busy;
  byId("switch-mode").disabled = busy;
}

function clearSuggestions() {
  byId("suggestions").replaceChildren();
  byId("outfit-status").textContent = "";
}

function setSession(user) {
  sessionVersion++;
  loadVersion++;
  userId = user?.id || null;
  wardrobe = [];
  savedLooks = [];

  pieceForm.reset();
  pieceForm.querySelector("button").disabled = false;
  byId("outfit-form").reset();
  piecesList.replaceChildren();
  byId("saved-looks").replaceChildren();
  clearSuggestions();

  byId("login-screen").hidden = Boolean(user);
  accountScreen.hidden = !user;
  stylist.hidden = !user;
  accountEmail.textContent = user?.email || "";
  message.textContent = user ? "Loading your wardrobe…" : "";

  if (user) byId("password").value = "";
}

function pieceFigure(piece) {
  const figure = document.createElement("figure");
  figure.style.margin = "0";

  if (piece.photo) {
    const image = document.createElement("img");
    image.src = piece.photo;
    image.alt = piece.name;
    image.loading = "lazy";
    figure.append(image);
  }

  const caption = document.createElement("figcaption");
  caption.textContent = piece.name;
  figure.append(caption);

  return figure;
}

function savedPieceIds(look) {
  return [look.top_id, look.bottom_id, look.layer_id, look.shoes_id]
    .filter(Boolean);
}

function isSaved(ids) {
  return savedLooks.some(function (look) {
    const stored = savedPieceIds(look);
    return stored.length === ids.length && stored.every(id => ids.includes(id));
  });
}

function updateSaveButtons() {
  const buttons = byId("suggestions").querySelectorAll("[data-piece-ids]");

  for (const button of buttons) {
    if (button.dataset.saving === "yes") continue;

    const saved = isSaved(JSON.parse(button.dataset.pieceIds));
    button.disabled = saved;
    button.textContent = saved ? "Saved" : "Save look";
  }
}

function makeRemoveButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "remove-button";
  button.textContent = label;
  button.addEventListener("click", () => onClick(button));
  return button;
}

async function removeEntry(type, entry, button) {
  if (!userId || button.disabled) return;

  const isPiece = type === "piece";

  if (isPiece) {
    const usedIn = savedLooks.filter(look => savedPieceIds(look).includes(entry.id));

    if (usedIn.length > 0) {
      const names = usedIn.map(look => look.name).join(", ");
      window.alert(`First remove these outfits from Saved looks: ${names}`);
      return;
    }
  }

  const location = isPiece ? "your wardrobe" : "Saved looks";
  if (!window.confirm(`Remove "${entry.name}" from ${location}?`)) return;

  const version = sessionVersion;
  const owner = userId;
  const table = isPiece ? "wardrobe_items" : "saved_looks";

  button.disabled = true;
  button.textContent = "Removing…";

  try {
    const { error } = await client
      .from(table)
      .delete()
      .eq("user_id", owner)
      .eq("id", entry.id);

    if (version !== sessionVersion) return;

    // A look may have been saved in another tab since the wardrobe loaded.
    if (error?.code === "23503" && isPiece) {
      await loadAccount();
      if (version !== sessionVersion) return;

      const names = savedLooks
        .filter(look => savedPieceIds(look).includes(entry.id))
        .map(look => look.name);

      message.textContent = names.length
        ? `First remove these saved looks: ${names.join(", ")}.`
        : "This piece belongs to a saved look. Remove that look first.";
      return;
    }

    if (error) throw error;

    if (isPiece) clearSuggestions();
    await loadAccount();
  } catch (error) {
    if (version === sessionVersion) {
      message.textContent = `Could not remove ${type}: ${error.message}`;
    }
  } finally {
    if (version === sessionVersion) {
      button.disabled = false;
      button.textContent = isPiece ? "Remove piece" : "Remove look";
    }
  }
}

function renderWardrobe() {
  piecesList.replaceChildren();
  piecesList.style.cssText = "list-style:none;padding:0;display:grid;gap:12px";

  for (const piece of wardrobe) {
    const row = document.createElement("li");
    row.className = "card";

    const figure = pieceFigure(piece);
    const image = figure.querySelector("img");

    if (image) {
      image.style.cssText = "width:100%;height:140px;object-fit:contain";
    }

    const details = document.createElement("p");
    details.textContent = [piece.category, piece.colour]
      .filter(Boolean)
      .join(" · ");

    const removeButton = makeRemoveButton("Remove piece", function (button) {
      removeEntry("piece", piece, button);
    });

    row.append(figure, details, removeButton);
    piecesList.append(row);
  }
}

function makeLookCard(title, pieces) {
  const card = document.createElement("article");
  card.className = "look-card";

  const heading = document.createElement("h3");
  heading.textContent = title;

  const grid = document.createElement("div");
  grid.className = "look-pieces";

  for (const piece of pieces) grid.append(pieceFigure(piece));

  card.append(heading, grid);
  return card;
}

function renderSaved() {
  const container = byId("saved-looks");
  container.replaceChildren();

  if (!savedLooks.length) {
    container.textContent = "Looks you save will appear here.";
    return;
  }

  for (const look of savedLooks) {
    const pieces = savedPieceIds(look)
      .map(id => wardrobe.find(piece => piece.id === id))
      .filter(Boolean);

    const card = makeLookCard(look.name, pieces);
    const removeButton = makeRemoveButton("Remove look", function (button) {
      removeEntry("look", look, button);
    });

    card.append(removeButton);
    container.append(card);
  }
}

async function loadAccount() {
  const owner = userId;
  const request = ++loadVersion;
  if (!owner) return;

  try {
    const [piecesResult, looksResult] = await Promise.all([
      client.from("wardrobe_items")
        .select("id,name,category,colour,photo")
        .eq("user_id", owner)
        .order("created_at", { ascending: false }),

      client.from("saved_looks")
        .select("id,name,top_id,bottom_id,layer_id,shoes_id")
        .eq("user_id", owner)
        .order("created_at", { ascending: false })
    ]);

    if (request !== loadVersion || owner !== userId) return;
    if (piecesResult.error) throw piecesResult.error;
    if (looksResult.error) throw looksResult.error;

    wardrobe = piecesResult.data;
    savedLooks = looksResult.data;

    renderWardrobe();
    renderSaved();
    updateSaveButtons();
    message.textContent = "";
  } catch (error) {
    if (request === loadVersion) {
      message.textContent = `Could not reload your wardrobe: ${error.message}`;
    }
  }
}

const styleRules = {
  college: /\b(shirts?|tees?|jeans|sneakers?|crewnecks?|sweaters?)\b/i,
  casual: /\b(tees?|t[\s-]?shirts?|jeans|hoodies?|jackets?|sneakers?)\b/i,
  presentation: /\b(shirts?|trousers?|chinos?|blazers?|loafers?|sweaters?|crewnecks?)\b/i
};

function styleScore(piece, occasion) {
  if (occasion === "presentation" && /\bt[\s-]?shirts?\b/i.test(piece.name)) {
    return 0;
  }

  return styleRules[occasion].test(piece.name) ? 3 : 0;
}

function colourScore(first, second) {
  const a = (first.colour || "").trim().toLowerCase();
  const b = (second.colour || "").trim().toLowerCase();
  const neutrals = ["black", "white", "grey", "gray", "beige", "navy"];

  if (!a || !b) return 0;
  return a === b || neutrals.includes(a) || neutrals.includes(b) ? 1 : 0;
}

function bestExtra(options, pieces, occasion) {
  let best = null;
  let bestScore = -1;

  for (const item of options) {
    let score = styleScore(item, occasion);

    for (const piece of pieces) {
      score += colourScore(item, piece);
    }

    if (score > bestScore) {
      best = item;
      bestScore = score;
    }
  }

  return best;
}

function generateLooks(occasion, weather) {
  const tops = wardrobe.filter(piece => piece.category === "top");
  const bottoms = wardrobe.filter(piece => piece.category === "bottom");
  const layers = wardrobe.filter(piece => piece.category === "layer");
  const shoes = wardrobe.filter(piece => piece.category === "shoes");
  const candidates = [];

  for (const top of tops) {
    for (const bottom of bottoms) {
      const base = [top, bottom];
      const layer = bestExtra(layers, base, occasion);
      const versions = [];

      if (weather !== "cold" || !layer) versions.push(base);
      if (weather !== "warm" && layer) versions.push([...base, layer]);

      for (const pieces of versions) {
        const footwear = bestExtra(shoes, pieces, occasion);
        if (footwear) pieces.push(footwear);

        const score = styleScore(top, occasion)
          + styleScore(bottom, occasion)
          + colourScore(top, bottom);

        candidates.push({ pieces, score });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const selected = [];
  const alternatives = [];
  const usedPairs = new Set();

  for (const candidate of candidates) {
    const [top, bottom] = candidate.pieces;
    const pair = JSON.stringify([top.id, bottom.id]);

    if (usedPairs.has(pair)) {
      alternatives.push(candidate.pieces);
    } else {
      selected.push(candidate.pieces);
      usedPairs.add(pair);
    }
  }

  return [...selected, ...alternatives].slice(0, 3);
}

function addSaveButton(card, pieces) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.pieceIds = JSON.stringify(pieces.map(piece => piece.id));

  button.addEventListener("click", async function () {
    if (!userId || button.disabled) return;

    const version = sessionVersion;
    button.disabled = true;
    button.dataset.saving = "yes";
    button.textContent = "Saving…";

    function itemId(category) {
      return pieces.find(piece => piece.category === category)?.id || null;
    }

    const look = {
      user_id: userId,
      name: `${pieces[0].name} + ${pieces[1].name}`,
      top_id: itemId("top"),
      bottom_id: itemId("bottom"),
      layer_id: itemId("layer"),
      shoes_id: itemId("shoes")
    };

    try {
      const { error } = await client.from("saved_looks").insert(look);
      if (version !== sessionVersion) return;
      if (error) throw error;

      await loadAccount();
    } catch (error) {
      if (version === sessionVersion) {
        byId("outfit-status").textContent = `Could not save look: ${error.message}`;
      }
    } finally {
      if (version === sessionVersion) {
        delete button.dataset.saving;
        updateSaveButtons();
      }
    }
  });

  card.append(button);
}

byId("outfit-form").addEventListener("submit", function (event) {
  event.preventDefault();
  clearSuggestions();

  const missing = [];
  if (!wardrobe.some(piece => piece.category === "top")) missing.push("a top");
  if (!wardrobe.some(piece => piece.category === "bottom")) missing.push("a bottom");

  if (missing.length) {
    byId("outfit-status").textContent =
      `Add ${missing.join(" and ")} to get outfit ideas.`;
    return;
  }

  const occasion = byId("occasion").value;
  const weather = byId("weather").value;
  const looks = generateLooks(occasion, weather);

  looks.forEach(function (pieces, index) {
    const card = makeLookCard(`Look ${index + 1}`, pieces);
    addSaveButton(card, pieces);
    byId("suggestions").append(card);
  });

  updateSaveButtons();

  if (weather === "cold" && !wardrobe.some(piece => piece.category === "layer")) {
    byId("outfit-status").textContent =
      "Add a sweater or jacket to see a layered version for cold weather.";
  }
});

byId("outfit-form").addEventListener("change", clearSuggestions);

function readPhoto(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read this photo."));
    reader.readAsDataURL(file);
  });
}

pieceForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  if (!userId) return;

  const version = sessionVersion;
  const owner = userId;
  const name = byId("piece-name").value.trim();
  const category = byId("piece-category").value;
  const colour = byId("piece-colour").value.trim();
  const file = byId("piece-photo").files[0];
  const button = pieceForm.querySelector("button");

  if (!name) {
    message.textContent = "Enter a clothing name.";
    byId("piece-name").focus();
    return;
  }

  if (file && file.size > 500_000) {
    message.textContent = "Choose a photo of 500 KB or less.";
    return;
  }

  button.disabled = true;
  message.textContent = "Saving your piece…";

  try {
    const photo = file ? await readPhoto(file) : "";
    if (version !== sessionVersion) return;

    const { error } = await client.from("wardrobe_items").insert({
      user_id: owner, name, category, colour, photo
    });

    if (version !== sessionVersion) return;
    if (error) throw error;

    pieceForm.reset();
    clearSuggestions();
    await loadAccount();
  } catch (error) {
    if (version === sessionVersion) message.textContent = error.message;
  } finally {
    if (version === sessionVersion) button.disabled = false;
  }
});

byId("switch-mode").addEventListener("click", function () {
  creatingAccount = !creatingAccount;
  byId("password").value = "";
  message.textContent = "";
  showAuthMode();
});

authForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  setAuthBusy(true);

  const credentials = {
    email: byId("email").value.trim(),
    password: byId("password").value
  };

  try {
    if (creatingAccount) {
      message.textContent = "Creating your account…";

      const { data, error } = await client.auth.signUp({
        ...credentials,
        options: {
          emailRedirectTo: window.location.origin + window.location.pathname
        }
      });

      if (error) throw error;

      if (!data.session) {
        creatingAccount = false;
        showAuthMode();
        byId("password").value = "";
        message.textContent = "Check your inbox, confirm your email, then sign in.";
      }
    } else {
      message.textContent = "Signing in…";
      const { error } = await client.auth.signInWithPassword(credentials);
      if (error) throw error;
    }
  } catch (error) {
    message.textContent = error.message;
  } finally {
    setAuthBusy(false);
  }
});

byId("signout-button").addEventListener("click", async function () {
  const button = byId("signout-button");
  button.disabled = true;

  try {
    const { error } = await client.auth.signOut({ scope: "local" });
    if (error) throw error;
    authForm.reset();
  } catch (error) {
    message.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

async function start() {
  try {
    const module = await import("./supabase-client.js");
    client = module.supabase;

    client.auth.onAuthStateChange(function (event, session) {
      const user = session?.user || null;

      if (event !== "INITIAL_SESSION" && (user?.id || null) === userId) return;

      setSession(user);

      if (user) {
        const version = sessionVersion;
        setTimeout(function () {
          if (version === sessionVersion) loadAccount();
        }, 0);
      }
    });

    setAuthBusy(false);
  } catch {
    message.textContent =
      "Connection failed. Check your internet and supabase-client.js.";
  }
}

start();