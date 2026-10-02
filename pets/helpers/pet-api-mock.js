/* In-memory stand-in for the pet backend, for the sandbox page and tests.
   Each method mirrors a planned Supabase RPC and applies the same rules the server will,
   so this file is also the spec for those RPCs:

     purchaseShopItem(itemId)       purchase_shop_item (exists today; generic by item)
     recordSiteAction(actionKey)    record_site_action
     hatchPet(purchaseId)           hatch_pet
     awardPetXp(won)                award_pet_xp (the real one takes the sparkle event's pending id)
     setActivePet(petId)            set_active_pet
     renamePet(petId, nickname)     rename_pet

   Methods throw an Error with a member-facing message when a rule says no.
   Loaded as a classic script (window.PetApiMock) or with require() in tests. */
(function (root) {
  const Pets = root.Pets || (typeof require !== 'undefined' ? require('./generate-pet.js') : null);
  const NICKNAME_MAX = 24;
  const START_GOLD = 2000;

  // catalog: { eggs: {key: egg.json}, monsters: {key: monster.json}, actions: hatch-actions.json, xp: xp.json,
  //            items?: [{ id, name, description, cost, category, image_url }] } (other Shop items, for the sandbox)
  // storage: anything with getItem/setItem (localStorage in the browser), or null to keep state in memory only.
  function createPetApi(catalog, { storage = null, storageKey = 'pets-mock-state', random = Math.random } = {}) {
    let state = { ...fresh(), ...(load() || {}) };
    const otherItems = catalog.items || [];

    function fresh() {
      return { gold: START_GOLD, purchases: [], items: [], pets: [], activePetId: null, actions: {}, nextId: 1, awarded: 0 };
    }
    function load() {
      try { return storage && JSON.parse(storage.getItem(storageKey)); } catch (e) { return null; }
    }
    function save() {
      try { if (storage) storage.setItem(storageKey, JSON.stringify(state)); } catch (e) { /* state still works in memory */ }
    }
    const nextId = prefix => `${prefix}-${state.nextId++}`;
    const fail = message => { throw new Error(message); };
    const clone = value => JSON.parse(JSON.stringify(value));

    // Progress counts actions done since the egg was bought, so buying an egg always starts a fresh checklist.
    function progress(purchase) {
      const egg = catalog.eggs[purchase.eggKey];
      const done = egg.hatch.actions.filter(a => purchase.actionsDone.includes(a));
      return { done: done.length, total: egg.hatch.distinct_actions, ready: done.length >= egg.hatch.distinct_actions, doneKeys: done };
    }

    function petView(pet) {
      const egg = catalog.eggs[pet.eggKey];
      const monster = catalog.monsters[pet.monsterKey];
      const traits = Pets.generatePet(pet.seed, monster, catalog.traits);
      const level = Pets.levelForXp(pet.totalXp, egg.xp_curve);
      let floor = 0;
      for (let i = 0; i < level - 1 && i < egg.xp_curve.length; i++) floor += egg.xp_curve[i];
      const step = egg.xp_curve[level - 1];
      return {
        ...clone(pet), ...traits, nickname: pet.nickname, level,
        // Progress toward the next level; a pet at the hidden cap shows a full bar.
        levelProgress: step ? (pet.totalXp - floor) / step : 1,
        active: pet.id === state.activePetId,
      };
    }

    return {
      getState() {
        return {
          gold: state.gold,
          activePetId: state.activePetId,
          actions: Object.keys(state.actions),
          eggs: state.purchases.filter(p => !p.petId).map(p => ({ ...clone(p), ...progress(p) })),
          items: state.items.map(owned => ({ ...clone(owned), ...clone(otherItems.find(i => i.id === owned.itemId)) })),
          pets: state.pets.map(petView),
        };
      },

      getShopItems() {
        const eggs = Object.values(catalog.eggs).map(egg => ({
          id: egg.key, name: egg.name, description: egg.description, cost: egg.price, category: 'pet_egg',
          image_url: `pets/eggs/${egg.key}/${egg.shop_image}`,
          owned: state.purchases.some(p => p.eggKey === egg.key && !p.petId),
        }));
        const others = otherItems.map(item => ({ ...clone(item), owned: state.items.some(o => o.itemId === item.id) }));
        return [...eggs, ...others];
      },

      purchaseShopItem(itemId) {
        const other = otherItems.find(i => i.id === itemId);
        if (other) {
          // Ordinary Shop items are bought once and kept, as on the site today.
          if (state.items.some(o => o.itemId === itemId)) fail(`You already own ${other.name}.`);
          if (state.gold < other.cost) fail(`Not enough gold: ${other.name} costs ${other.cost}.`);
          state.gold -= other.cost;
          const owned = { id: nextId('purchase'), itemId, boughtAt: Date.now() };
          state.items.push(owned);
          save();
          return { gold: state.gold, item: { ...clone(owned), ...clone(other) } };
        }
        const egg = catalog.eggs[itemId] || fail('That item is not in the Shop.');
        if (state.gold < egg.price) fail(`Not enough gold: ${egg.name} costs ${egg.price}.`);
        // Like the site's other items, an egg can't be bought again while one is still unhatched.
        if (state.purchases.some(p => p.eggKey === itemId && !p.petId)) fail(`You already have an unhatched ${egg.name}.`);
        state.gold -= egg.price;
        const purchase = { id: nextId('purchase'), eggKey: itemId, boughtAt: Date.now(), actionsDone: [], petId: null };
        state.purchases.push(purchase);
        save();
        return { gold: state.gold, purchase: { ...clone(purchase), ...progress(purchase) } };
      },

      // Returns each unhatched egg that gained progress from this action.
      recordSiteAction(actionKey) {
        if (!catalog.actions[actionKey]) fail(`Unknown action "${actionKey}".`);
        state.actions[actionKey] = state.actions[actionKey] || Date.now();
        const advanced = [];
        for (const p of state.purchases) {
          if (p.petId || p.actionsDone.includes(actionKey)) continue;
          if (!catalog.eggs[p.eggKey].hatch.actions.includes(actionKey)) continue;
          p.actionsDone.push(actionKey);
          advanced.push({ purchaseId: p.id, eggKey: p.eggKey, ...progress(p) });
        }
        save();
        return { advanced };
      },

      hatchPet(purchaseId) {
        const p = state.purchases.find(x => x.id === purchaseId) || fail('That egg is not yours.');
        if (p.petId) fail('That egg has already hatched.');
        const prog = progress(p);
        if (!prog.ready) fail(`Not ready yet: ${prog.done} / ${prog.total} done.`);
        const egg = catalog.eggs[p.eggKey];
        const seed = Math.floor(random() * 4294967296) >>> 0;
        // The server rolls with its own randomness; rollMonster gives the same odds.
        const monsterKey = Pets.rollMonster(seed, egg);
        const pet = {
          id: nextId('pet'), purchaseId: p.id, eggKey: p.eggKey, monsterKey, seed, gen_version: Pets.GEN_VERSION,
          nickname: catalog.monsters[monsterKey].name, totalXp: 0, cosmetics: {}, hatchedAt: Date.now(),
        };
        state.pets.push(pet);
        p.petId = pet.id;
        if (!state.activePetId) state.activePetId = pet.id;
        save();
        return petView(pet);
      },

      // A finished minigame pays XP to the active pet only. No active pet: nothing happens.
      awardPetXp(won) {
        const pet = state.pets.find(x => x.id === state.activePetId);
        if (!pet) return { awarded: 0, pet: null };
        const before = petView(pet).level;
        const amount = won ? catalog.xp.minigame_win : catalog.xp.minigame_loss;
        pet.totalXp += amount;
        state.awarded++;
        save();
        const view = petView(pet);
        return { awarded: amount, pet: view, leveledUp: view.level > before };
      },

      setActivePet(petId) {
        state.pets.find(x => x.id === petId) || fail('That pet is not yours.');
        state.activePetId = petId;
        save();
        return { activePetId: petId };
      },

      renamePet(petId, nickname) {
        const pet = state.pets.find(x => x.id === petId) || fail('That pet is not yours.');
        const clean = String(nickname || '').replace(/\s+/g, ' ').trim();
        if (!clean) fail('A nickname needs at least one character.');
        if (clean.length > NICKNAME_MAX) fail(`Nicknames are at most ${NICKNAME_MAX} characters.`);
        pet.nickname = clean;
        save();
        return petView(pet);
      },

      // Sandbox-only helpers; the real backend has no equivalent.
      dev: {
        addGold(amount) { state.gold += amount; save(); },
        reset() { state = fresh(); save(); },
      },
    };
  }

  // Browser only: fetches every egg in pets/eggs/index.json and the monsters they hatch.
  async function loadCatalog(base = 'pets/') {
    const get = async path => {
      const res = await fetch(base + path, { cache: 'no-store' });
      if (!res.ok) throw new Error(`${base}${path}: ${res.status}`);
      return res.json();
    };
    const [keys, traits, actions, xp] = await Promise.all([get('eggs/index.json'), get('traits.json'), get('hatch-actions.json'), get('xp.json')]);
    const eggs = {}, monsters = {};
    for (const key of keys) {
      eggs[key] = await get(`eggs/${key}/egg.json`);
      for (const c of eggs[key].contents) monsters[c.monster] = monsters[c.monster] || await get(`monsters/${c.monster}/monster.json`);
    }
    return { eggs, monsters, traits, actions, xp };
  }

  const api = { createPetApi, loadCatalog, NICKNAME_MAX, START_GOLD };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PetApiMock = api;
})(typeof window !== 'undefined' ? window : globalThis);
