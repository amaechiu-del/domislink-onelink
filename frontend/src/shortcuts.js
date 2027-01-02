import QRCode from "qrcode";
export const actions = {
  en:["Share","Copy link","Close","Move first","Copied","Pinned","Back to OneLink","Unavailable"],
  fr:["Partager","Copier le lien","Fermer","En premier","Copié","Épinglées","Retour à OneLink","Indisponible"],
  es:["Compartir","Copiar enlace","Cerrar","Mover al inicio","Copiado","Fijadas","Volver a OneLink","No disponible"],
  de:["Teilen","Link kopieren","Schließen","Nach vorne","Kopiert","Angeheftet","Zurück zu OneLink","Nicht verfügbar"],
  sw:["Shiriki","Nakili kiungo","Funga","Weka kwanza","Imenakiliwa","Zilizobandikwa","Rudi OneLink","Haipatikani"]
};
const keywords = new Map([
  ["store","buy shop shopping order sell acheter boutique comprar tienda kaufen einkaufen nunua duka"],
  ["builder","create make website design site créer construire crear página erstellen bauen tovuti tengeneza"],
  ["church","pray worship prayer fellowship prier église iglesia rezar kirche beten kanisa sala"],
  ["ai-business","dab dabo ai business automate automation customers clients business entreprise negocio kunden geschäft biashara wateja"]
]);
const normalize = value => value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
export function matches(item,query) {
  const terms = normalize(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const content = normalize([item.name,item.category,item.description,keywords.get(item.appId)].join(" "));
  return terms.every(word=>["i","want","a","to","my","the","for","an"].includes(word)||content.includes(word));
}
export const fragment = id => "#app="+encodeURIComponent(id);
export function shareApp(app,language) {
  const [share,copy,close,,done] = actions[language];
  const url = new URL("/",location.origin);
  url.hash = fragment(app.appId);
  const dialog = document.getElementById("share");
  const field = dialog.querySelector("input");
  field.value = url.href;
  document.getElementById("share-title").textContent = app.name;
  const canvas = dialog.querySelector("canvas");
  QRCode.toCanvas(canvas,url.href,{width:208},error=>{canvas.hidden=Boolean(error);});
  const button = document.getElementById("copy");
  button.textContent = copy;
  button.onclick = async () => {
    try { await navigator.clipboard.writeText(url.href); button.textContent=done; }
    catch { field.focus(); field.select(); }
  };
  const send = document.getElementById("send");
  send.hidden = !navigator.share;
  send.textContent = share;
  send.onclick = async () => {
    try { await navigator.share({title:app.name,url:url.href}); }
    catch (error) { if (error.name !== "AbortError") field.select(); }
  };
  document.getElementById("close").textContent = close;
  dialog.showModal();
}
