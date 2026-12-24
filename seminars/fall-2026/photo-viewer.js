const viewer = document.querySelector(".photo-viewer");
const viewerImage = viewer?.querySelector("figure img");
const viewerCaption = viewer?.querySelector("figure figcaption");
const viewerCount = viewer?.querySelector(".photo-viewer-count");
const closeButton = viewer?.querySelector(".photo-viewer-close");
const previousButton = viewer?.querySelector(".photo-viewer-previous");
const nextButton = viewer?.querySelector(".photo-viewer-next");
const photoLinks = Array.from(
  document.querySelectorAll("#presentation-photos .photo-card > a"),
);

if (
  !(viewer instanceof HTMLDialogElement)
  || !(viewerImage instanceof HTMLImageElement)
  || !(viewerCaption instanceof HTMLElement)
  || !(viewerCount instanceof HTMLElement)
  || !(closeButton instanceof HTMLButtonElement)
  || !(previousButton instanceof HTMLButtonElement)
  || !(nextButton instanceof HTMLButtonElement)
  || photoLinks.length === 0
) {
  throw new Error("The presentation photo viewer is missing required elements.");
}

const photos = photoLinks.map((link) => {
  const image = link.querySelector("img");
  const caption = link.closest("figure")?.querySelector("figcaption");

  if (!(image instanceof HTMLImageElement) || !(caption instanceof HTMLElement)) {
    throw new Error("A presentation photo is missing its image or caption.");
  }

  return {
    src: link.href,
    alt: image.alt,
    caption: caption.textContent.trim(),
  };
});

let currentIndex = 0;

function showPhoto(index) {
  currentIndex = (index + photos.length) % photos.length;
  const photo = photos[currentIndex];

  viewerImage.src = photo.src;
  viewerImage.alt = photo.alt;
  viewerCaption.textContent = photo.caption;
  viewerCount.textContent = `${currentIndex + 1} / ${photos.length}`;
}

photoLinks.forEach((link, index) => {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    showPhoto(index);
    viewer.showModal();
    closeButton.focus();
  });
});

closeButton.addEventListener("click", () => viewer.close());
previousButton.addEventListener("click", () => showPhoto(currentIndex - 1));
nextButton.addEventListener("click", () => showPhoto(currentIndex + 1));

viewer.addEventListener("click", (event) => {
  if (event.target === viewer) {
    viewer.close();
  }
});

document.addEventListener("keydown", (event) => {
  if (!viewer.open) {
    return;
  }

  if (event.key === "Escape") {
    event.preventDefault();
    viewer.close();
  } else if (event.key === "ArrowLeft") {
    event.preventDefault();
    showPhoto(currentIndex - 1);
  } else if (event.key === "ArrowRight") {
    event.preventDefault();
    showPhoto(currentIndex + 1);
  }
});
