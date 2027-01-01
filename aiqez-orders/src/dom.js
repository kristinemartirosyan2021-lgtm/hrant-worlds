/** Տարր ստեղծել։ Տեքստը միշտ textContent-ով, որ մուտքագրվածը երբեք HTML չդառնա։ */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.includes('-')) node.setAttribute(k, v);
    else node[k] = v;
  }
  node.append(...children.filter((c) => c !== null));
  return node;
}
