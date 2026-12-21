export function showModal(
  root: HTMLElement,
  title: string,
  body: string,
  button: string,
  onOk: () => void,
) {
  root.querySelector(".gmodal")?.remove();
  const wrap = document.createElement("div");
  wrap.className = "gmodal";
  const card = document.createElement("div");
  card.className = "gmodal-card";
  const h = document.createElement("h2");
  h.textContent = title;
  const p = document.createElement("p");
  p.textContent = body;
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btn btn-primary";
  b.textContent = button;
  b.addEventListener("click", () => {
    wrap.remove();
    onOk();
  });
  card.append(h, p, b);
  wrap.append(card);
  root.append(wrap);
}

export function clearModal(root: HTMLElement) {
  root.querySelector(".gmodal")?.remove();
}
