// Load the home page's own GIFs only when they approach the screen.
const pictures = document.querySelectorAll("img.lazy-gif[data-src]");
const show = (image) => {
  image.src = image.dataset.src;
  delete image.dataset.src;
};
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      show(entry.target);
    }
  }, { rootMargin: "200px" });
  pictures.forEach((image) => observer.observe(image));
} else {
  pictures.forEach(show);
}
