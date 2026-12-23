(() => {
  const list = document.querySelector("#participants ul");
  const status = document.getElementById("participant-sync-status");

  if (!list || !status) {
    throw new Error("Participant list or sync status element is missing.");
  }

  const normalizeName = name => name.trim().replace(/\s+/g, " ").normalize("NFC").toLocaleLowerCase("tr");
  const formatName = name => name
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map(part => part[0].toLocaleUpperCase("tr") + part.slice(1).toLocaleLowerCase("tr"))
    .join(" ");

  window.participantCallback = names => {
    if (!Array.isArray(names) || !names.every(name => typeof name === "string")) {
      status.textContent = "Could not load registered names.";
      console.error("The participant endpoint returned an invalid response.");
      return;
    }

    const existingNames = new Set(
      Array.from(list.querySelectorAll("li"), item => normalizeName(item.textContent || ""))
    );

    for (const responseName of names) {
      const name = responseName.trim().replace(/\s+/g, " ");
      if (!name) continue;

      const formattedName = formatName(name);
      const normalizedName = normalizeName(formattedName);
      if (existingNames.has(normalizedName)) continue;

      const item = document.createElement("li");
      item.textContent = formattedName;
      list.append(item);
      existingNames.add(normalizedName);
    }

    status.textContent = "Registration names loaded.";
  };

  window.addEventListener("error", event => {
    if (event.target instanceof HTMLScriptElement && event.target.id === "participants-feed") {
      status.textContent = "Could not load registered names.";
      console.error("The participant endpoint could not be loaded.");
    }
  }, true);
})();
