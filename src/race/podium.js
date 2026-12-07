export function createPodiumCelebration(element) {
  const confetti = document.createDocumentFragment();
  for (let i = 0; i < 34; i++) {
    const piece = document.createElement("i");
    piece.style.setProperty("--x", `${Math.random() * 100}%`);
    piece.style.setProperty("--delay", `${Math.random() * 1.6}s`);
    piece.style.setProperty("--spin", `${Math.floor(Math.random() * 720) - 360}deg`);
    piece.style.setProperty("--color", ["#ff3b35", "#f0cf61", "#f4f3ec", "#63c99b"][i % 4]);
    confetti.append(piece);
  }
  element.querySelector(".podium-confetti").append(confetti);

  return {
    celebrate() {
      element.classList.remove("show");
      element.setAttribute("aria-hidden", "false");
      requestAnimationFrame(() => element.classList.add("show"));
    },
    hide() {
      element.classList.remove("show");
      element.setAttribute("aria-hidden", "true");
    }
  };
}
