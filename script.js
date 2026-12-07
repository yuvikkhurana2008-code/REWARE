const wardrobeKey = "rewear-wardrobe-v1";
const outfitsKey = "rewear-outfits-v1";

const categories = {
  top: "Top",
  bottom: "Bottom",
  layer: "Layer",
  shoes: "Shoes"
};

const neutralColours = ["Black", "White", "Grey", "Beige", "Navy"];

const pieceForm = document.getElementById("listing-form");
const recommendForm = document.getElementById("recommend-form");
const searchInput = document.getElementById("search");
const weatherInput = document.getElementById("weather");
const wardrobeGrid = document.getElementById("wardrobe-grid");
const recommendGrid = document.getElementById("recommend-grid");
const savedGrid = document.getElementById("saved-grid");
const recommendMessage = document.getElementById("recommend-message");

// Add the occasion dropdown above the weather dropdown.
const occasionLabel = document.createElement("label");
occasionLabel.htmlFor = "occasion";
occasionLabel.textContent = "Where are you going?";

const occasionInput = document.createElement("select");
occasionInput.id = "occasion";
occasionInput.add(new Option("College", "college"));
occasionInput.add(new Option("Casual outing", "casual"));
occasionInput.add(new Option("Presentation", "presentation"));

recommendForm.prepend(occasionLabel, occasionInput);

function readList(key) {
  return JSON.parse(localStorage.getItem(key) || "[]");
}

function saveList(key, list) {
  localStorage.setItem(key, JSON.stringify(list));
}

function loadWardrobe() {
  if (localStorage.getItem(wardrobeKey) !== null) {
    return readList(wardrobeKey);
  }

  const pieces = readList("rewear-listings").map(function (item) {
    return {
      id: item.id || crypto.randomUUID(),
      name: item.name,
      category: "",
      colour: "",
      photo: item.photo || ""
    };
  });

  saveList(wardrobeKey, pieces);
  return pieces;
}

function loadSavedLooks() {
  const looks = readList(outfitsKey);
  let changed = false;

  for (const look of looks) {
    if (!look.id) {
      look.id = crypto.randomUUID();
      changed = true;
    }
  }

  if (changed) saveList(outfitsKey, looks);
  return looks;
}

function makeButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function makePreview(piece) {
  const figure = document.createElement("figure");

  if (piece.photo) {
    const image = document.createElement("img");
    image.src = piece.photo;
    image.alt = piece.name;
    figure.append(image);
  }

  const caption = document.createElement("figcaption");
  caption.textContent = piece.name;
  figure.append(caption);
  return figure;
}

function clearSuggestions() {
  recommendGrid.replaceChildren();
  recommendMessage.textContent = "";
}

function removePiece(piece) {
  try {
    const usedIn = loadSavedLooks().filter(look =>
      look.pieceIds.includes(piece.id)
    );

    if (usedIn.length > 0) {
      const names = usedIn.map(look => look.name).join(", ");
      alert(`First remove these looks from Saved looks: ${names}`);
      return;
    }

    if (!window.confirm(`Remove "${piece.name}" from your wardrobe?`)) return;

    const remaining = readList(wardrobeKey).filter(item => item.id !== piece.id);
    saveList(wardrobeKey, remaining);
    clearSuggestions();
    renderWardrobe();
  } catch {
    alert("Could not remove this piece. Please try again.");
  }
}

function removeLook(look) {
  if (!window.confirm(`Remove "${look.name}" from Saved looks?`)) return;

  try {
    const remaining = loadSavedLooks().filter(item => item.id !== look.id);
    saveList(outfitsKey, remaining);
    renderSaved();
    updateSaveButtons();
  } catch {
    alert("Could not remove this look. Please try again.");
  }
}

function makeCategoryPicker(piece) {
  const picker = document.createElement("select");
  picker.setAttribute("aria-label", `Category for ${piece.name}`);
  picker.add(new Option("Choose a category", ""));

  for (const key of Object.keys(categories)) {
    picker.add(new Option(categories[key], key));
  }

  picker.addEventListener("change", function () {
    if (!picker.value) return;

    try {
      const pieces = readList(wardrobeKey);
      const item = pieces.find(entry => entry.id === piece.id);

      if (item) {
        item.category = picker.value;
        saveList(wardrobeKey, pieces);
      }

      clearSuggestions();
      renderWardrobe();
    } catch {
      picker.value = "";
      alert("Could not save the category.");
    }
  });

  return picker;
}

function renderWardrobe() {
  const pieces = readList(wardrobeKey);
  const query = searchInput.value.trim().toLowerCase();
  const message = document.getElementById("wardrobe-message");
  wardrobeGrid.replaceChildren();

  for (const piece of pieces) {
    if (!piece.name.toLowerCase().includes(query)) continue;

    const card = document.createElement("article");
    card.className = "card";
    card.append(makePreview(piece));

    if (piece.category) {
      const details = document.createElement("p");
      details.textContent = [categories[piece.category], piece.colour]
        .filter(Boolean)
        .join(" · ");
      card.append(details);
    } else {
      card.append(makeCategoryPicker(piece));
    }

    if (!piece.id.startsWith("demo-")) {
      card.append(makeButton("Remove piece", () => removePiece(piece)));
    }

    wardrobeGrid.append(card);
  }

  message.textContent = "";

  if (pieces.length === 0) {
    message.textContent = "Add a top and a bottom to get outfit ideas.";
  } else if (wardrobeGrid.childElementCount === 0) {
    message.textContent = "No pieces match your search.";
  }
}

// Recognise clothing types from names like "white tee" or "black jeans".
function clothingType(piece) {
  const name = piece.name.toLowerCase();

  if (/\b(t[\s-]?shirts?|tees?)\b/.test(name)) return "tee";
  if (/\b(shirts?|button[\s-]?downs?)\b/.test(name)) return "shirt";
  if (/\b(chinos?|trousers?|slacks)\b/.test(name)) return "trousers";
  if (/\bjeans\b/.test(name)) return "jeans";
  if (/\b(blazers?|suit jackets?)\b/.test(name)) return "blazer";
  if (/\b(sweaters?|crewnecks?|cardigans?)\b/.test(name)) return "knit";
  if (/\b(hoodies?|jackets?)\b/.test(name)) return "jacket";
  if (/\b(sneakers?|trainers?)\b/.test(name)) return "sneakers";
  if (/\b(loafers?|oxfords?|derbys?|formal shoes)\b/.test(name)) return "formalShoes";

  return "";
}

// Higher numbers mean a stronger preference for that occasion.
const preferences = {
  college: {
    shirt: 3, tee: 3, jeans: 4, trousers: 2,
    knit: 3, jacket: 2, sneakers: 3
  },
  casual: {
    tee: 5, shirt: 2, jeans: 4, trousers: 1,
    jacket: 4, knit: 2, sneakers: 4
  },
  presentation: {
    shirt: 5, trousers: 5, blazer: 5, knit: 3,
    formalShoes: 5
  }
};

function occasionScore(piece, occasion) {
  return preferences[occasion][clothingType(piece)] || 0;
}

function colourScore(first, second) {
  const a = first.colour;
  const b = second.colour;

  if (!a || !b || a === "Other" || b === "Other") return 0;
  if (a === b || neutralColours.includes(a) || neutralColours.includes(b)) {
    return 1;
  }

  return 0;
}

function chooseMatch(options, outfit, occasion) {
  let bestPiece = null;
  let bestScore = -1;

  for (const option of options) {
    let score = occasionScore(option, occasion) * 2;

    for (const piece of outfit) {
      score += colourScore(option, piece);
    }

    if (score > bestScore) {
      bestPiece = option;
      bestScore = score;
    }
  }

  return bestPiece;
}

function buildSuggestions(pieces, weather, occasion) {
  const tops = pieces.filter(piece => piece.category === "top");
  const bottoms = pieces.filter(piece => piece.category === "bottom");
  const layers = pieces.filter(piece => piece.category === "layer");
  const shoes = pieces.filter(piece => piece.category === "shoes");
  const candidates = [];

  for (const top of tops) {
    for (const bottom of bottoms) {
      const base = [top, bottom];
      const layer = chooseMatch(layers, base, occasion);
      const versions = [];

      if (weather !== "cold" || !layer) versions.push(base);
      if (weather !== "warm" && layer) versions.push([...base, layer]);

      for (const outfit of versions) {
        const footwear = chooseMatch(shoes, outfit, occasion);
        if (footwear) outfit.push(footwear);

        const score = occasionScore(top, occasion) * 2
          + occasionScore(bottom, occasion) * 2
          + colourScore(top, bottom);

        candidates.push({ outfit, score, topId: top.id, bottomId: bottom.id });
      }
    }
  }

  const results = [];
  const usedTops = new Set();
  const usedBottoms = new Set();
  const usedPairs = new Set();

  while (results.length < 3 && candidates.length > 0) {
    let bestIndex = 0;
    let bestScore = -Infinity;

    for (let i = 0; i < candidates.length; i++) {
      const candidate = candidates[i];
      const pair = `${candidate.topId}/${candidate.bottomId}`;
      let score = candidate.score;

      if (!usedTops.has(candidate.topId)) score += 3;
      if (!usedBottoms.has(candidate.bottomId)) score += 3;
      if (usedPairs.has(pair)) score -= 8;

      if (score > bestScore) {
        bestScore = score;
        bestIndex = i;
      }
    }

    const chosen = candidates.splice(bestIndex, 1)[0];
    results.push(chosen.outfit);
    usedTops.add(chosen.topId);
    usedBottoms.add(chosen.bottomId);
    usedPairs.add(`${chosen.topId}/${chosen.bottomId}`);
  }

  return results;
}

function explainLook(outfit, occasion, weather) {
  const descriptions = {
    college: "an everyday college outfit",
    casual: "a relaxed outing",
    presentation: "a more polished presentation look"
  };

  const matches = outfit.filter(piece => occasionScore(piece, occasion) >= 3);
  const names = matches.slice(0, 2).map(piece => piece.name);
  let reason = "Built around the top and bottom available in your wardrobe.";

  if (names.length > 0) {
    reason = `Picked ${names.join(" and ")} for ${descriptions[occasion]}.`;
  }

  const layer = outfit.find(piece => piece.category === "layer");

  if (weather === "cold" && layer) {
    reason += ` Wear the ${layer.name} over your top for warmth.`;
  } else if (weather === "warm") {
    reason += " Kept to a single top layer for warm weather.";
  }

  return reason;
}

function makeLookCard(name, pieces) {
  const card = document.createElement("article");
  card.className = "card";

  const title = document.createElement("h3");
  title.textContent = name;

  const previews = document.createElement("div");
  previews.className = "look-pieces";

  for (const piece of pieces) {
    previews.append(makePreview(piece));
  }

  card.append(title, previews);
  return card;
}

function sameLook(firstIds, secondIds) {
  return firstIds.length === secondIds.length &&
    firstIds.every(id => secondIds.includes(id));
}

function renderSaved() {
  const looks = loadSavedLooks();
  const wardrobe = readList(wardrobeKey);
  savedGrid.replaceChildren();

  for (const look of looks) {
    const pieces = look.pieceIds
      .map(id => wardrobe.find(piece => piece.id === id))
      .filter(Boolean);

    const card = makeLookCard(look.name, pieces);
    card.append(makeButton("Remove look", () => removeLook(look)));
    savedGrid.append(card);
  }

  document.getElementById("saved-message").textContent =
    looks.length === 0 ? "Save a suggestion you’d like to wear again." : "";
}

function updateSaveButtons() {
  const looks = loadSavedLooks();

  for (const button of recommendGrid.querySelectorAll("[data-piece-ids]")) {
    const ids = JSON.parse(button.dataset.pieceIds);
    const saved = looks.some(look => sameLook(look.pieceIds, ids));

    button.disabled = saved;
    button.textContent = saved ? "Saved" : "Save this look";
  }
}

function addSaveButton(card, pieces) {
  const ids = pieces.map(piece => piece.id);

  const button = makeButton("Save this look", function () {
    try {
      const looks = loadSavedLooks();

      if (!looks.some(look => sameLook(look.pieceIds, ids))) {
        looks.unshift({
          id: crypto.randomUUID(),
          name: `${pieces[0].name} + ${pieces[1].name}`,
          pieceIds: ids
        });

        saveList(outfitsKey, looks);
      }

      renderSaved();
      updateSaveButtons();
    } catch {
      alert("Could not save this look. Please check browser storage.");
    }
  });

  button.dataset.pieceIds = JSON.stringify(ids);
  card.append(button);
}

recommendForm.addEventListener("submit", function (event) {
  event.preventDefault();
  clearSuggestions();

  const pieces = readList(wardrobeKey);
  const missing = [];

  if (!pieces.some(piece => piece.category === "top")) missing.push("a top");
  if (!pieces.some(piece => piece.category === "bottom")) missing.push("a bottom");

  if (missing.length > 0) {
    recommendMessage.textContent =
      `Add ${missing.join(" and ")} to your wardrobe to get suggestions.`;
    return;
  }

  const occasion = occasionInput.value;
  const weather = weatherInput.value;
  const suggestions = buildSuggestions(pieces, weather, occasion);

  for (let i = 0; i < suggestions.length; i++) {
    const outfit = suggestions[i];
    const card = makeLookCard(`Look ${i + 1}`, outfit);
    const reason = document.createElement("p");

    reason.textContent = explainLook(outfit, occasion, weather);
    card.append(reason);
    addSaveButton(card, outfit);
    recommendGrid.append(card);
  }

  updateSaveButtons();

  const count = suggestions.length;
  recommendMessage.textContent =
    `${count} outfit ${count === 1 ? "idea" : "ideas"} from your wardrobe.`;

  if (weather === "cold" && !pieces.some(piece => piece.category === "layer")) {
    recommendMessage.textContent += " Add a sweater or jacket for layered looks.";
  }
});

function readPhoto(file) {
  return new Promise(function (resolve, reject) {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

pieceForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const name = document.getElementById("item-name").value.trim();
  const category = document.getElementById("category").value;
  const colour = document.getElementById("colour").value;
  const file = document.getElementById("photo").files[0];
  const button = pieceForm.querySelector("button");

  if (!name) {
    alert("Enter a clothing name.");
    return;
  }

  if (file && file.size > 500_000) {
    alert("Choose a photo of 500 KB or less.");
    return;
  }

  button.disabled = true;

  try {
    const photo = file ? await readPhoto(file) : "";
    const pieces = readList(wardrobeKey);

    pieces.unshift({
      id: crypto.randomUUID(),
      name,
      category,
      colour,
      photo
    });

    saveList(wardrobeKey, pieces);
    pieceForm.reset();
    searchInput.value = "";
    clearSuggestions();
    renderWardrobe();
  } catch {
    alert("Could not save this piece. Try a smaller photo or check browser storage.");
  } finally {
    button.disabled = false;
  }
});

searchInput.addEventListener("input", renderWardrobe);
weatherInput.addEventListener("change", clearSuggestions);
occasionInput.addEventListener("change", clearSuggestions);

try {
  loadWardrobe();
  renderWardrobe();
  renderSaved();
} catch {
  alert("Could not open your wardrobe. Check that browser storage is available.");
}