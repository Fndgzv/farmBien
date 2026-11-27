const variantes = { a: "[aá]", e: "[eé]", i: "[ií]", o: "[oó]", u: "[uúü]", n: "[nñ]" };

function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function filtrosTexto(campo, texto) {
  return texto.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").split(/\s+/)
    .filter(Boolean)
    .map(palabra => ({
      [campo]: { $regex: [...palabra].map(letra => variantes[letra] || escaparRegex(letra)).join(""), $options: "i" },
    }));
}

module.exports = { escaparRegex, filtrosTexto };
