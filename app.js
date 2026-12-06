// Alpha 0.4.2: KaufDA offer validity fields are shown in source diagnostics.
// Diagnostic arrays are retained when multiple offer-query batches are merged.
const APP_BUILD_ID="Alpha 0.4.10";

// Offer validity: normalize source dates and avoid recommending expired or future offers.
function parseOfferDate(value){
 if(value===null||value===undefined||value==="")return null;
 if(typeof value==="number"&&Number.isFinite(value)){const d=new Date(value<1e12?value*1000:value);return Number.isNaN(d.getTime())?null:new Date(d.getFullYear(),d.getMonth(),d.getDate());}
 const raw=String(value).trim();let m=raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ].*)?$/);if(m)return new Date(+m[1],+m[2]-1,+m[3]);
 m=raw.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})\.?$/);if(m){let y=+m[3];if(y<100)y+=y<70?2000:1900;const d=new Date(y,+m[2]-1,+m[1]);return d.getFullYear()===y&&d.getMonth()===+m[2]-1&&d.getDate()===+m[1]?d:null;}
 const d=new Date(raw);return Number.isNaN(d.getTime())?null:new Date(d.getFullYear(),d.getMonth(),d.getDate());
}
function formatOfferDate(d){return d?d.toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"}):"";}
function offerDateStorageValue(value){const d=value instanceof Date?value:parseOfferDate(value);return d?d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"):"";}
function parseGermanOfferDateRange(text,today=new Date()){
 const pattern=/(?:gültig\s*)?(?:vom\s*)?(?:(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?\s*)?(\d{1,2})[.](\d{1,2})(?:[.](\d{2,4}))?\s*(?:bis|[-–—])\s*(?:(?:Mo|Di|Mi|Do|Fr|Sa|So)\.?\s*)?(\d{1,2})[.](\d{1,2})(?:[.](\d{2,4}))?/i;
 const m=String(text||"").match(pattern);
 if(!m)return null;
 const day1=+m[1],month1=+m[2],day2=+m[4],month2=+m[5];
 const yearValue=value=>value?(+value<100?(+value<70?2000+(+value):1900+(+value)):+value):null;
 const explicitStart=yearValue(m[3]),explicitEnd=yearValue(m[6]);
 const currentYear=today.getFullYear(), candidates=[];
 for(let sy=(explicitStart??currentYear-1);sy<=(explicitStart??currentYear+1);sy++){
  for(let ey=(explicitEnd??sy);ey<=(explicitEnd??sy+1);ey++){
   if(explicitStart&&sy!==explicitStart||explicitEnd&&ey!==explicitEnd)continue;
   const from=new Date(sy,month1-1,day1),until=new Date(ey,month2-1,day2);
   if(from.getFullYear()!==sy||from.getMonth()!==month1-1||from.getDate()!==day1||until.getFullYear()!==ey||until.getMonth()!==month2-1||until.getDate()!==day2||until<from)continue;
   const span=(until-from)/86400000;if(span>45)continue;
   const distance=today<from?(from-today)/86400000:today>until?(today-until)/86400000:0;
   candidates.push({from,until,distance,contains:distance===0,span});
  }
 }
 candidates.sort((a,b)=>Number(b.contains)-Number(a.contains)||a.distance-b.distance||a.span-b.span);
 return candidates[0]||null;
}
function getOfferValidityInfo(candidate,sourceValidityText=""){
 const n=new Date(),today=new Date(n.getFullYear(),n.getMonth(),n.getDate());
 // Einkaufstage vergleichen lokale ISO-Kalendertage; zukünftige Angebotszeiträume bleiben planbar.
 let from=parseOfferDate(candidate.validFrom),until=parseOfferDate(candidate.validUntil)||parseOfferDate(candidate.validityEnd)||parseOfferDate(candidate.until);
 const text=[candidate.validityText,candidate.context,candidate.description,candidate.offerPeriod,sourceValidityText].filter(Boolean).join(" ");
 const range=parseGermanOfferDateRange(text,today);
 if(range){if(!from)from=range.from;if(!until)until=range.until;}
 if(!from&&!until){
  const um=text.match(/(?:gültig\s*)?bis\s+(\d{1,2}\.\d{1,2}\.\d{2,4})/i);
  const fm=text.match(/(?:gültig\s*)?ab\s+(\d{1,2}\.\d{1,2}\.\d{2,4})/i);
  if(um)until=parseOfferDate(um[1]);if(fm)from=parseOfferDate(fm[1]);
 }
 if(from&&until&&until<from)return {status:"unclear",from:null,until:null,label:"Zeitraum nicht eindeutig"};
 if(until&&until<today)return {status:"expired",from,until,label:"Abgelaufen am "+formatOfferDate(until)};
 if(from&&from>today)return {status:"upcoming",from,until,label:"Gültig ab "+formatOfferDate(from)};
 if(from&&until)return {status:"active",from,until,label:"Gültig "+formatOfferDate(from)+"–"+formatOfferDate(until)};
 if(until)return {status:"active",from:null,until,label:"Gültig bis "+formatOfferDate(until)};
 if(from)return {status:"active",from,until:null,label:"Gültig ab "+formatOfferDate(from)};
 return {status:"unclear",from:null,until:null,label:"Zeitraum nicht eindeutig"};
}
function enrichAndFilterOfferCandidates(sources){
 const all=(Array.isArray(sources)?sources:[]).flatMap(source=>(source.candidates||[]).map(candidate=>{const sourceDateText=[source.validityText,source.preview,source.title].filter(Boolean).join(" ");const validity=getOfferValidityInfo(candidate,sourceDateText);return {...candidate,sourceName:candidate.publisherName||source.name||candidate.sourceId,sourceScope:source.scope,sourceReachable:source.reachable,sourceValidityText:source.validityText||"",offerValidity:validity,status:validity.status};}));
 return {candidates:all.filter(x=>x.status!=="expired"),expiredCount:all.filter(x=>x.status==="expired").length,upcomingCount:all.filter(x=>x.status==="upcoming").length,unclearCount:all.filter(x=>x.status==="unclear").length};
}

const buildVersionElement=document.querySelector("#app-build-version");
if(buildVersionElement)buildVersionElement.textContent="Version "+APP_BUILD_ID+" · geladen "+new Date().toLocaleString("de-DE");
const starterDishes = [
  {title:"Spaghetti Bolognese",image:"./assets/recipes/spaghetti-bolognese.webp",category:"Italienisch",prep_minutes:10,cook_minutes:20,servings:3,ingredients:["300 g Spaghetti","300 g Hackfleisch","1 Zwiebel","1 Möhre","1 Dose gehackte Tomaten","2 EL Tomatenmark"],instructions:"Spaghetti in Salzwasser al dente kochen. Zwiebel und Möhre fein würfeln und in etwas Öl anbraten. Hackfleisch dazugeben und krümelig braten. Tomatenmark einrühren, gehackte Tomaten zugeben und 10–15 Minuten köcheln lassen. Mit Salz, Pfeffer und Kräutern abschmecken und mit den Spaghetti servieren."},
  {title:"Hähnchen-Gemüse-Pfanne",category:"Pfanne",prep_minutes:10,cook_minutes:10,servings:3,ingredients:["400 g Hähnchenbrust","1 Paprika","1 Zucchini","1 Zwiebel","2 EL Öl","200 g Reis"],instructions:"Reis nach Packungsangabe garen. Hähnchen in mundgerechte Stücke schneiden und in Öl rundherum anbraten. Paprika, Zucchini und Zwiebel klein schneiden, zum Fleisch geben und 6–8 Minuten mitbraten. Würzen und zusammen mit dem Reis servieren."},
  {title:"Kartoffelgratin mit Salat",category:"Vegetarisch",prep_minutes:15,cook_minutes:30,servings:3,ingredients:["800 g Kartoffeln","200 ml Sahne","150 g geriebener Käse","1 Kopf grüner Salat","2 EL Essig","2 EL Öl"],instructions:"Backofen auf 200 °C Ober-/Unterhitze vorheizen. Kartoffeln schälen und in dünne Scheiben schneiden. In eine Auflaufform schichten, Sahne würzen und darübergeben, Käse darüberstreuen. Etwa 30 Minuten backen, bis die Kartoffeln weich sind. Salat waschen und mit Essig-Öl-Dressing servieren."},
  {title:"Wraps mit Hähnchen",category:"Schnell",prep_minutes:10,cook_minutes:10,servings:3,ingredients:["3 Weizentortillas","300 g Hähnchenbrust","1 Paprika","1 kleine Dose Mais","100 g Joghurt","1 Salatgurke"],instructions:"Hähnchen in Streifen schneiden, würzen und in einer Pfanne durchbraten. Paprika und Gurke klein schneiden, Salat waschen. Tortillas kurz erwärmen, mit Joghurt bestreichen und mit Hähnchen, Gemüse und Mais füllen. Aufrollen und servieren."},
  {title:"Nudel-Schinken-Auflauf",category:"Ofengericht",prep_minutes:10,cook_minutes:25,servings:3,ingredients:["300 g Nudeln","150 g Kochschinken","200 ml Sahne","150 g geriebener Käse","1 Ei"],instructions:"Nudeln knapp al dente kochen und abgießen. Schinken würfeln. Sahne mit Ei verquirlen und würzen. Nudeln und Schinken in eine Auflaufform geben, Sahnemischung darübergießen und Käse darüberstreuen. Bei 200 °C etwa 20–25 Minuten goldbraun backen."},
  {title:"Curry mit Reis",category:"Vegetarisch",prep_minutes:10,cook_minutes:15,servings:3,ingredients:["200 g Reis","1 Dose Kichererbsen","1 Dose Kokosmilch","300 g Gemüse","2 EL Currypaste"],instructions:"Reis nach Packungsangabe garen. Gemüse klein schneiden und in etwas Öl anbraten. Kichererbsen abspülen und mit Kokosmilch sowie Currypaste zum Gemüse geben. 8–10 Minuten köcheln lassen, abschmecken und mit Reis servieren."},
  {title:"Frikadellen mit Kartoffeln",category:"Klassiker",prep_minutes:15,cook_minutes:20,servings:3,ingredients:["400 g Hackfleisch","1 Ei","1 Zwiebel","3 EL Paniermehl","700 g Kartoffeln","1 EL Öl"],instructions:"Kartoffeln schälen, würfeln und in Salzwasser garen. Hackfleisch mit Ei, fein gewürfelter Zwiebel, Paniermehl und Gewürzen verkneten. Frikadellen formen und in Öl bei mittlerer Hitze von beiden Seiten durchbraten. Mit den Kartoffeln servieren."},
  {title:"Ofengemüse mit Feta",category:"Vegetarisch",prep_minutes:10,cook_minutes:20,servings:3,ingredients:["2 Paprika","1 Zucchini","500 g Kartoffeln","200 g Feta","2 EL Öl"],instructions:"Backofen auf 200 °C vorheizen. Kartoffeln und Gemüse in mundgerechte Stücke schneiden, mit Öl, Salz, Pfeffer und Kräutern mischen. Auf einem Blech verteilen und etwa 20 Minuten backen, bis alles gar ist. Feta darüberbröseln und kurz weiterbacken."},
  {title:"Tomatensuppe mit Brot",category:"Schnell",prep_minutes:5,cook_minutes:15,servings:3,ingredients:["2 Dosen gehackte Tomaten","1 Zwiebel","500 ml Gemüsebrühe","100 ml Sahne","1 Baguette"],instructions:"Zwiebel würfeln und in etwas Öl glasig dünsten. Tomaten und Gemüsebrühe zugeben und 10 Minuten köcheln lassen. Suppe fein pürieren, Sahne einrühren und abschmecken. Mit erwärmtem oder frischem Baguette servieren."},
  {title:"Lachs mit Ofenkartoffeln",category:"Fisch",prep_minutes:10,cook_minutes:20,servings:3,ingredients:["3 Lachsfilets","700 g Kartoffeln","1 Zitrone","2 EL Öl","150 g Joghurt"],instructions:"Backofen auf 200 °C vorheizen. Kartoffeln in Spalten schneiden, mit Öl und Gewürzen mischen und etwa 20 Minuten backen. Lachs würzen und in den letzten 12–15 Minuten mit auf das Blech geben. Joghurt mit Zitronensaft und Kräutern verrühren und dazu servieren."},
  {title:"Penne in Tomatensoße",category:"Italienisch",prep_minutes:5,cook_minutes:15,servings:3,ingredients:["300 g Penne","1 Dose gehackte Tomaten","1 Zwiebel","2 EL Tomatenmark","50 g Parmesan"],instructions:"Penne in Salzwasser al dente kochen. Zwiebel fein würfeln und in etwas Öl anbraten. Tomatenmark kurz mitrösten, gehackte Tomaten zugeben und 8–10 Minuten köcheln lassen. Abschmecken und mit Penne sowie Parmesan servieren."},
  {title:"Bauernomelett",category:"Schnell",prep_minutes:5,cook_minutes:10,servings:3,ingredients:["6 Eier","400 g Kartoffeln","1 Paprika","1 Zwiebel","100 ml Milch"],instructions:"Kartoffeln in kleine Würfel schneiden und in einer Pfanne mit etwas Öl 8–10 Minuten braten. Paprika und Zwiebel würfeln und kurz mitbraten. Eier mit Milch, Salz und Pfeffer verquirlen, darübergießen und bei kleiner Hitze stocken lassen."}
];
const $=selector=>document.querySelector(selector);
const showButton=$("#show-dishes"),dishSection=$("#dishes-section"),dishGrid=$("#dish-grid");
const weeklySection=$("#weekly-section");
function setQuickNavActive(action){
  const links=$("#quick-nav-links");
  if(!links)return;
  links.querySelectorAll("[data-nav-action]").forEach(button=>{
    const active=button.dataset.navAction===action;
    button.classList.toggle("active",active);
    if(active)button.setAttribute("aria-current","page");
    else button.removeAttribute("aria-current");
  });
}
setQuickNavActive("home");
if(weeklySection&&dishSection){const featureGrid=document.querySelector(".feature-grid"),shoppingSection=$("#shopping-section");if(featureGrid)featureGrid.insertAdjacentElement("afterend",weeklySection);if(shoppingSection)shoppingSection.insertAdjacentElement("afterend",dishSection);}
const cfg=window.FAMILY_APP_CONFIG,statusEl=$("#sync-status"),messageEl=$("#auth-message");
const authForm=$("#auth-form"),signedIn=$("#account-logged-in"),dishForm=$("#dish-form"),authPanel=$("#auth-panel");
let supabaseClient=null,currentFamilyId=null,currentUser=null,editingDishId=null,authMode="login";
function setAuthMode(mode){authMode=mode;$("#signup-button").hidden=mode!=="signup";$("#login-button").hidden=mode!=="login";}
let pendingFamilyInvite=new URLSearchParams(window.location.search).get("familyInvite");
let inviteAcceptanceInProgress=false,acceptedFamilyInviteToken=null;
let visibleDishes=[];
let weekAvailableDishes=[];
function showMessage(message){if(messageEl)messageEl.textContent=message;}
function showFamilyMessage(message){const familyMessage=$("#family-message");if(familyMessage)familyMessage.textContent=message;showMessage(message);}
function escapeHtml(value){return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));}
function setDishFormMessage(message){$("#dish-form-message").textContent=message;}
function getDishPreparationMethods(dish){
  const supplied=Array.isArray(dish.preparation_methods)?dish.preparation_methods.filter(Boolean):[];
  if(supplied.length)return supplied;
  const text=[dish.title,dish.category,dish.instructions].filter(Boolean).join(" ").toLocaleLowerCase("de-DE");
  const methods=[];
  if(/airfryer|heißluftfritteuse/.test(text))methods.push("Airfryer");
  if(/backofen|ofen|auflaufform|blech/.test(text))methods.push("Backofen");
  if(/pfanne|anbraten|braten|mitbraten/.test(text))methods.push("Pfanne");
  if(/topf|suppe|eintopf|köcheln|salzwasser/.test(text))methods.push("Topf");
  return [...new Set(methods)];
}
function renderDishes(dishes){
  const previousScrollLeft=dishGrid.scrollLeft;
  visibleDishes=[...(dishes||[])].sort((a,b)=>(a.title||"").localeCompare(b.title||"","de",{sensitivity:"base"}));
  const categoryFilter=$("#dish-category-filter");
  const previousCategory=categoryFilter?.value||"";
  const categories=[...new Set(visibleDishes.map(dish=>dish.category||"Sonstiges"))].sort((a,b)=>a.localeCompare(b,"de"));
  if(categoryFilter){categoryFilter.innerHTML='<option value="">Alle Kategorien</option>'+categories.map(category=>'<option value="'+escapeHtml(category)+'">'+escapeHtml(category)+'</option>').join("");categoryFilter.value=categories.includes(previousCategory)?previousCategory:"";}
  const term=($("#dish-search")?.value||"").trim().toLocaleLowerCase("de-DE");
  const selectedCategory=categoryFilter?.value||"";
  const maxTime=Number($("#dish-time-filter")?.value)||0;
  const selectedMethod=$("#dish-preparation-filter")?.value||"";
  const favoriteIds=JSON.parse(localStorage.getItem("familyPlannerFavorites")||"[]");
  const viewFilter=$("#dish-view-filter")?.value||"all";
  const filteredDishes=visibleDishes.filter(dish=>{
    const searchable=[dish.title,dish.category,...(dish.ingredients||[])].join(" ");
    const methods=getDishPreparationMethods(dish);
    const total=(Number(dish.prep_minutes)||0)+(Number(dish.cook_minutes)||0);
    return (viewFilter!=="favorites"||favoriteIds.includes((dish.is_catalog?"catalog:":"")+String(dish.id||dish.title)))&&
      (!selectedCategory||(dish.category||"Sonstiges")===selectedCategory)&&
      (!maxTime||total<=maxTime)&&
      (!selectedMethod||methods.includes(selectedMethod))&&
      (!term||searchable.toLocaleLowerCase("de-DE").includes(term));
  });
  $("#dish-results-count").textContent=filteredDishes.length+" von "+visibleDishes.length+" Gerichten";
  dishGrid.innerHTML=filteredDishes.map(dish=>{
    const total=(Number(dish.prep_minutes)||0)+(Number(dish.cook_minutes)||0);
    const activePrep=Number(dish.prep_minutes)||0;
    const detail=[dish.category||"Gericht",activePrep?activePrep+" Min. aktive Vorbereitung":"",total?total+" Min. Gesamtzeit":""].filter(Boolean).join(" · ");
    const ingredients=Array.isArray(dish.ingredients)?dish.ingredients.join("\n"):"";
    const sourceFields=[dish.source_author,dish.source_title,dish.source_year,dish.source_attribution,dish.source_license].filter(Boolean);
    const sourceUrl=/^https:\/\//i.test(dish.source_url||"")?dish.source_url:null;
    const sourceNote=sourceFields.length?'<div class="recipe-source-note"><strong>Rezeptquelle und Lizenz</strong>'+(dish.source_author?'<span>Autor: '+escapeHtml(dish.source_author)+'</span>':'')+(dish.source_title?'<span>Ursprungswerk: '+escapeHtml(dish.source_title)+(dish.source_year?', '+escapeHtml(dish.source_year):'')+'</span>':'')+(dish.source_attribution?'<span>'+escapeHtml(dish.source_attribution)+'</span>':'')+(dish.source_license?'<span>Lizenz: '+escapeHtml(dish.source_license)+'</span>':'')+(sourceUrl?'<a href="'+escapeHtml(sourceUrl)+'" target="_blank" rel="noopener noreferrer">Originalquelle öffnen</a>':'')+'</div>':'';
    const extra=(ingredients||dish.instructions||sourceNote)?'<details class="dish-details"><summary>Zutaten und Zubereitung</summary>'+(ingredients?'<p><strong>Zutaten:</strong>\n'+escapeHtml(ingredients)+'</p>':'')+(dish.instructions?'<p><strong>Zubereitung:</strong>\n'+escapeHtml(dish.instructions)+'</p>':'')+sourceNote+'</details>':'';
    const actions=currentFamilyId&&!dish.is_catalog&&!dish.is_private?'<div class="dish-actions"><button type="button" data-action="edit" data-id="'+dish.id+'">Bearbeiten</button><button type="button" class="delete" data-action="delete" data-id="'+dish.id+'">Löschen</button></div>':'';
    const favoriteId=(dish.is_private?"private:":dish.is_catalog?"catalog:":"")+String(dish.id||dish.title),isFavorite=favoriteIds.includes(favoriteId);
    const visual=dish.image?'<img src="'+escapeHtml(dish.image)+'" alt="" loading="lazy">':'<span>'+getDishVisual(dish.title)+'</span>';
    return '<article class="dish-card"><div class="dish-card-visual">'+visual+'</div><div class="dish-card-title"><strong>'+escapeHtml(dish.title)+'</strong><button type="button" class="dish-favorite '+(isFavorite?'active':'')+'" data-favorite-id="'+escapeHtml(favoriteId)+'" aria-label="'+(isFavorite?'Favorit entfernen':'Als Favorit speichern')+'">'+(isFavorite?'★':'☆')+'</button></div><span>'+escapeHtml(detail)+'</span>'+extra+actions+'</article>';
  }).join("");
  dishGrid.scrollLeft=previousScrollLeft;
  const carouselMax=dishGrid.scrollWidth-dishGrid.clientWidth;
  $("#dish-carousel-prev").disabled=dishGrid.scrollLeft<=4;
  $("#dish-carousel-next").disabled=filteredDishes.length<=4||dishGrid.scrollLeft>=carouselMax-4;
  $("#dish-count").textContent=visibleDishes.length+" Gerichte";
  $("#add-dish-button").hidden=!currentFamilyId;
  $("#dish-help").textContent=currentFamilyId?"Gerichte werden direkt in eurer gemeinsamen Familiensammlung gespeichert.":"Zum dauerhaften Hinzufügen und Bearbeiten bitte anmelden.";
}
function showStarterDishes(){renderDishes(starterDishes);dishSection.scrollIntoView({behavior:"smooth",block:"start"});}
function getWeekDishes(){
  return weekAvailableDishes.length?weekAvailableDishes:(visibleDishes.length?visibleDishes:starterDishes);
}
async function loadWeekDishes(){
  if(!supabaseClient){weekAvailableDishes=[...starterDishes];return weekAvailableDishes;}
  const requests=[supabaseClient.from("recipe_catalog").select("id,title,description,category,prep_minutes,cook_minutes,servings,ingredients,instructions,image_url,preparation_methods,source_name,source_author,source_title,source_url,source_year,source_license,source_attribution,license_review_status").eq("is_published",true).order("title")];
  if(currentFamilyId)requests.push(supabaseClient.from("dishes").select("id,title,description,category,prep_minutes,cook_minutes,servings,ingredients,instructions").eq("family_id",currentFamilyId).order("title"));
  if(currentUser)requests.push(supabaseClient.from("private_recipes").select("id,title,description,category,cuisine,prep_minutes,cook_minutes,servings,ingredients,instructions,image_url,tags,source_name,source_author,source_title,source_url,source_year,source_license,source_attribution,rights_status,editorial_status").eq("owner_id",currentUser.id).order("title"));
  let results=await Promise.all(requests);
  if(results[0].error&&/source_name|source_author|source_title|source_url|source_year|source_license|source_attribution|license_review_status|column/i.test(results[0].error.message||"")){
    requests[0]=supabaseClient.from("recipe_catalog").select("id,title,description,category,prep_minutes,cook_minutes,servings,ingredients,instructions,image_url").eq("is_published",true).order("title");
    results=await Promise.all(requests);
  }
  const catalogResult=results[0],familyResult=currentFamilyId?results[1]:null,privateResult=currentUser?results[currentFamilyId?2:1]:null;
  if(catalogResult.error)throw new Error("Der gemeinsame Rezeptkatalog konnte nicht geladen werden: "+catalogResult.error.message);
  if(familyResult?.error)throw new Error("Eigene Gerichte konnten nicht geladen werden: "+familyResult.error.message);
  if(privateResult?.error)throw new Error("Private Rezepte konnten nicht geladen werden: "+privateResult.error.message);
  const familyDishes=(familyResult?.data||[]).map(dish=>{const starter=starterDishes.find(item=>item.title===dish.title);return {...starter,...dish,is_catalog:false,instructions:dish.instructions||starter?.instructions||null};});
  const catalogDishes=(catalogResult.data||[]).map(dish=>({...dish,is_catalog:true,image:dish.image_url||null}));
  const privateDishes=(privateResult?.data||[]).map(recipe=>({...recipe,image:recipe.image_url||null,is_private:true,is_catalog:false}));
  weekAvailableDishes=uniqueWeekDishes([...privateDishes,...familyDishes,...catalogDishes,...(currentFamilyId?[]:starterDishes)]);
  return weekAvailableDishes;
}
async function loadDishes(){
  if(!currentFamilyId)return;
  try{
    const familyAndCatalog=await loadWeekDishes();
    renderDishes(familyAndCatalog);
  }catch(error){showMessage(error.message||"Gerichte konnten nicht geladen werden.");}
}
if(showButton)showButton.addEventListener("click",async()=>{
  setQuickNavActive("dishes");
  dishSection.hidden=false;
  if(!currentFamilyId){setAuthMode("login");showMessage("Bitte melde dich an, um eure Rezeptsammlung zu entdecken.");authPanel.hidden=false;$("#auth-dialog-title").textContent="Bitte anmelden";$("#auth-dialog-copy").textContent="Nach der Anmeldung kannst du eure Gerichte entdecken und verwalten.";return;}
  showMessage("Lade eure gespeicherten Gerichte …");await loadDishes();showMessage(visibleDishes.length+" Gerichte aus eurer Familiensammlung geladen.");
  dishSection.scrollIntoView({behavior:"smooth",block:"start"});
});
function resetDishForm(){
  dishForm.reset();editingDishId=null;$("#dish-form-title").textContent="Neues Gericht";
  $("#dish-prep").value=10;$("#dish-cook").value=10;$("#dish-servings").value=3;
  $("#save-dish-button").textContent="Speichern";setDishFormMessage("");
}
$("#add-dish-button").addEventListener("click",()=>{resetDishForm();dishForm.hidden=false;dishForm.scrollIntoView({behavior:"smooth",block:"center"});});
$("#cancel-dish-button").addEventListener("click",()=>{dishForm.hidden=true;resetDishForm();});
dishGrid.addEventListener("click",event=>{
  const favoriteButton=event.target.closest("[data-favorite-id]");if(!favoriteButton)return;
  const favorites=new Set(JSON.parse(localStorage.getItem("familyPlannerFavorites")||"[]"));
  const id=favoriteButton.dataset.favoriteId;
  if(favorites.has(id))favorites.delete(id);else favorites.add(id);
  localStorage.setItem("familyPlannerFavorites",JSON.stringify([...favorites]));
  renderDishes(visibleDishes);
});
dishGrid.addEventListener("click",async event=>{
  const button=event.target.closest("button[data-action]");if(!button||!currentFamilyId)return;
  const dish=visibleDishes.find(item=>item.id===button.dataset.id);if(!dish)return;
  if(button.dataset.action==="edit"){
    editingDishId=dish.id;$("#dish-form-title").textContent="Gericht bearbeiten";
    $("#dish-title").value=dish.title||"";$("#dish-category").value=dish.category||"";
    $("#dish-prep").value=dish.prep_minutes??0;$("#dish-cook").value=dish.cook_minutes??0;
    $("#dish-servings").value=dish.servings||3;$("#dish-ingredients").value=Array.isArray(dish.ingredients)?dish.ingredients.join("\n"):"";
    $("#dish-instructions").value=dish.instructions||"";$("#save-dish-button").textContent="Änderungen speichern";
    setDishFormMessage("");dishForm.hidden=false;dishForm.scrollIntoView({behavior:"smooth",block:"center"});
  }else if(button.dataset.action==="delete"){
    if(!confirm('Soll das Gericht "'+dish.title+'" wirklich gelöscht werden?'))return;
    const {error}=await supabaseClient.from("dishes").delete().eq("id",dish.id).eq("family_id",currentFamilyId);
    if(error){showMessage("Löschen fehlgeschlagen: "+error.message);return;}
    showMessage("Gericht gelöscht.");await loadDishes();
  }
});
dishForm.addEventListener("submit",async event=>{
  event.preventDefault();if(!currentFamilyId||!currentUser){setDishFormMessage("Bitte zuerst anmelden.");return;}
  const title=$("#dish-title").value.trim();if(!title){setDishFormMessage("Bitte einen Gerichtenamen eingeben.");return;}
  const payload={title,category:$("#dish-category").value.trim()||null,prep_minutes:Number($("#dish-prep").value)||0,cook_minutes:Number($("#dish-cook").value)||0,servings:Number($("#dish-servings").value)||3,ingredients:$("#dish-ingredients").value.split("\n").map(line=>line.trim()).filter(Boolean),instructions:$("#dish-instructions").value.trim()||null};
  $("#save-dish-button").disabled=true;setDishFormMessage("Speichere …");
  let result;
  if(editingDishId)result=await supabaseClient.from("dishes").update(payload).eq("id",editingDishId).eq("family_id",currentFamilyId);
  else result=await supabaseClient.from("dishes").insert({...payload,family_id:currentFamilyId,created_by:currentUser.id});
  $("#save-dish-button").disabled=false;
  if(result.error){setDishFormMessage("Speichern fehlgeschlagen: "+result.error.message);return;}
  const wasEditing=Boolean(editingDishId);dishForm.hidden=true;resetDishForm();showMessage(wasEditing?"Gericht aktualisiert.":"Gericht hinzugefügt.");await loadDishes();
});
function setSession(session){
  currentUser=session?.user||null;
  if(currentUser){authForm.hidden=true;signedIn.hidden=false;$("#account-actions").hidden=true;$("#user-label").textContent=currentUser.email||"Angemeldet";statusEl.innerHTML="<i></i> Konto verbunden";authPanel.hidden=true;}
  else{authForm.hidden=false;signedIn.hidden=true;$("#account-actions").hidden=false;statusEl.innerHTML="<i></i> Nicht angemeldet";currentFamilyId=null;visibleDishes=[];weekAvailableDishes=[];dishSection.hidden=true;$("#add-dish-button").hidden=true;if(typeof renderWeekPlan==="function"){currentWeekMeals=[];renderWeekPlan();}}
}
async function loadFamilyInfo(){
  if(!currentFamilyId||!currentUser)return;
  const list=$("#family-members");
  const {data:members,error}=await supabaseClient.from("family_members").select("user_id,role,joined_at").eq("family_id",currentFamilyId).order("joined_at",{ascending:true});
  if(error){showFamilyMessage("Familienmitglieder konnten nicht geladen werden: "+error.message);return;}
  list.innerHTML=(members||[]).map((member,index)=>'<div class="family-member"><span class="family-member-avatar">👤</span><span><strong>'+ (member.user_id===currentUser.id?"Du":("Familienmitglied "+(index+1))) +'</strong><small>'+ (member.role==="owner"?"Eigentümer":"Mitglied") +'</small></span></div>').join("");
  const isOwner=(members||[]).some(member=>member.user_id===currentUser.id&&member.role==="owner");
  $("#family-invite-controls").hidden=!isOwner;
  $("#family-member-count").textContent=(members||[]).length+" "+((members||[]).length===1?"Mitglied":"Mitglieder");
}
async function acceptPendingFamilyInvite(user){
  if(!pendingFamilyInvite||acceptedFamilyInviteToken===pendingFamilyInvite||inviteAcceptanceInProgress)return false;
  inviteAcceptanceInProgress=true;
  showFamilyMessage("Familieneinladung wird geprüft …");
  const token=pendingFamilyInvite;
  const {data,error}=await supabaseClient.rpc("accept_family_invitation",{invitation_token:token});
  inviteAcceptanceInProgress=false;
  if(error){showFamilyMessage("Einladung konnte nicht angenommen werden: "+error.message);return true;}
  currentFamilyId=data;
  localStorage.setItem("familyPlannerActiveFamilyId",currentFamilyId);
  acceptedFamilyInviteToken=token;
  pendingFamilyInvite=null;
  const cleanUrl=new URL(window.location.href);cleanUrl.searchParams.delete("familyInvite");
  window.history.replaceState({},document.title,cleanUrl.pathname+cleanUrl.search+cleanUrl.hash);
  await loadDishes();
  await loadFamilyInfo();
  if(!$("#weekly-section").hidden)await loadWeekPlan();
  showFamilyMessage("Du bist der Familie erfolgreich beigetreten. Eure Inhalte werden jetzt gemeinsam genutzt.");
  return true;
}
async function seedPrivateSmashBurger(){
  if(!supabaseClient||!currentUser)return;
  const sourceUrl="https://grillnationbbq.com/2025/07/28/smash-burgers-on-the-griddle/";
  const imageUrl="https://grillnationbbq.com/wp-content/uploads/2025/07/IMG_0267-1536x2048.webp";
  const recipe={
    owner_id:currentUser.id,visibility:"private",
    title:"Smash Burger mit karamellisierten Zwiebeln und Burgersauce",
    description:"Saftiger Smash Burger mit knusprigen Rändern, würzig-süßen Zwiebeln, Cheddar, Gurken und cremiger Burgersauce.",
    category:"Burger",cuisine:"Amerikanisch",prep_minutes:20,cook_minutes:25,servings:3,
    ingredients:[
      "500 g Rinderhackfleisch (idealerweise ca. 20 % Fett)",
      "Salz und schwarzer Pfeffer",
      "3–4 Scheiben Cheddar",
      "3 Brioche- oder Kartoffel-Burgerbrötchen",
      "Dill-Gurkenscheiben",
      "1 mittelgroße gelbe Zwiebel",
      "2 TL Butter",
      "2 TL Olivenöl",
      "2 TL Worcestershiresauce",
      "¾ TL Balsamico-Glasur",
      "90 ml Mayonnaise",
      "1½ EL Ketchup",
      "2¼ TL gelber Senf",
      "2¼ TL Dill-Gurkenwasser",
      "¾ TL Paprikapulver",
      "Optional: etwas scharfe Sauce"
    ],
    instructions:"1. Zwiebel in feine Streifen schneiden. Butter und Olivenöl in einer Pfanne bei mittlerer bis niedriger Hitze erwärmen. Zwiebel mit einer Prise Salz 10–15 Minuten goldbraun braten. Worcestershiresauce und Balsamico-Glasur zugeben und 2–3 Minuten einkochen lassen.\n\n2. Für die Burgersauce Mayonnaise, Ketchup, Senf, Gurkenwasser und Paprikapulver glatt verrühren. Nach Wunsch etwas scharfe Sauce ergänzen.\n\n3. Hackfleisch locker zu 3–4 Kugeln formen, nicht fest zusammendrücken. Eine schwere Pfanne oder Grillplatte sehr stark erhitzen.\n\n4. Fleischkugeln portionsweise auf die heiße Fläche setzen und sofort sehr flach drücken. Mit Salz und Pfeffer würzen und etwa 1½–2 Minuten braten, bis die Ränder kräftig gebräunt und knusprig sind.\n\n5. Patties wenden, Cheddar auflegen und etwa 1 Minute weiterbraten, bis der Käse schmilzt und das Hackfleisch vollständig durchgegart ist (Kerntemperatur 71 °C). Brötchen mit der Schnittfläche kurz anrösten.\n\n6. Untere Brötchenhälften mit Gurkenscheiben belegen, Patties daraufsetzen und karamellisierte Zwiebeln verteilen. Burgersauce auf die oberen Brötchenhälften geben, Burger zusammensetzen und sofort servieren.",
    image_url:imageUrl,tags:["Burger","Rindfleisch","Amerikanisch","Grill"],
    source_key:"grillnationbbq",source_recipe_id:"smash-burgers-on-the-griddle-2025-07-28",
    source_name:"Grill Nation",source_author:"James Brown",
    source_title:"The Ultimate Smash Burgers on the Griddle with Caramelized Onions and Burger Sauce",
    source_url:sourceUrl,source_license:"Nicht angegeben – Rechteprüfung offen",
    source_attribution:"Rezept nach James Brown, Grill Nation. Originalrezept und Originalbild siehe Quellenlink.",
    source_language:"en",original_title:"The Ultimate Smash Burgers on the Griddle with Caramelized Onions and Burger Sauce",
    adaptation_notes:"Für 3 Portionen auf Deutsch zusammengefasst und Mengen angepasst. Das Originalbild wird direkt von Grill Nation geladen; Bildlizenz nicht separat bestätigt. Ausschließlich privat abgelegt.",
    rights_status:"review_required",editorial_status:"draft"
  };
  const {error}=await supabaseClient.from("private_recipes").upsert(recipe,{onConflict:"owner_id,source_key,source_recipe_id",ignoreDuplicates:true});
  if(error){
    if(error.code==="42P01"||error.code==="PGRST205"||/private_recipes/i.test(error.message||"")){
      showFamilyMessage("Die Rezeptbibliothek ist vorbereitet, aber die Datenbanktabelle fehlt noch. Bitte supabase/014_private_recipe_library.sql einmalig ausführen.");
    }else showFamilyMessage("Smash Burger konnte nicht in der privaten Sammlung gespeichert werden: "+error.message);
    return false;
  }
  return true;
}
async function loadOrCreateFamily(user){
  if(pendingFamilyInvite){
    const handled=await acceptPendingFamilyInvite(user);
    if(handled)return;
  }
  showFamilyMessage("Verbinde eure Familiensammlung …");
  let {data:members,error}=await supabaseClient.from("family_members").select("family_id,role,joined_at").eq("user_id",user.id).order("joined_at",{ascending:true});
  if(error){showFamilyMessage("Familienkonto konnte nicht geladen werden: "+error.message);return;}
  if(!members?.length){
    const {error:createError}=await supabaseClient.from("families").insert({name:"Meine Familie",created_by:user.id});
    if(createError){showFamilyMessage("Familienkonto konnte nicht angelegt werden: "+createError.message);return;}
    const result=await supabaseClient.from("family_members").select("family_id,role,joined_at").eq("user_id",user.id).order("joined_at",{ascending:true});
    members=result.data;error=result.error;
    if(error||!members?.length){showFamilyMessage("Familienkonto wurde angelegt, die Mitgliedschaft konnte aber nicht geladen werden.");return;}
    const familyId=members[0].family_id;
    const {error:seedError}=await supabaseClient.from("dishes").insert(starterDishes.map(dish=>({...dish,family_id:familyId,servings:3,created_by:user.id})));
    if(seedError){showFamilyMessage("Familienkonto steht. Die Beispieldaten konnten noch nicht gespeichert werden: "+seedError.message);return;}
  }
  const preferredFamilyId=localStorage.getItem("familyPlannerActiveFamilyId");
  const selectedMember=members.find(member=>member.family_id===preferredFamilyId)||members[0];
  currentFamilyId=selectedMember.family_id;
  localStorage.setItem("familyPlannerActiveFamilyId",currentFamilyId);
  await seedPrivateSmashBurger();
  await loadDishes();
  await loadFamilyInfo();
  weeklySection.hidden=false;
  await loadWeekPlan();
  showFamilyMessage("Familiensammlung verbunden. "+visibleDishes.length+" Gerichte dauerhaft gespeichert.");
}

let weekOffset=0;
let currentWeekMeals=[];
let weekDraftSelections={};
let weekDayCount=Number(localStorage.getItem("familyPlannerWeekDayCount"))===7?7:5;
function getWeeklyPrepLimit(){
  const raw=$("#week-prep-profile")?.value??localStorage.getItem("familyPlannerPrepProfile")??"30";
  const value=Number(raw);
  return Number.isFinite(value)&&value>=0?value:30;
}
function getWeeklyPrepProfileLabel(){
  const select=$("#week-prep-profile");
  return select?.selectedOptions?.[0]?.textContent||"Alltag · bis 30 Min. aktive Vorbereitung";
}
const weekDays=["Montag","Dienstag","Mittwoch","Donnerstag","Freitag","Samstag","Sonntag"];
function getWeekDates(count=weekDayCount){
  const monday=new Date();monday.setHours(12,0,0,0);
  monday.setDate(monday.getDate()-((monday.getDay()+6)%7)+(weekOffset*7));
  return weekDays.slice(0,count).map((name,index)=>{const date=new Date(monday);date.setDate(monday.getDate()+index);return {name,date,iso:date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0")};});
}
function renderWeekIngredients(day,dish,servings){
  const target=$("#week-ingredients-"+day.iso);
  if(!target)return;
  if(!dish){target.innerHTML='<p class="week-ingredients-empty">Noch keine Zutaten – wähle ein Abendessen.</p>';return;}
  const ingredients=Array.isArray(dish.ingredients)?dish.ingredients:[];
  if(!ingredients.length){target.innerHTML='<p class="week-ingredients-empty">Keine Zutaten hinterlegt</p>';return;}
  const factor=Math.max(1,Number(servings)||3)/(Number(dish.servings)||3);
  target.innerHTML='<strong class="week-ingredients-title">Zutaten</strong>'+ingredients.map(line=>{
    const item=parseShoppingIngredient(line,factor);
    const quantity=item.amount===null?"":formatIngredientQuantity(item);
    return '<label class="week-ingredient"><input type="checkbox" data-shopping-key="'+escapeHtml(item.key)+'" '+(shoppingChecks[item.key]?"checked":"")+'><span>'+escapeHtml(quantity+item.name)+'</span></label>';
  }).join("");
}
function getDishVisual(title){
  const value=String(title||"").toLocaleLowerCase("de-DE");
  if(/spaghetti|pasta|nudel|lasagne|carbonara/.test(value))return "🍝";
  if(/hähnchen|huhn|chicken|geflügel/.test(value))return "🍗";
  if(/kartoffel|gratin|auflauf/.test(value))return "🥘";
  if(/wrap|tortilla|burrito/.test(value))return "🌯";
  if(/curry|reis|asiatisch/.test(value))return "🍛";
  if(/salat|bowl/.test(value))return "🥗";
  if(/suppe|eintopf/.test(value))return "🍲";
  if(/pizza/.test(value))return "🍕";
  if(/fisch|lachs/.test(value))return "🐟";
  return "🍽️";
}
function getDishOptionValue(dish){return dish.is_private?"private:"+dish.id:dish.is_catalog?"catalog:"+dish.id:dish.id?"family:"+dish.id:"preview:"+dish.title;}
function findMealDish(meal,dishes){if(!meal)return null;if(meal.private_recipe_id){const own=dishes.find(dish=>dish.is_private&&dish.id===meal.private_recipe_id);if(own)return own;const snapshot=meal.private_recipe_snapshot;if(snapshot&&typeof snapshot==="object")return {...snapshot,id:snapshot.id||meal.private_recipe_id,is_private:true,is_catalog:false,image:snapshot.image_url||snapshot.image||null};}if(meal.catalog_recipe_id)return dishes.find(dish=>dish.is_catalog&&dish.id===meal.catalog_recipe_id)||null;if(meal.dish_id)return dishes.find(dish=>!dish.is_catalog&&dish.id===meal.dish_id)||null;return meal.preview_title?dishes.find(dish=>dish.title===meal.preview_title)||null:null;}
function renderWeekPlan(){
  const dates=getWeekDates(),first=dates[0].date,last=dates[dates.length-1].date;
  const format=date=>date.toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit",year:"numeric"});
  $("#week-label").textContent=format(first)+" – "+format(last);
  $("#week-day-range").textContent=weekDayCount===7?"Montag bis Sonntag":"Montag bis Freitag";
  $("#week-grid").classList.toggle("week-grid-seven",weekDayCount===7);
  const dishes=getWeekDishes();
  $("#week-grid").innerHTML=dates.map(day=>{
    const meal=currentWeekMeals.find(item=>item.planned_for===day.iso);
    const savedDish=findMealDish(meal,dishes);
    const hasDraft=Object.prototype.hasOwnProperty.call(weekDraftSelections,day.iso);
    const selectedValue=hasDraft?weekDraftSelections[day.iso]:(savedDish?getDishOptionValue(savedDish):"");
    const selectedDish=dishes.find(item=>getDishOptionValue(item)===selectedValue)||null;
    const privateDishes=dishes.filter(dish=>dish.is_private);
    const otherDishes=dishes.filter(dish=>!dish.is_private);
    const renderOptions=list=>list.map(dish=>'<option value="'+escapeHtml(getDishOptionValue(dish))+'" '+(selectedValue===getDishOptionValue(dish)?'selected':'')+'>'+escapeHtml(dish.title)+'</option>').join("");
    const options='<option value="">Noch kein Gericht ausgewählt</option>'+(privateDishes.length?'<optgroup label="Private Rezepte">'+renderOptions(privateDishes)+'</optgroup>':'')+'<optgroup label="Weitere Gerichte">'+renderOptions(otherDishes)+'</optgroup>';

    const servings=Math.max(1,Number(meal?.servings)||3);
    const recipeButton=selectedDish?'<button type="button" class="week-recipe-button" data-recipe-title="'+escapeHtml(selectedDish.title)+'" data-date="'+day.iso+'">Rezept ansehen →</button>':"";
    const ingredientMarkup=selectedDish&&Array.isArray(selectedDish.ingredients)&&selectedDish.ingredients.length?'<strong class="week-ingredients-title">Zutaten (für '+servings+' Personen)</strong>'+selectedDish.ingredients.map(line=>{
      const item=parseShoppingIngredient(line,servings/(Number(selectedDish.servings)||3));
      const quantity=item.amount===null?"":formatIngredientQuantity(item);
      return '<label class="week-ingredient"><input type="checkbox" data-shopping-key="'+escapeHtml(item.key)+'" '+(shoppingChecks[item.key]?"checked":"")+'><span>'+escapeHtml(quantity+item.name)+'</span></label>';
    }).join(""):'<p class="week-ingredients-empty">Wähle ein Gericht, um die Zutaten zu sehen.</p>';
    const title=selectedDish?escapeHtml(selectedDish.title):"Noch kein Gericht geplant";
    return '<article class="week-day"><div class="week-day-heading"><div class="week-day-heading-copy"><strong>'+day.name+'</strong><span>'+format(day.date)+'</span></div><button type="button" class="week-day-swap" data-swap-day="'+day.iso+'" aria-label="Gericht für '+day.name+' zufällig wechseln" title="Anderes Gericht zufällig auswählen">⇄</button></div><div class="week-dish-visual" aria-hidden="true">'+(selectedDish?.image?'<img src="'+escapeHtml(selectedDish.image)+'" alt="'+escapeHtml(selectedDish.title)+'" loading="lazy">':'<span>'+getDishVisual(selectedDish?.title)+'</span>')+'</div><h3 class="week-dish-title">'+title+'</h3><div class="week-servings-row"><span>Portionen:</span><div class="week-serving-control"><button type="button" data-serving-change="-1" aria-label="Eine Portion weniger">−</button><input class="week-servings" data-date="'+day.iso+'" type="number" min="1" max="30" value="'+servings+'" aria-label="Portionen für '+day.name+'"><button type="button" data-serving-change="1" aria-label="Eine Portion mehr">+</button></div></div>'+recipeButton+'<div class="week-edit-controls"><label>Gericht suchen<input class="week-dish-search" data-date="'+day.iso+'" type="search" placeholder="z. B. Spaghetti …" aria-label="Gericht für '+day.name+' suchen" autocomplete="off"></label><div class="week-dish-search-results" data-date="'+day.iso+'" aria-live="polite"><p class="week-search-hint">Tippe einen Gerichtenamen ein.</p></div><label>Oder Gericht aus der Liste wählen<select class="week-dish-select" data-date="'+day.iso+'">'+options+'</select></label></div><div class="week-ingredients" id="week-ingredients-'+day.iso+'">'+ingredientMarkup+'</div></article>';
  }).join("");
  $("#week-help").textContent=currentFamilyId?"Wählt für jeden Tag ein Gericht. Passt die Portionen an und hakt Zutaten direkt ab. Änderungen werden erst nach Klick auf „Wochenplan speichern“ übernommen.":"Vorschau: Zum dauerhaften Speichern bitte anmelden.";
  $("#save-week-plan").disabled=!currentFamilyId;
}
function renderRecipeDialog(dish,servings){
  const base=Number(dish.servings)||3;
  const factor=Math.max(1,Number(servings)||base)/base;
  $("#recipe-title").textContent=dish.title;
  const total=(Number(dish.prep_minutes)||0)+(Number(dish.cook_minutes)||0);
  $("#recipe-meta").textContent=[dish.category||"Familienrezept",total?"ca. "+total+" Minuten":""].filter(Boolean).join(" · ");
  const recipeImage=$("#recipe-image");
  if(dish.image){recipeImage.src=dish.image;recipeImage.alt="Zubereitetes Gericht: "+dish.title;recipeImage.hidden=false;}
  else{recipeImage.removeAttribute("src");recipeImage.alt="";recipeImage.hidden=true;}
  $("#recipe-servings").value=Math.max(1,Number(servings)||base);
  const ingredients=Array.isArray(dish.ingredients)?dish.ingredients:[];
  $("#recipe-ingredients").innerHTML=ingredients.length?'<ul class="recipe-ingredient-list">'+ingredients.map(line=>{
    const item=parseShoppingIngredient(line,factor);
    const amount=item.amount===null?"":formatIngredientQuantity(item);
    return '<li>'+escapeHtml(amount+item.name)+'</li>';
  }).join("")+'</ul>':'<p class="notice">Für dieses Gericht sind noch keine Zutaten hinterlegt.</p>';
  const instructions=String(dish.instructions||"").split(/\\n|(?<=\\.)\\s+(?=[A-ZÄÖÜ])/).map(step=>step.trim()).filter(Boolean);
  $("#recipe-instructions").innerHTML=instructions.length?instructions.map(step=>'<li>'+escapeHtml(step)+'</li>').join(""):'<li>Für dieses Gericht ist noch keine Zubereitungsanleitung hinterlegt.</li>';
  $("#recipe-panel").dataset.recipeTitle=dish.title;
  $("#recipe-panel").hidden=false;
}
function openRecipeForTitle(title,servings){
  const dishes=getWeekDishes();
  const dish=dishes.find(item=>item.title===title)||starterDishes.find(item=>item.title===title);
  if(dish)renderRecipeDialog(dish,servings);
}
$("#week-grid").addEventListener("click",event=>{
  const swapButton=event.target.closest(".week-day-swap");
  if(swapButton){
    const dayIso=swapButton.dataset.swapDay;
    const currentSelect=document.querySelector('.week-dish-select[data-date="'+dayIso+'"]');
    const currentValue=currentSelect?.value||weekDraftSelections[dayIso]||"";
    const usedValues=new Set([...document.querySelectorAll(".week-dish-select")].filter(select=>select.dataset.date!==dayIso&&select.value).map(select=>select.value));
    const prepLimit=getWeeklyPrepLimit();
    const candidates=uniqueWeekDishes(getWeekDishes()).filter(dish=>{
      const value=getDishOptionValue(dish),prep=Number(dish.prep_minutes)||0;
      return Array.isArray(dish.ingredients)&&dish.ingredients.length&&value!==currentValue&&!usedValues.has(value)&&(!prepLimit||prep<=prepLimit);
    });
    if(!candidates.length){$("#week-message").textContent="Für diesen Tag wurde kein anderes, noch nicht verwendetes Gericht innerhalb des Zeitprofils gefunden.";return;}
    const dish=candidates[Math.floor(Math.random()*candidates.length)];
    applyWeekDishSelection(dayIso,dish);
    const day=getWeekDates().find(item=>item.iso===dayIso);
    $("#week-message").textContent=(day?.name||"Das Gericht")+" wurde zufällig gewechselt. Die Einkaufsliste ist aktualisiert. Bitte Wochenplan speichern, um die Änderung dauerhaft zu übernehmen.";
    return;
  }
  const servingButton=event.target.closest("[data-serving-change]");
  if(servingButton){
    const input=servingButton.closest(".week-day")?.querySelector(".week-servings");
    if(input){input.value=Math.max(1,Math.min(30,(Number(input.value)||1)+Number(servingButton.dataset.servingChange)));input.dispatchEvent(new Event("change",{bubbles:true}));}
    return;
  }
  const button=event.target.closest(".week-recipe-button");
  if(!button)return;
  const day=button.dataset.date;
  const servings=Number(document.querySelector('.week-servings[data-date="'+day+'"]')?.value)||3;
  $("#recipe-panel").dataset.recipeDate=day;
  openRecipeForTitle(button.dataset.recipeTitle,servings);
});
$("#close-recipe").addEventListener("click",()=>{$("#recipe-panel").hidden=true;});
$("#recipe-panel").addEventListener("click",event=>{if(event.target.id==="recipe-panel")$("#recipe-panel").hidden=true;});
$("#recipe-servings").addEventListener("change",()=>{
  const title=$("#recipe-panel").dataset.recipeTitle;
  const servings=Math.max(1,Math.min(30,Number($("#recipe-servings").value)||1));
  const day=$("#recipe-panel").dataset.recipeDate;
  const weekInput=day?document.querySelector('.week-servings[data-date="'+day+'"]'):null;
  if(weekInput){weekInput.value=servings;weekInput.dispatchEvent(new Event("change",{bubbles:true}));}
  if(title)openRecipeForTitle(title,servings);
});
function uniqueWeekDishes(dishes){
  const unique=new Map();
  dishes.forEach(dish=>{
    const key=String(dish.title||"").trim().toLocaleLowerCase("de-DE").replace(/\s+/g," ");
    if(key&&!unique.has(key))unique.set(key,dish);
  });
  return [...unique.values()];
}
function applyWeekDishSelection(dayIso,dish){
  const day=getWeekDates().find(item=>item.iso===dayIso);
  const card=document.querySelector('.week-dish-search[data-date="'+dayIso+'"]')?.closest(".week-day");
  if(!day||!card)return;
  const selectedValue=dish?getDishOptionValue(dish):"";
  weekDraftSelections[dayIso]=selectedValue;
  const select=card.querySelector(".week-dish-select");
  if(select)select.value=selectedValue;
  const servings=card.querySelector(".week-servings");
  renderWeekIngredients(day,dish,servings?.value||3);
  const titleNode=card.querySelector(".week-dish-title"),visualNode=card.querySelector(".week-dish-visual");
  if(titleNode)titleNode.replaceChildren(document.createTextNode(dish?.title||"Noch kein Gericht geplant"));
  if(visualNode)visualNode.innerHTML=dish?.image?'<img src="'+escapeHtml(dish.image)+'" alt="'+escapeHtml(dish.title)+'" loading="lazy">':'<span>'+getDishVisual(dish?.title)+'</span>';
  let recipeButton=card.querySelector(".week-recipe-button");
  if(dish){
    if(!recipeButton){$("#week-ingredients-"+dayIso).insertAdjacentHTML("beforebegin",'<button type="button" class="week-recipe-button">Rezept ansehen →</button>');recipeButton=card.querySelector(".week-recipe-button");}
    if(recipeButton){recipeButton.dataset.recipeTitle=dish.title;recipeButton.dataset.date=dayIso;}
  }else if(recipeButton)recipeButton.remove();
  const search=card.querySelector(".week-dish-search"),results=card.querySelector(".week-dish-search-results");
  if(search)search.value="";
  if(results)results.innerHTML='<p class="week-search-hint">Tippe einen Gerichtenamen ein.</p>';
  renderShoppingList(false);
}
$("#week-grid").addEventListener("input",event=>{
  const search=event.target.closest(".week-dish-search");
  if(!search)return;
  const results=search.closest(".week-edit-controls")?.querySelector(".week-dish-search-results");
  if(!results)return;
  const term=search.value.trim().toLocaleLowerCase("de-DE");
  if(!term){results.innerHTML='<p class="week-search-hint">Tippe einen Gerichtenamen ein.</p>';return;}
  const dishes=uniqueWeekDishes(getWeekDishes());
  const matches=dishes.filter(dish=>String(dish.title||"").toLocaleLowerCase("de-DE").includes(term)).slice(0,12);
  results.innerHTML=matches.length?matches.map(dish=>'<button type="button" class="week-dish-result" data-week-dish-value="'+escapeHtml(getDishOptionValue(dish))+'" data-date="'+search.dataset.date+'">'+escapeHtml(dish.title)+'<span>Auswählen →</span></button>').join(""):'<p class="week-search-empty">Keine passenden Gerichte gefunden.</p>';
});
$("#week-grid").addEventListener("click",event=>{
  const result=event.target.closest(".week-dish-result");
  if(!result)return;
  const dishes=getWeekDishes();
  const dish=dishes.find(item=>getDishOptionValue(item)===result.dataset.weekDishValue);
  if(dish)applyWeekDishSelection(result.dataset.date,dish);
});
$("#week-grid").addEventListener("change",event=>{
  const select=event.target.closest(".week-dish-select");
  if(select){
    const dishes=getWeekDishes();
    const dish=dishes.find(item=>getDishOptionValue(item)===select.value)||null;
    applyWeekDishSelection(select.dataset.date,dish);
    const searchField=select.closest(".week-day")?.querySelector(".week-dish-search");
    if(searchField){searchField.value="";searchField.dispatchEvent(new Event("input",{bubbles:true}));}
    return;
  }
  const control=event.target.closest(".week-servings");
  if(!control)return;
  const day=getWeekDates().find(item=>item.iso===control.dataset.date);
  if(!day)return;
  const dishes=getWeekDishes();
  const dish=dishes.find(item=>getDishOptionValue(item)===weekDraftSelections[day.iso])||null;
  renderWeekIngredients(day,dish,control.value||3);
  renderShoppingList(false);
});
async function loadWeekPlan(){
  if(!currentFamilyId){currentWeekMeals=[];renderWeekPlan();return;}
  if(!weekAvailableDishes.length)await loadWeekDishes();
  const dates=getWeekDates(7);
  const {data,error}=await supabaseClient.from("weekly_meals").select("id,dish_id,catalog_recipe_id,private_recipe_id,private_recipe_snapshot,planned_for,servings").eq("family_id",currentFamilyId).eq("meal_slot","dinner").gte("planned_for",dates[0].iso).lte("planned_for",dates[6].iso);
  if(error){$("#week-message").textContent="Wochenplan konnte nicht geladen werden: "+error.message;return;}
  currentWeekMeals=data||[];renderWeekPlan();
}
const PANTRY_INGREDIENT_PATTERN=/\b(?:mehl|öl|olivenöl|sonnenblumenöl|salz|pfeffer|zucker|paprikapulver|currypulver|oregano|basilikum|thymian|muskat|zimt|essig|brühe|gemüsebrühe|wasser|hefeflocken)\b/i;
const MAIN_INGREDIENT_PATTERN=/\b(?:hackfleisch\w*|rinderhack\w*|hahnchen\w*|huhn\w*|pute\w*|schwein\w*|schnitzel\w*|rindfleisch\w*|gulasch\w*|wurst\w*|bratwurst\w*|würstchen\w*|speck\w*|schinken\w*|lachs\w*|fisch\w*|thunfisch\w*|kabeljau\w*|forelle\w*|garnelen\w*|tofu|halloumi|feta|mozzarella|eier?|ei)\b/i;
// Gemüsegerichte: Das titelgebende Gemüse zählt als Hauptzutat, nicht nur als Beilage.
function cleanIngredientName(line){return parseShoppingIngredient(line,1).name.trim();}
function ingredientImportance(ingredient,dish){
  const value=normalizeOfferText(ingredient),title=normalizeOfferText(dish.title);
  if(PANTRY_INGREDIENT_PATTERN.test(value))return "pantry";
  if(MAIN_INGREDIENT_PATTERN.test(value))return "main";
  if(/(?:blumenkohl|brokkoli|zucchini|aubergine|kürbis|champignon|pilz)/.test(value)&&title.includes(value))return "main";
  if(/kartoffel/.test(value)&&/kartoffel|gratin|wedges|pommes|eintopf|bauernomelett/.test(title))return "main";
  if(/(?:reis|nudel|spaghetti|penne|gnocchi|lasagneplatten|tortilla)/.test(value)&&/(?:reis|nudel|pasta|spaghetti|penne|gnocchi|lasagne|wrap|tortilla|bowl)/.test(title))return "main";
  if(/(?:käse|kaese|sahne|kokosmilch|joghurt|quark)/.test(value)&&/(?:käse|kaese|feta|carbonara|käsesuppe|kaesesuppe)/.test(title))return "main";
  return "complement";
}
function dishIngredientRecords(dish){
  return (Array.isArray(dish.ingredients)?dish.ingredients:[]).map(line=>({line,name:cleanIngredientName(line)})).filter(item=>item.name);
}
function getRecipeOfferQueries(dishes){
  const frequency=new Map();
  dishes.forEach(dish=>dishIngredientRecords(dish).forEach(item=>{
    const category=ingredientImportance(item.name,dish);if(category==="pantry")return;
    const key=normalizeOfferKey(item.name);if(!key)return;
    const current=frequency.get(key)||{name:item.name,weight:0,count:0};
    current.weight+=category==="main"?3:1;current.count++;frequency.set(key,current);
  }));
  return [...frequency.values()].sort((a,b)=>b.weight-a.weight||b.count-a.count||a.name.localeCompare(b.name,"de")).slice(0,24).map(item=>item.name);
}
function offerReliability(candidate){
  if(candidate.offerValidity?.status==="unclear")return 0.35;
  const regionality=String(candidate.regionality||"");
  if(regionality==="not_confirmed_for_neuruppin")return 0.3;
  if(regionality.includes("not_independently_verified"))return 0.8;
  if(regionality.includes("regional_page"))return 0.85;
  if(candidate.sourceScope==="local_store")return 1;
  if(candidate.sourceScope==="regional_prospect")return 0.8;
  return 0.65;
}
function scoreDishAgainstOffers(dish,candidates){
  const ingredients=dishIngredientRecords(dish);
  if(!ingredients.length)return {score:0,matched:[],mainMatched:[],markets:[],marketScore:0,coverageRecords:[]};
  const matches=findOfferMatches(ingredients.map(item=>item.name),candidates);
  const ingredientScores=ingredients.map(item=>{
    const category=ingredientImportance(item.name,dish);
    const matching=matches.filter(match=>(match.matchedIngredients||[]).some(name=>normalizeOfferKey(name)===normalizeOfferKey(item.name)));
    const byMarket=new Map();
    matching.forEach(match=>{
      const market=canonicalFoodMerchant(match.sourceName||match.sourceId);
      if(market)byMarket.set(market,Math.max(byMarket.get(market)||0,offerReliability(match)));
    });
    return {...item,category,byMarket,matched:byMarket.size>0};
  });
  const markets=[...new Set(ingredientScores.flatMap(item=>[...item.byMarket.keys()]))];
  const marketSets=markets.map(name=>[name]);
  for(let i=0;i<markets.length;i++)for(let j=i+1;j<markets.length;j++)marketSets.push([markets[i],markets[j]]);
  const coverageFor=set=>{
    const groups={main:[],complement:[],pantry:[]};
    ingredientScores.forEach(item=>groups[item.category].push(set.reduce((best,market)=>Math.max(best,(item.byMarket instanceof Map ? item.byMarket.get(market) : 0)||0),0)));
    const weights={main:0.6,complement:0.3,pantry:0.1};let total=0,weightTotal=0;
    Object.keys(groups).forEach(category=>{if(!groups[category].length)return;const coverage=groups[category].reduce((sum,value)=>sum+value,0)/groups[category].length;total+=coverage*weights[category];weightTotal+=weights[category];});
    return weightTotal?total/weightTotal:0;
  };
  const ranked=marketSets.map(set=>({set,score:coverageFor(set)})).sort((a,b)=>b.score-a.score||a.set.length-b.set.length);
  const best=ranked[0]||{set:[],score:0};
  return {score:Math.round(best.score*100),matched:ingredientScores.filter(item=>item.matched).map(item=>item.name),mainMatched:ingredientScores.filter(item=>item.category==="main"&&item.matched).map(item=>item.name),markets:best.set,offerCount:matches.length,coverageRecords:ingredientScores.map(item=>({name:item.name,category:item.category,byMarket:item.byMarket}))};
}
function scoreMarketCoverage(ingredients,set){
  const groups={main:[],complement:[],pantry:[]};
  ingredients.forEach(item=>groups[item.category||"complement"].push(set.reduce((best,market)=>Math.max(best,(item.byMarket instanceof Map ? item.byMarket.get(market) : 0)||0),0)));
  const weights={main:0.6,complement:0.3,pantry:0.1};let total=0,weightTotal=0;
  Object.keys(groups).forEach(category=>{
    if(!groups[category].length)return;
    total+=(groups[category].reduce((sum,value)=>sum+value,0)/groups[category].length)*weights[category];
    weightTotal+=weights[category];
  });
  return weightTotal?total/weightTotal:0;
}
function rankIngredientMarketSets(ingredients){
  const markets=[...new Set(ingredients.flatMap(item=>[...item.byMarket.keys()]))];
  const sets=markets.map(name=>[name]);
  for(let i=0;i<markets.length;i++)for(let j=i+1;j<markets.length;j++)sets.push([markets[i],markets[j]]);
  return sets.map(set=>({set,score:scoreMarketCoverage(ingredients,set)}))
    .sort((a,b)=>b.score-a.score||a.set.length-b.set.length);
}
function buildShoppingDayPlan(matches,ingredientRecords,days=getWeekDates()){
 const records=ingredientRecords||[];
 const datedMatches=(matches||[]).filter(match=>["active","upcoming"].includes(match.offerValidity?.status));
 const unclearCount=(matches||[]).filter(match=>match.offerValidity?.status==="unclear").length;
 const evaluate=day=>{
  const date=day.iso;
  const available=datedMatches.filter(match=>{
   const from=offerDateStorageValue(match.offerValidity?.from),until=offerDateStorageValue(match.offerValidity?.until);
   return (!from||date>=from)&&(!until||date<=until);
  });
  const coverage=new Map();
  available.forEach(match=>{
   const merchant=canonicalFoodMerchant(match.sourceName||match.sourceId)||match.sourceName||"";
   (match.matchedIngredients||[]).forEach(name=>{
    const key=normalizeOfferKey(name);
    if(!key)return;
    const value=offerReliability(match);
    const current=coverage.get(key)||{value:0,markets:new Set()};
    current.value=Math.max(current.value,value);
    if(merchant)current.markets.add(merchant);
    coverage.set(key,current);
   });
  });
  const groups={main:[],complement:[],pantry:[]};
  records.forEach(record=>groups[record.category||"complement"].push(coverage.get(normalizeOfferKey(record.name))?.value||0));
  const weights={main:0.6,complement:0.3,pantry:0.1};
  let score=0,weightTotal=0;
  Object.keys(groups).forEach(category=>{if(!groups[category].length)return;score+=(groups[category].reduce((a,b)=>a+b,0)/groups[category].length)*weights[category];weightTotal+=weights[category];});
  const covered=[...coverage.entries()].filter(([,value])=>value.value>0).map(([key])=>key);
  const markets=[...new Set(available.map(match=>canonicalFoodMerchant(match.sourceName||match.sourceId)).filter(Boolean))];
  return {day,available,covered:new Set(covered),score:weightTotal?score/weightTotal:0,markets};
 };
 const evaluated=(days||[]).map(evaluate).filter(item=>item.available.length).sort((a,b)=>b.score-a.score||b.covered.size-a.covered.size||b.day.date-a.day.date);
 if(!evaluated.length)return {days:[],unclearCount,reason:"Für die ausgewählte Woche liegen keine eindeutig datierten Angebote vor."};
 const first=evaluated[0];
 const sameResult=(a,b)=>Math.round(a.score*100)===Math.round(b.score*100)&&a.covered.size===b.covered.size&&a.available.length===b.available.length&&[...a.markets].sort().join("|")===[...b.markets].sort().join("|")&&[...a.covered].sort().join("|")===[...b.covered].sort().join("|");
 const equallyGoodDays=evaluated.filter(item=>sameResult(item,first));
 let chosen=equallyGoodDays;
 let bestPair=null;
 for(let i=0;i<evaluated.length;i++)for(let j=i+1;j<evaluated.length;j++){
  const a=evaluated[i],b=evaluated[j],union=new Set([...a.covered,...b.covered]);
  const extra=[...union].filter(key=>!a.covered.has(key)).length;
  const score=records.length?records.reduce((sum,record)=>{
   const key=normalizeOfferKey(record.name),covered=union.has(key)?1:0;
   return sum+covered*(record.category==="main"?0.6:record.category==="pantry"?0.1:0.3);
  },0)/Math.max(0.0001,records.reduce((sum,record)=>sum+(record.category==="main"?0.6:record.category==="pantry"?0.1:0.3),0)):0;
  const mainExtra=records.some(record=>record.category==="main"&&union.has(normalizeOfferKey(record.name))&&!a.covered.has(normalizeOfferKey(record.name)));
  if((extra>=2||mainExtra)&&score>=first.score+0.08&&(!bestPair||score>bestPair.score))bestPair={days:[a,b],score,extra};
 }
 if(bestPair)chosen=bestPair.days;
 return {days:chosen,unclearCount,reason:bestPair?"Zwei Einkaufstage lohnen sich, weil dadurch deutlich mehr Zutaten von zeitlich unterschiedlichen Angeboten abgedeckt werden.":equallyGoodDays.length>1?"Mehrere Tage liefern dasselbe beste Ergebnis; du kannst flexibel einen davon wählen.":"Ein Einkaufstag reicht aus; ein zweiter Termin bringt keinen ausreichenden Zusatznutzen."};
}
function scoreWeeklyMarketSet(weeklySelections,candidates){
  const ingredients=new Map();
  weeklySelections.forEach(selection=>{
    dishIngredientRecords(selection.dish).forEach(item=>{
      const key=normalizeOfferKey(item.name),category=ingredientImportance(item.name,selection.dish);
      if(!key)return;
      const current=ingredients.get(key)||{name:item.name,category,byMarket:new Map()};
      if(category==="main"||(category==="complement"&&current.category==="pantry"))current.category=category;
      ingredients.set(key,current);
    });
  });
  const records=[...ingredients.values()];
  const matches=deduplicateOfferMatches(findOfferMatches(records.map(item=>item.name),candidates));
  const merchants=buildMerchantOfferSummary(matches,records);
  const recommendation=buildTwoMerchantRecommendation(merchants,records);
  const markets=[recommendation?.firstMarket?.name,recommendation?.secondMarket?.name].filter(Boolean);
  const covered=records.filter(record=>matches.some(match=>{
    const market=canonicalFoodMerchant(match.sourceName||match.sourceId);
    return markets.includes(market)&&(match.matchedIngredients||[]).some(name=>normalizeOfferKey(name)===normalizeOfferKey(record.name));
  }));
  const mainTotal=records.filter(item=>item.category==="main").length;
  return {markets,score:Math.round((recommendation?.weightedCoverage||0)*100),coveredCount:covered.length,totalCount:records.length,mainCovered:covered.filter(item=>item.category==="main").length,mainTotal};
}
function weeklyMainIngredientFamilies(item){
  const records=(item.score?.coverageRecords||[]).filter(record=>record.category==="main");
  const names=records.length?records.map(record=>record.name):[item.dish.category||"Sonstiges"];
  const families=new Set();
  names.forEach(name=>{
    const value=normalizeOfferText(name);
    if(/\b(?:reis|basmatireis|milchreis|parboiledreis|langkornreis)\b/.test(value))families.add("reis");
    else if(/\b(?:nudeln|pasta|spaghetti|penne|fusilli|gnocchi|lasagne)\b/.test(value))families.add("pasta");
    else if(/\b(?:kartoffel|kartoffeln)\b/.test(value))families.add("kartoffeln");
    else if(/\b(?:hackfleisch|hack|rinderhack)\b/.test(value))families.add("hackfleisch");
    else if(/\b(?:hähnchen|huhn|pute|putenbrust)\b/.test(value))families.add("gefluegel");
    else if(/\b(?:rindfleisch|rind|gulasch)\b/.test(value))families.add("rind");
    else if(/\b(?:fisch|lachs|kabeljau|forelle|thunfisch)\b/.test(value))families.add("fisch");
    else families.add(value||"sonstiges");
  });
  return [...families];
}
function selectWeeklyDishes(dishes,offerScores,count){
  // Hauptzutaten-Familien einmalig vorberechnen. Die frühere Version berechnete
  // diese Werte für jedes Kandidatenpaar erneut und blockierte damit den Browser.
  const pool=dishes
    .filter(dish=>Array.isArray(dish.ingredients)&&dish.ingredients.length)
    .map(dish=>{
      const item={dish,score:offerScores.get(getDishOptionValue(dish))||{score:0,mainMatched:[],markets:[],coverageRecords:[]}};
      item.families=weeklyMainIngredientFamilies(item);
      return item;
    });
  const beamWidth=24;
  const evaluate=selected=>{
    const ingredientMap=new Map();
    selected.forEach(({score})=>(score.coverageRecords||[]).forEach(item=>{
      const key=normalizeOfferKey(item.name);
      if(!key)return;
      const current=ingredientMap.get(key)||{name:item.name,category:item.category,byMarket:new Map()};
      if(item.category==="main"||(item.category==="complement"&&current.category==="pantry"))current.category=item.category;
      (item.byMarket instanceof Map?item.byMarket:new Map()).forEach((value,market)=>{
        current.byMarket.set(market,Math.max(current.byMarket.get(market)||0,value||0));
      });
      ingredientMap.set(key,current);
    }));
    const records=[...ingredientMap.values()];
    const marketCoverage=rankIngredientMarketSets(records)[0]?.score||0;
    const averageOfferFit=selected.length?selected.reduce((sum,item)=>sum+(Number(item.score.score)||0)/100,0)/selected.length:0;
    const categories=new Set(selected.map(item=>item.dish.category||"Sonstiges"));
    const mainKeys=selected.map(item=>item.score.mainMatched?.[0]||item.dish.category||"Sonstiges");
    const categoryDiversity=selected.length?categories.size/selected.length:0;
    const mainDiversity=selected.length?new Set(mainKeys).size/selected.length:0;
    const diversity=(categoryDiversity+mainDiversity)/2;
    const prepAverage=selected.length?selected.reduce((sum,item)=>sum+(Number(item.dish.prep_minutes)||0),0)/selected.length:0;
    const total=marketCoverage*0.55+averageOfferFit*0.25+diversity*0.20;
    return {total,marketCoverage,averageOfferFit,diversity,prepAverage};
  };
  let beam=[{selected:[],used:new Set(),familyCounts:new Map(),metrics:evaluate([])}];
  for(let day=0;day<count;day++){
    const expanded=[];
    beam.forEach(state=>{
      // Entspricht der bisherigen Regel: solange es noch eine nicht übernutzte
      // Zutatenfamilie gibt, Kandidaten aus bereits zweimal genutzten Familien auslassen.
      const alternatives=pool.filter(candidate=>
        !candidate.families.some(family=>(state.familyCounts.get(family)||0)>=2)
      );
      const candidates=alternatives.length?alternatives:pool;
      candidates.forEach(candidate=>{
        const id=getDishOptionValue(candidate.dish);
        if(state.used.has(id))return;
        const selected=[...state.selected,candidate];
        const used=new Set(state.used);used.add(id);
        const familyCounts=new Map(state.familyCounts);
        candidate.families.forEach(family=>familyCounts.set(family,(familyCounts.get(family)||0)+1));
        expanded.push({selected,used,familyCounts,metrics:evaluate(selected)});
      });
    });
    expanded.sort((a,b)=>
      b.metrics.total-a.metrics.total||
      b.metrics.marketCoverage-a.metrics.marketCoverage||
      b.metrics.averageOfferFit-a.metrics.averageOfferFit||
      b.metrics.diversity-a.metrics.diversity||
      a.metrics.prepAverage-b.metrics.prepAverage||
      a.selected.map(item=>item.dish.title).join("|").localeCompare(b.selected.map(item=>item.dish.title).join("|"),"de")
    );
    beam=expanded.slice(0,beamWidth);
    if(!beam.length)break;
  }
  return (beam[0]?.selected||[]).map((item,dayIndex)=>({...item,dayIndex}));
}
let weekSuggestions=[];
let lastWeeklyOfferSnapshot=null;
async function fetchOfferSourcesInBatches(zip,queries,batchSize=8){
  const unique=[...new Set((queries||[]).map(value=>String(value||"").trim()).filter(Boolean))];
  const merged=new Map();
  for(let offset=0;offset<unique.length;offset+=batchSize){
    const batch=unique.slice(offset,offset+batchSize);
    const {data,error}=await supabaseClient.functions.invoke("offer-source-v2",{body:{zip,queries:batch}});
    if(error)throw error;
    const results=Array.isArray(data?.results)?data.results:[];
    results.forEach(source=>{
      const key=String(source.id||source.name||("source-"+merged.size));
      if(!merged.has(key))merged.set(key,{...source,candidates:[]});
      const target=merged.get(key);
      target.reachable=Boolean(target.reachable||source.reachable);
      target.candidates.push(...(Array.isArray(source.candidates)?source.candidates:[]));
      if(source.checkedAt)target.checkedAt=source.checkedAt;
      if(source.location)target.location=source.location;
      if(source.dateDiagnostics){
        const prior=target.dateDiagnostics||{};
        const next=source.dateDiagnostics;
        target.dateDiagnostics={
          candidateCount:(prior.candidateCount||0)+(next.candidateCount||0),
          candidatesWithValidityText:(prior.candidatesWithValidityText||0)+(next.candidatesWithValidityText||0),
          candidatesWithDateFields:(prior.candidatesWithDateFields||0)+(next.candidatesWithDateFields||0),
          candidatesWithDateInContext:(prior.candidatesWithDateInContext||0)+(next.candidatesWithDateInContext||0),
          pageTextDateMentions:(prior.pageTextDateMentions||0)+(next.pageTextDateMentions||0),
          pageDateExamples:[...(prior.pageDateExamples||[]),...(next.pageDateExamples||[])].slice(0,8),
          candidateDateExamples:[...(prior.candidateDateExamples||[]),...(next.candidateDateExamples||[])].slice(0,5),
          candidateFieldExamples:[...(prior.candidateFieldExamples||[]),...(next.candidateFieldExamples||[])].slice(0,8)
        };
      }
      const validityTexts=[target.validityText,source.validityText].filter(Boolean);
      if(validityTexts.length)target.validityText=[...new Set(validityTexts)].join(" · ");
      const previews=[target.preview,source.preview].filter(Boolean);
      if(previews.length)target.preview=[...new Set(previews)].join(" · ").slice(0,5000);
      if(source.error&&!target.error)target.error=source.error;
    });
  }
  return [...merged.values()].map(source=>{
    const seen=new Set();
    source.candidates=source.candidates.filter(candidate=>{
      const key=[candidate.sourceId,candidate.productName||candidate.name,candidate.price,candidate.currency,candidate.sourceUrl,candidate.retailerId].map(value=>String(value??"").toLocaleLowerCase("de-DE")).join("|");
      if(seen.has(key))return false;
      seen.add(key);return true;
    });
    source.candidateCount=source.candidates.length;
    return source;
  });
}
async function generateWeeklySuggestions(){
  const button=$("#generate-week-suggestions"),message=$("#week-message"),results=$("#week-suggestion-results");
  if(!supabaseClient){message.textContent="Der Angebotsdienst ist nicht erreichbar. Bitte Seite neu laden.";return;}
  button.disabled=true;button.setAttribute("aria-busy","true");results.innerHTML="";
  const loading=$("#week-suggestion-loading");
  const setLoading=text=>{if(loading){loading.textContent=text;loading.hidden=!text;}};
  try{
    setLoading("Rezeptsammlung wird geladen …");
    message.textContent="Rezeptsammlung wird geladen …";
    const dishes=await loadWeekDishes();
    const prepLimit=getWeeklyPrepLimit();
    const eligible=dishes.filter(dish=>Array.isArray(dish.ingredients)&&dish.ingredients.length&&(!prepLimit||Number(dish.prep_minutes??0)<=prepLimit));
    if(eligible.length<weekDayCount)throw new Error("Es gibt noch nicht genügend Rezepte mit vollständigen Zutaten innerhalb des gewählten Zeitprofils („"+getWeeklyPrepProfileLabel()+"“).");
    const zip=$("#offer-search-zip")?.value.trim()||"16816";
    if(!/^\d{5}$/.test(zip))throw new Error("Bitte eine gültige fünfstellige Postleitzahl eingeben.");
    const queries=getRecipeOfferQueries(eligible);
    setLoading("Angebote für wichtige Zutaten werden bei den Prospektquellen gesucht …");
    message.textContent="Angebote für wichtige Zutaten werden geprüft …";
    let sources=[],offerSearchWarning="";
    try{
      sources=await fetchOfferSourcesInBatches(zip,queries,8);
      if(!sources.length)offerSearchWarning="Die Angebotsquellen haben aktuell keine auswertbaren Ergebnisse geliefert.";
    }catch(offerError){
      console.warn("Angebotssuche fehlgeschlagen; Wochenvorschläge werden ohne Angebotswertung erstellt:",offerError);
      offerSearchWarning="Die Angebotssuche war gerade nicht verfügbar. Die Gerichte wurden deshalb ohne Angebotswertung ausgewählt.";
    }
    setLoading("Passende Gerichte werden zusammengestellt …");
    const offerDateResult=enrichAndFilterOfferCandidates(sources);const candidates=offerDateResult.candidates.map(candidate=>({...candidate,sourceName:canonicalFoodMerchant(candidate.publisherName||candidate.sourceName||"")||candidate.publisherName||candidate.sourceName||candidate.sourceId,sourceScope:candidate.sourceScope,sourceReachable:candidate.sourceReachable}));
    const scores=new Map(eligible.map(dish=>[getDishOptionValue(dish),scoreDishAgainstOffers(dish,candidates)]));
    weekSuggestions=selectWeeklyDishes(eligible,scores,weekDayCount);
    if(weekSuggestions.length<weekDayCount)throw new Error("Es konnten nicht genügend unterschiedliche Gerichte vorgeschlagen werden.");
    let weeklyRecommendationCandidates=candidates;let weeklyOfferDateStats=offerDateResult;
    const selectedWeekQueries=[...new Set(weekSuggestions.flatMap(selection=>dishIngredientRecords(selection.dish).map(item=>item.name)).filter(Boolean))];
    try{
      const weekOfferSources=await fetchOfferSourcesInBatches(zip,selectedWeekQueries,8);
      if(weekOfferSources.length){
        const weekOfferDateResult=enrichAndFilterOfferCandidates(weekOfferSources);
        weeklyOfferDateStats=weekOfferDateResult;
        weeklyRecommendationCandidates=weekOfferDateResult.candidates.map(candidate=>({...candidate,sourceName:canonicalFoodMerchant(candidate.publisherName||candidate.sourceName||"")||candidate.publisherName||candidate.sourceName||candidate.sourceId,sourceScope:candidate.sourceScope,sourceReachable:candidate.sourceReachable}));
        weekSuggestions=weekSuggestions.map(selection=>({...selection,score:scoreDishAgainstOffers(selection.dish,weeklyRecommendationCandidates)}));
      }else{
        offerSearchWarning+=(offerSearchWarning?" ":"")+"Die gezielte Angebotsprüfung für die ausgewählte Woche lieferte keine Ergebnisse; die erste Auswertung wird verwendet.";
      }
    }catch(weekOfferError){
      console.warn("Gezielte Wochen-Angebotsprüfung fehlgeschlagen:",weekOfferError);
      offerSearchWarning+=(offerSearchWarning?" ":"")+"Die gezielte Angebotsprüfung war nicht verfügbar; die erste Auswertung wird verwendet.";
    }
    const weeklyMarketRecommendation=scoreWeeklyMarketSet(weekSuggestions,weeklyRecommendationCandidates);
    lastWeeklyOfferSnapshot={zip,ingredientKey:offerIngredientSetKey(selectedWeekQueries),planKey:weekSuggestions.map(item=>getDishOptionValue(item.dish)).sort().join("|"),candidates:weeklyRecommendationCandidates,dateStats:weeklyOfferDateStats,recommendation:weeklyMarketRecommendation,createdAt:Date.now()};
    const weeklyMarketLabel=weeklyMarketRecommendation.markets.length?weeklyMarketRecommendation.markets.join(" + "):"Kein eindeutiger Markt-Treffer";
    results.innerHTML='<section class="week-market-recommendation"><strong>Empfohlene Märkte für die gesamte Woche</strong><p>'+escapeHtml(weeklyMarketLabel)+' · '+weeklyMarketRecommendation.score+' % gewichtete Angebotsabdeckung · '+weeklyMarketRecommendation.mainCovered+' von '+weeklyMarketRecommendation.mainTotal+' Hauptzutaten mit passendem Angebot</p></section><div class="week-suggestion-heading><div><strong>Deine Wochenvorschläge</strong><span>'+weekSuggestions.length+' Gerichte · Hauptzutaten werden stärker gewichtet</span></div><small>Bewertung: 60 % Hauptzutaten · 30 % Ergänzungen · 10 % Vorrat</small></div><div class="week-suggestion-list">'+weekSuggestions.map(item=>{
      const score=item.score.score,main=item.score.mainMatched.length?item.score.mainMatched.join(", "):"Noch kein passender Hauptzutaten-Treffer",market=item.score.markets.length?item.score.markets.join(" + "):"Kein eindeutiger Markt-Treffer";
      return '<article class="week-suggestion-card"><div class="week-suggestion-card-main"><span class="week-suggestion-day">'+getWeekDates()[item.dayIndex].name+'</span><strong>'+escapeHtml(item.dish.title)+'</strong><small>'+escapeHtml(item.dish.category||"Familiengericht")+' · '+(Number(item.dish.prep_minutes)||0)+' Min. Vorbereitung · '+(Number(item.dish.cook_minutes)||0)+' Min. Garzeit</small><p><b>'+score+' % Angebots-Passung</b> · Hauptzutaten: '+escapeHtml(main)+'</p><small>Passende Märkte: '+escapeHtml(market)+'</small></div><span class="week-suggestion-score">'+score+' %</span></article>';
    }).join("")+'</div><p class="week-suggestion-footnote">Angebotsfunde sind Vorschläge aus Prospektquellen; regionale Verfügbarkeit bitte vor dem Einkauf prüfen. Die Vorschläge werden erst nach deiner Übernahme eingesetzt und erst mit „Wochenplan speichern“ dauerhaft gespeichert.</p><button type="button" class="button button-green" id="apply-week-suggestions">Vorschläge in den Wochenplan übernehmen</button>';
    const reachable=sources.filter(source=>source.reachable).length;
    message.textContent=weekSuggestions.length+" passende Gerichte vorgeschlagen · "+queries.length+" wichtige Zutaten gesucht · "+reachable+" von "+sources.length+" Quellen erreichbar."+(offerSearchWarning?" "+offerSearchWarning:"");
  }catch(error){console.error("Wochenvorschläge fehlgeschlagen:",error);message.textContent=error.message||"Die Wochenvorschläge konnten nicht erstellt werden.";}
  finally{setLoading("");button.disabled=false;button.removeAttribute("aria-busy");}
}
$("#generate-week-suggestions").addEventListener("click",generateWeeklySuggestions);
$("#week-suggestion-results").addEventListener("click",event=>{
  if(event.target.id!=="apply-week-suggestions")return;
  weekSuggestions.forEach(item=>{const day=getWeekDates()[item.dayIndex];if(day)applyWeekDishSelection(day.iso,item.dish);});
  $("#week-suggestion-results").innerHTML='<p class="notice">Die Vorschläge wurden in euren Wochenplan übernommen. Prüft die Gerichte und speichert anschließend den Wochenplan.</p>';
  $("#week-message").textContent="Vorschläge übernommen – noch nicht dauerhaft gespeichert.";
});

$("#show-week-plan").addEventListener("click",async()=>{
  setQuickNavActive("week");
  $("#weekly-section").hidden=false;
  try{await loadWeekDishes();if(currentFamilyId)await loadWeekPlan();else{currentWeekMeals=[];renderWeekPlan();}}
  catch(error){$("#week-message").textContent=error.message||"Gerichte konnten nicht geladen werden.";renderWeekPlan();}
  $("#weekly-section").scrollIntoView({behavior:"smooth",block:"start"});
});
$("#week-day-count").value=String(weekDayCount);
$("#week-prep-profile").value=localStorage.getItem("familyPlannerPrepProfile")||"30";
$("#week-prep-profile").addEventListener("change",event=>localStorage.setItem("familyPlannerPrepProfile",event.target.value));
$("#week-day-count").addEventListener("change",event=>{weekDayCount=Number(event.target.value)===7?7:5;localStorage.setItem("familyPlannerWeekDayCount",String(weekDayCount));renderWeekPlan();});
$("#previous-week").addEventListener("click",async()=>{weekOffset--;if(currentFamilyId)await loadWeekPlan();else renderWeekPlan();});
$("#next-week").addEventListener("click",async()=>{weekOffset++;if(currentFamilyId)await loadWeekPlan();else renderWeekPlan();});
$("#save-week-plan").addEventListener("click",async()=>{
  if(!currentFamilyId||!currentUser){$("#week-message").textContent="Bitte zuerst anmelden.";return;}
  const dates=getWeekDates();
  const meals=dates.map(day=>{
    const select=document.querySelector('.week-dish-select[data-date="'+day.iso+'"]');
    const servings=document.querySelector('.week-servings[data-date="'+day.iso+'"]');
    return {day,dishId:select?.value||"",servings:Math.max(1,Math.min(30,Number(servings?.value)||3))};
  }).filter(item=>item.dishId);
  const invalid=meals.find(item=>!getWeekDishes().some(dish=>getDishOptionValue(dish)===item.dishId));
  if(invalid){$("#week-message").textContent="Bitte zuerst anmelden und eure Gerichte laden.";return;}
  const button=$("#save-week-plan");button.disabled=true;$("#week-message").textContent="Speichere Wochenplan …";
  const {error:deleteError}=await supabaseClient.from("weekly_meals").delete().eq("family_id",currentFamilyId).eq("meal_slot","dinner").gte("planned_for",dates[0].iso).lte("planned_for",dates[dates.length-1].iso);
  if(deleteError){button.disabled=false;$("#week-message").textContent="Speichern fehlgeschlagen: "+deleteError.message;return;}
  let insertError=null;
  if(meals.length){
    const {error}=await supabaseClient.from("weekly_meals").insert(meals.map(item=>{const isCatalog=item.dishId.startsWith("catalog:"),isPrivate=item.dishId.startsWith("private:");const id=item.dishId.replace(/^(catalog|family|private|preview):/,"");const dish=getWeekDishes().find(entry=>getDishOptionValue(entry)===item.dishId);const snapshot=isPrivate&&dish?{id:dish.id,title:dish.title,description:dish.description,category:dish.category,prep_minutes:dish.prep_minutes,cook_minutes:dish.cook_minutes,servings:dish.servings,ingredients:dish.ingredients,instructions:dish.instructions,image_url:dish.image_url||dish.image||null}:null;return {family_id:currentFamilyId,dish_id:isCatalog||isPrivate?null:id,catalog_recipe_id:isCatalog?id:null,private_recipe_id:isPrivate?id:null,private_recipe_snapshot:snapshot,planned_for:item.day.iso,meal_slot:"dinner",servings:item.servings,created_by:currentUser.id};}));
    insertError=error;
  }
  button.disabled=false;
  if(insertError){$("#week-message").textContent="Der Plan konnte nicht vollständig gespeichert werden: "+insertError.message;return;}
  $("#week-message").textContent=meals.length+" Abendessen gespeichert.";
  weekDraftSelections={};
  await loadWeekPlan();
  renderShoppingList(false,true);
});

function formatIngredientAmount(amount,unit){
  if(amount===null||amount===undefined||!Number.isFinite(Number(amount)))return "";
  const value=Number(amount);
  const normalized=String(unit||"").toLowerCase().replace(/\./g,"");
  const countUnits=["","stück","stk","dose","dosen","packung","packungen"];
  if(["g","ml"].includes(normalized)){
    return (value>0?Math.max(1,Math.round(value)):0).toLocaleString("de-DE");
  }
  if(countUnits.includes(normalized)){
    return (value>0?Math.max(1,Math.round(value)):0).toLocaleString("de-DE");
  }
  if(["el","tl"].includes(normalized)){
    const quarters=Math.round(value*4),whole=Math.floor(quarters/4),fraction=["","¼","½","¾"][quarters%4];
    return (whole?String(whole):"")+(fraction||(!whole?"0":""));
  }
  return Number(value.toFixed(2)).toLocaleString("de-DE",{maximumFractionDigits:2});
}
function formatIngredientQuantity(item){
  const amount=formatIngredientAmount(item.amount,item.unit);
  return amount+(item.unit?" "+item.unit+" ":amount?" ":"");
}
function parseShoppingIngredient(line, factor){
  const text=String(line||"").trim();
  const match=text.match(/^([0-9]+(?:[.,][0-9]+)?)\s*(kg|g|l|ml|EL|TL|Stück|Stk\.?|Dose|Dosen|Packung|Packungen)?\s+(.+)$/i);
  if(!match)return {name:text,amount:null,unit:"",key:text.toLocaleLowerCase("de-DE")};
  const amount=Number(match[1].replace(",","."))*factor;
  const unit=(match[2]||"").toLowerCase();
  const name=match[3].trim();
  return {name,amount,unit,key:(name+"|"+unit).toLocaleLowerCase("de-DE")};
}
const SHOPPING_CHECKS_KEY="familien-essensplaner-shopping-checks-v1";
function readShoppingChecks(){
  try{return JSON.parse(localStorage.getItem(SHOPPING_CHECKS_KEY)||"{}");}
  catch(error){return {};}
}
let shoppingChecks=readShoppingChecks();
function saveShoppingChecks(){
  try{localStorage.setItem(SHOPPING_CHECKS_KEY,JSON.stringify(shoppingChecks));}
  catch(error){console.warn("Einkaufsstatus konnte nicht gespeichert werden:",error);}
}
function renderShoppingList(reveal=true,useSavedPlan=false){
  const dates=getWeekDates();
  const dishes=getWeekDishes();
  const selected=dates.map(day=>{
    if(useSavedPlan&&currentFamilyId){
      const meal=currentWeekMeals.find(item=>item.planned_for===day.iso);
      const dish=findMealDish(meal,dishes);
      return dish?{day,dish,servings:Math.max(1,Number(meal.servings)||3)}:null;
    }
    const select=document.querySelector('.week-dish-select[data-date="'+day.iso+'"]');
    const servingsInput=document.querySelector('.week-servings[data-date="'+day.iso+'"]');
    const value=select?.value||"";
    const dish=dishes.find(item=>getDishOptionValue(item)===value);
    return dish?{day,dish,servings:Math.max(1,Number(servingsInput?.value)||3)}:null;
  });
  currentShoppingPlanKey=selected.filter(Boolean).map(({dish})=>getDishOptionValue(dish)).sort().join("|");
  const totals=new Map(),missing=[];
  const formatQuantity=item=>item.amount===null?"":(formatIngredientQuantity(item));
  selected.filter(Boolean).forEach(({day,dish,servings})=>{
    const base=Number(dish.servings)||3;
    const ingredients=Array.isArray(dish.ingredients)?dish.ingredients:[];
    if(!ingredients.length)missing.push(dish.title);
    ingredients.forEach(line=>{
      const item=parseShoppingIngredient(line,servings/base);
      const existing=totals.get(item.key);
      const category=ingredientImportance(item.name,dish);
      if(existing&&item.amount!==null&&existing.amount!==null)existing.amount+=item.amount;
      else if(!existing)totals.set(item.key,{...item,category,days:[day.name],recipes:[dish.title]});
      else if(!existing.days.includes(day.name))existing.days.push(day.name);
      if(existing&&!existing.recipes?.includes(dish.title))existing.recipes=[...(existing.recipes||[]),dish.title];
      if(existing&&!existing.recipes?.includes(dish.title))existing.recipes=[...(existing.recipes||[]),dish.title];
      if(existing&&(category==="main"||(category==="complement"&&existing.category==="pantry")))existing.category=category;
    });
  });
  const list=[...totals.values()].sort((a,b)=>a.name.localeCompare(b.name,"de"));
  currentShoppingListItems=list;
  currentShoppingIngredients=list.map(item=>item.name);
  const activeShoppingKeys=new Set(list.map(item=>item.key));
  let removedStaleChecks=false;
  Object.keys(shoppingChecks).forEach(key=>{if(!activeShoppingKeys.has(key)){delete shoppingChecks[key];removedStaleChecks=true;}});
  if(removedStaleChecks)saveShoppingChecks();
  currentShoppingIngredientRecords=list.map(item=>({name:item.name,category:item.category||"complement"}));
  const container=$("#shopping-list-items");
  container.innerHTML=list.length?list.map((item,index)=>{
    return '<label class="shopping-item"><input type="checkbox" data-shopping-item="'+index+'" data-shopping-key="'+escapeHtml(item.key)+'" '+(shoppingChecks[item.key]?"checked":"")+'><span><strong>'+escapeHtml(formatQuantity(item)+item.name)+'</strong><small>'+escapeHtml(item.days.join(", "))+'</small></span></label>';
  }).join(""):'<p class="notice">Wähle im Wochenplan zuerst mindestens ein Gericht aus.</p>';
  $("#shopping-list-note").textContent=selected.filter(Boolean).length+" Gerichte berücksichtigt · "+list.length+" zusammengefasste Zutatenpositionen"+(missing.length?" · Für "+[...new Set(missing)].join(", ")+" fehlen noch Zutatenangaben.":"");
  if(reveal){
    setQuickNavActive("shopping");
    $("#shopping-section").hidden=false;
    setShoppingView("all");
    $("#shopping-section").scrollIntoView({behavior:"smooth",block:"start"});
  }
}
function handleShoppingItemCheck(event){
  const checkbox=event.target.closest('input[data-shopping-key]');
  if(!checkbox)return;
  const key=checkbox.dataset.shoppingKey;
  shoppingChecks[key]=checkbox.checked;
  document.querySelectorAll('input[data-shopping-key]').forEach(input=>{
    if(input.dataset.shoppingKey===key)input.checked=checkbox.checked;
  });
  saveShoppingChecks();
}
$("#shopping-list-items").addEventListener("change",handleShoppingItemCheck);
$("#shopping-market-plan").addEventListener("change",handleShoppingItemCheck);
$("#week-grid").addEventListener("change",handleShoppingItemCheck);
$("#create-shopping-list").addEventListener("click",renderShoppingList);

let currentShoppingListItems=[];
let currentShoppingIngredients=[];
let currentShoppingIngredientRecords=[];
let currentShoppingPlanKey="";
function offerIngredientSetKey(values){return [...new Set((values||[]).map(normalizeOfferKey).filter(Boolean))].sort().join("|");}
function normalizeOfferText(value){
  return String(value||"").toLocaleLowerCase("de-DE").normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim();
}
function offerWords(value){
  return normalizeOfferText(value).split(/\s+/).filter(word=>word.length>=2);
}
function offerAliasPhrases(ingredient){
  const text=normalizeOfferText(ingredient);
  const groups=[
    {test:/\b(?:hackfleisch|hack|rinderhack|gemischtes hack)\b/,aliases:["hackfleisch","hack","rinderhack","rinderhackfleisch","gemischtes hack","gemischtes hackfleisch","hackfleisch gemischt"]},
    {test:/\b(?:mohre|mohren|karotte|karotten)\b/,aliases:["möhre","möhren","karotte","karotten","bundmöhren","bundkarotten","suppenmöhre","suppenmöhren"]},
    {test:/\bspaghetti\b/,aliases:["spaghetti","spaghettoni"]},
    {test:/\bpenne\b/,aliases:["penne"]},
    {test:/\b(?:nudeln|pasta|teigwaren)\b/,aliases:["nudeln","pasta","teigwaren","spaghetti","penne","fusilli","farfalle","maccheroni","rigatoni"]},
    {test:/\b(?:gehackte tomaten|stuckige tomaten|tomatenstucke)\b/,aliases:["gehackte tomaten","stückige tomaten","tomatenstücke","pizzatomaten","tomaten in stücken","tomaten gehackt"]},
    {test:/\b(?:tomatenmark|tomatenpuree|tomatenkonzentrat|tomatenpaste)\b/,aliases:["tomatenmark","tomatenpüree","tomatenkonzentrat","tomatenpaste"]},
    {test:/\b(?:zwiebel|zwiebeln)\b/,aliases:["zwiebel","zwiebeln","rote zwiebeln","gemüsezwiebel"]},
    {test:/\b(?:kartoffel|kartoffeln|speisekartoffeln)\b/,aliases:["kartoffeln","kartoffel","speisekartoffeln","festkochende kartoffeln","vorwiegend festkochende kartoffeln"]},
    {test:/\b(?:hahnchen|huhn|geflugel|pute|putenbrust)/,aliases:["hähnchen","hähnchenbrust","hähnchenbrustfilet","hähnchenfilet","hähncheninnenfilet","huhn","geflügel","pute","putenbrust","putenschnitzel"]},
    {test:/\b(?:lachs|fisch|kabeljau|forelle|thunfisch)/,aliases:["lachs","lachsfilet","fischfilet","kabeljau","forelle","thunfisch","seelachs"]},
    {test:/\b(?:eier|ei|freilandeier|bioeier)\b/,aliases:["eier","freilandeier","bio eier","bodenhaltung eier"]},
    {test:/\b(?:feta|hirtenkase)\b/,aliases:["feta","hirtenkäse"]},
    {test:/\b(?:geriebener kase|reibekase|gratinkase)\b/,aliases:["geriebener käse","reibekäse","gratinkäse","geriebener gouda","geriebener emmentaler"]},
    {test:/\b(?:kase|gouda|emmentaler|mozzarella|parmesan)\b/,aliases:["käse","gouda","emmentaler","mozzarella","parmesan","schnittkäse"]},
    {test:/\b(?:sahne|schlagsahne|kochsahne)\b/,aliases:["sahne","schlagsahne","koch sahne","cremefine"]},
    {test:/\b(?:reis|basmatireis|langkornreis|parboiledreis)\b/,aliases:["reis","basmati reis","basmatireis","langkornreis","parboiled reis"]},
    {test:/\bbrokkoli\b/,aliases:["brokkoli"]},
    {test:/\bblumenkohl\b/,aliases:["blumenkohl"]},
    {test:/\bpaprika\b/,aliases:["paprika","paprikaschote","paprikaschoten","spitzpaprika","blockpaprika"]},
    {test:/\bzucchini\b/,aliases:["zucchini","courgette","courgettes"]},
    {test:/\b(?:butterschmalz|pflanzenol|sonnenblumenol|rapsol|bratol|speiseol)\b/,aliases:["butterschmalz","geklart butter","geklärte butter","pflanzenöl","sonnenblumenöl","rapsöl","bratöl","speiseöl"]},
    {test:/\b(?:ravioli|tortellini|maultaschen)\b/,aliases:["ravioli","tortellini","maultaschen"]},
    {test:/\b(?:schinkenspeck|speck|fruhstucksspeck|bacon)\b/,aliases:["schinkenspeck","speck","frühstücksspeck","bacon"]},
    {test:/\bjagdwurst\b/,aliases:["jagdwurst"]},
  ];
  const group=groups.find(item=>item.test.test(text));
  return group?group.aliases:[String(ingredient||"").trim()];
}
function phraseMatches(product,alias){
  const productWords=offerWords(product);
  const aliasWords=offerWords(alias);
  if(!productWords.length||!aliasWords.length||aliasWords.length>productWords.length)return false;
  return productWords.some((_word,index)=>aliasWords.every((word,offset)=>productWords[index+offset]===word));
}
function findOfferMatches(ingredients,candidates){
  return candidates.map(candidate=>{
    const productName=String(candidate.productName||"");
    const normalizedProduct=normalizeOfferText(productName);
    const productWords=offerWords(productName);
    const matched=ingredients.filter(ingredient=>{
      const normalizedIngredient=normalizeOfferText(ingredient);
      const isRegularRice=/\b(?:reis|basmatireis|langkornreis|parboiledreis)\b/.test(normalizedIngredient)&&! /\bmilchreis\b/.test(normalizedIngredient);
      // Kombi-/Dessertangebote mit Milchreis dürfen normale Reisgerichte nicht abdecken.
      if(isRegularRice&&/\b(?:milchreis|grießpudding|griesspudding)\b/.test(normalizedProduct))return false;
      const aliases=offerAliasPhrases(ingredient);
      // Nur vollständige Begriffe bzw. ausdrücklich definierte Synonyme zulassen.
      // Einzelne gemeinsame Wörter wie „frische“, „Stück“ oder „oder“ erzeugten
      // zuvor zahlreiche fachlich falsche Treffer.
      return aliases.some(alias=>phraseMatches(productName,alias));
    });
    return matched.length?{...candidate,matchedIngredients:matched}:null;
  }).filter(Boolean);
}
function normalizeOfferKey(value){
  return String(value||"").toLocaleLowerCase("de").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
}
function deduplicateOfferMatches(matches){
  const unique=new Map();
  matches.forEach(item=>{
    const key=[item.sourceName||item.sourceId,item.productName,item.price,item.currency||"EUR",item.size||item.unit||""].map(normalizeOfferKey).join("|");
    const existing=unique.get(key);
    if(!existing){unique.set(key,{...item,matchedIngredients:[...(item.matchedIngredients||[])]});return;}
    const ingredients=new Map((existing.matchedIngredients||[]).map(value=>[normalizeOfferKey(value),value]));
    (item.matchedIngredients||[]).forEach(value=>ingredients.set(normalizeOfferKey(value),value));
    existing.matchedIngredients=[...ingredients.values()];
    if(existing.cardPrice===undefined&&item.cardPrice!==undefined)existing.cardPrice=item.cardPrice;
    if(item.cardRequired)existing.cardRequired=true;
    if(!existing.offerUrl&&item.offerUrl)existing.offerUrl=item.offerUrl;
    if(!existing.brochureUrl&&item.brochureUrl)existing.brochureUrl=item.brochureUrl;
    if(!existing.sourceUrl&&item.sourceUrl)existing.sourceUrl=item.sourceUrl;
  });
  return [...unique.values()];
}
function canonicalFoodMerchant(value){
  const name=String(value||"").trim();
  const key=normalizeOfferKey(name);
  if(/\baldi nord\b/.test(key)||key==="aldi nord")return "ALDI Nord";
  if(/^lidl(?: |$)/.test(key))return "Lidl";
  if(/^kaufland(?: |$)/.test(key))return "Kaufland";
  if(/^rewe(?: |$)/.test(key))return "REWE";
  if(/^netto marken discount(?: |$)/.test(key))return "Netto Marken-Discount";
  if(/^netto mit (?:dem )?scottie(?: |$)/.test(key))return "Netto mit Scottie";
  return null;
}
function buildMerchantOfferSummary(matches,ingredientRecords=currentShoppingIngredientRecords){
  const merchants=new Map();
  const records=ingredientRecords.map(item=>({name:item.name,category:item.category||"complement",byMarket:new Map()}));
  matches.forEach(match=>(match.matchedIngredients||[]).forEach(name=>{
    const record=records.find(item=>normalizeOfferKey(item.name)===normalizeOfferKey(name));
    const market=canonicalFoodMerchant(match.sourceName||match.sourceId);
    if(record&&market)if(record.byMarket instanceof Map)record.byMarket.set(market,Math.max(record.byMarket.get(market)||0,offerReliability(match)));
  }));
  matches.forEach(item=>{
    const name=canonicalFoodMerchant(item.sourceName||item.sourceId);
    if(!name)return;
    if(!merchants.has(name))merchants.set(name,{name,offers:[],ingredients:new Map()});
    const merchant=merchants.get(name);
    merchant.offers.push(item);
    (item.matchedIngredients||[]).forEach(value=>merchant.ingredients.set(normalizeOfferKey(value),value));
  });
  return [...merchants.values()].map(merchant=>{
    const ingredientGroups=[...merchant.ingredients.entries()].map(([key,name])=>{
      const offers=merchant.offers.filter(item=>(item.matchedIngredients||[]).some(value=>normalizeOfferKey(value)===key))
        .sort((a,b)=>{
          const aHas=a.price!==null&&a.price!==undefined&&String(a.price).trim()!==""&&Number.isFinite(Number(a.price))&&Number(a.price)>=0;
          const bHas=b.price!==null&&b.price!==undefined&&String(b.price).trim()!==""&&Number.isFinite(Number(b.price))&&Number(b.price)>=0;
          if(aHas!==bHas)return aHas?-1:1;
          return aHas?Number(a.price)-Number(b.price):0;
        });
      return {key,name,offers};
    }).sort((a,b)=>a.name.localeCompare(b.name,"de"));
    const cheapest=ingredientGroups.map(group=>group.offers.find(item=>item.price!==null&&item.price!==undefined&&String(item.price).trim()!==""&&Number.isFinite(Number(item.price))&&Number(item.price)>=0));
    const pricedCheapest=cheapest.filter(Boolean);
    const currencies=[...new Set(pricedCheapest.map(item=>String(item.currency||"EUR").toUpperCase()))];
    const completeSelection=pricedCheapest.length===ingredientGroups.length&&ingredientGroups.length>0&&currencies.length===1;
    const selectionTotal=completeSelection?pricedCheapest.reduce((sum,item)=>sum+Number(item.price),0):null;
    return {...merchant,ingredientCount:merchant.ingredients.size,ingredientNames:[...merchant.ingredients.values()],ingredientGroups,selectionTotal,selectionCurrency:currencies.length===1?currencies[0]:null,pricedIngredientCount:pricedCheapest.length};
  }).map(merchant=>{
    const score=scoreMarketCoverage(records,[merchant.name]);
    return {...merchant,weightedCoverage:score};
  }).sort((a,b)=>b.weightedCoverage-a.weightedCoverage||b.ingredientCount-a.ingredientCount||(a.selectionTotal===null?1:b.selectionTotal===null?-1:a.selectionTotal-b.selectionTotal)||b.offers.length-a.offers.length||a.name.localeCompare(b.name,"de"));
}
function renderShoppingMarketPlan(recommendation,ingredientRecords,dayPlan){
  const container=$("#shopping-market-plan");
  const combinedList=$("#shopping-total-details");
  if(!container)return;
  const first=recommendation?.firstMarket;
  if(!first){container.hidden=true;container.innerHTML="";if(combinedList)combinedList.hidden=false;return;}
  const items=currentShoppingListItems||[];
  const firstKeys=new Set((first.ingredientGroups||[]).map(group=>group.key));
  const second=recommendation.secondMarket;
  const secondKeys=new Set((recommendation.additionalGroups||[]).map(group=>group.key));
  const assigned=new Set();
  const firstItems=items.filter(item=>{
    const key=normalizeOfferKey(item.name);
    if(!firstKeys.has(key))return false;
    assigned.add(key);return true;
  });
  const secondItems=items.filter(item=>{
    const key=normalizeOfferKey(item.name);
    if(assigned.has(key)||!secondKeys.has(key))return false;
    assigned.add(key);return true;
  });
  const openItems=items.filter(item=>!assigned.has(normalizeOfferKey(item.name)));
  const dayLabel=(market,keys)=>{
    const matching=(dayPlan?.days||[]).filter(day=>(day.available||[]).some(match=>
      canonicalFoodMerchant(match.sourceName||match.sourceId)===market&&
      (match.matchedIngredients||[]).some(name=>keys.has(normalizeOfferKey(name)))
    )).sort((a,b)=>new Date(a.day.date)-new Date(b.day.date));
    if(!matching.length)return "";
    if(dayPlan.reason?.startsWith("Mehrere Tage")&&matching.length>1){
      const firstDay=matching[0].day,lastDay=matching[matching.length-1].day;
      const short=item=>String(item.name||"").slice(0,2)+". "+String(new Date(item.date).getDate()).padStart(2,"0")+"."+String(new Date(item.date).getMonth()+1).padStart(2,"0")+".";
      return " · "+short(firstDay)+"–"+short(lastDay);
    }
    const day=matching[0].day;
    return " · "+day.name+", "+formatOfferDate(day.date);
  };
  const pricedOfferFor=(groups,key)=>groups.find(group=>group.key===key)?.offers?.find(offer=>
    offer.price!==null&&offer.price!==undefined&&String(offer.price).trim()!==""&&Number.isFinite(Number(offer.price))&&Number(offer.price)>=0
  );
  const renderItems=(rows,groups)=>rows.map(item=>{
    const quantity=item.amount===null?"":formatIngredientQuantity(item);
    const key=escapeHtml(item.key);
    const offer=pricedOfferFor(groups,normalizeOfferKey(item.name));
    const price=offer?'<span class="shopping-item-price-stack"><strong class="shopping-item-price">'+formatOfferPrice(offer)+'</strong>'+(offer.cardPrice!==undefined&&offer.cardRequired?'<small>'+formatOfferPrice({price:offer.cardPrice,currency:offer.currency})+' mit Kaufland Card XTRA</small>':'')+'</span>':'';
    return '<label class="shopping-item"><input type="checkbox" data-shopping-key="'+key+'" '+(shoppingChecks[item.key]?"checked":"")+'><span class="shopping-item-copy"><strong>'+escapeHtml(quantity+item.name)+'</strong><small>'+escapeHtml((item.days||[]).join(", "))+(item.recipes?.length?' · '+item.recipes.join(", "):'')+'</small></span>'+price+'</label>';
  }).join("");
  const card=(number,market,rows,keys,groups,open)=>{
    if(!rows.length)return "";
    const label=number===0?"WEITERE ZUTATEN":number+". EINKAUF";
    return '<details class="shopping-market-card"'+(open?' open':'')+'><summary class="shopping-market-summary"><span class="shopping-market-summary-main"><span class="shopping-market-step">'+label+'</span><strong>'+escapeHtml(market)+'</strong></span><span class="shopping-market-summary-meta">'+rows.length+' '+(rows.length===1?"Zutat":"Zutaten")+dayLabel(market,keys)+' <span class="shopping-market-chevron">⌄</span></span></summary><div class="shopping-market-items">'+renderItems(rows,groups)+'</div></details>';
  };
  const firstCard=card(1,first.name,firstItems,firstKeys,first.ingredientGroups,false);
  const secondCard=second&&secondItems.length?card(2,second.name,secondItems,secondKeys,second.ingredientGroups,false):"";
  const openCard=openItems.length?card(0,"Ohne passendes Angebot",openItems,new Set(),[],false).replace('class="shopping-market-card"','class="shopping-market-card shopping-market-open"'):"";
  if(!firstCard&&!secondCard&&!openCard){container.hidden=true;container.innerHTML="";return;}
  const mapped=firstItems.length+secondItems.length;
  container.innerHTML='<div class="shopping-market-plan-heading"><div><p class="eyebrow">EINKAUFSLISTE</p><h3>Nach Märkten sortiert</h3></div><span>'+mapped+' von '+items.length+' Zutaten zugeordnet</span></div><p class="shopping-market-plan-note">Aufklappen, Preise prüfen und beim Einkauf abhaken. Der Händlervergleich bleibt separat.</p><div class="shopping-market-cards">'+firstCard+secondCard+openCard+'</div>';
  container.hidden=false;
  if(combinedList)combinedList.hidden=true;
}
function buildTwoMerchantRecommendation(merchants,ingredientRecords=currentShoppingIngredientRecords){
  if(!merchants.length)return null;
  // Die Einkaufslisten-Einträge enthalten zunächst nur Name und Kategorie.
  // Für die gemeinsame Abdeckungsbewertung müssen die Markt-Treffer hier
  // aus den bereits gruppierten Händlerangeboten ergänzt werden.
  const coverageIngredients=ingredientRecords.map(item=>({...item,byMarket:new Map()}));
  merchants.forEach(merchant=>merchant.ingredientGroups.forEach(group=>{
    const record=coverageIngredients.find(item=>normalizeOfferKey(item.name)===group.key);
    if(!record)return;
    group.offers.forEach(offer=>{if(record.byMarket instanceof Map)record.byMarket.set(merchant.name,Math.max(record.byMarket.get(merchant.name)||0,offerReliability(offer)));});
  }));
  const first=merchants[0];
  if(merchants.length<2)return {
    firstMarket:first,
    secondMarket:null,
    additionalGroups:[],
    ingredientCount:first.ingredientCount,
    additionalIngredientCount:0,
    selectionTotal:null,
    selectionCurrency:null,
    offerCount:first.offers.length,
    weightedCoverage:scoreMarketCoverage(coverageIngredients,[first.name])
  };
  const covered=new Set(first.ingredientGroups.map(group=>group.key));
  const firstCoverage=scoreMarketCoverage(coverageIngredients,[first.name]);
  const candidates=merchants.slice(1).map(merchant=>{
    const additionalGroups=merchant.ingredientGroups.filter(group=>!covered.has(group.key));
    const priced=additionalGroups.map(group=>group.offers.find(item=>item.price!==null&&item.price!==undefined&&String(item.price).trim()!==""&&Number.isFinite(Number(item.price))&&Number(item.price)>=0)).filter(Boolean);
    const currencies=[...new Set(priced.map(item=>String(item.currency||"EUR").toUpperCase()))];
    const additionalTotal=priced.length===additionalGroups.length&&additionalGroups.length>0&&currencies.length===1
      ?priced.reduce((sum,item)=>sum+Number(item.price),0):null;
    const pairRecords=coverageIngredients.map(item=>{
      const key=normalizeOfferKey(item.name),byMarket=new Map();
      const firstValue=item.byMarket.get(first.name)||0;
      if(firstValue>0)byMarket.set(first.name,firstValue);
      if(!covered.has(key)){
        const secondValue=item.byMarket.get(merchant.name)||0;
        if(secondValue>0)byMarket.set(merchant.name,secondValue);
      }
      return {...item,byMarket};
    });
    const score=scoreMarketCoverage(pairRecords,[first.name,merchant.name]);
    return {merchant,additionalGroups,additionalTotal,additionalCurrency:currencies.length===1?currencies[0]:null,weightedCoverage:Math.max(firstCoverage,score)};
  }).sort((a,b)=>b.additionalGroups.length-a.additionalGroups.length||
    b.weightedCoverage-a.weightedCoverage||
    (a.additionalTotal===null?1:b.additionalTotal===null?-1:a.additionalTotal-b.additionalTotal)||
    b.merchant.offers.length-a.merchant.offers.length||
    a.merchant.name.localeCompare(b.merchant.name,"de"));
  const second=candidates[0];
  if(!second)return {
    firstMarket:first,
    secondMarket:null,
    additionalGroups:[],
    ingredientCount:first.ingredientCount,
    additionalIngredientCount:0,
    selectionTotal:null,
    selectionCurrency:null,
    offerCount:first.offers.length
  };
  const chosenGroups=[
    ...first.ingredientGroups.map(group=>({...group,providedBy:first.name})),
    ...second.additionalGroups.map(group=>({...group,providedBy:second.merchant.name}))
  ];
  const chosenOffers=chosenGroups.map(group=>group.offers.find(item=>item.price!==null&&item.price!==undefined&&String(item.price).trim()!==""&&Number.isFinite(Number(item.price))&&Number(item.price)>=0));
  const priced=chosenOffers.filter(Boolean);
  const currencies=[...new Set(priced.map(item=>String(item.currency||"EUR").toUpperCase()))];
  const complete=priced.length===chosenGroups.length&&chosenGroups.length>0&&currencies.length===1;
  const selectionTotal=complete?priced.reduce((sum,item)=>sum+Number(item.price),0):null;
  const selectedOfferCount=chosenGroups.reduce((sum,group)=>sum+group.offers.length,0);
  return {
    firstMarket:first,
    secondMarket:second.merchant,
    additionalGroups:second.additionalGroups,
    ingredientCount:chosenGroups.length,
    additionalIngredientCount:second.additionalGroups.length,
    selectionTotal,
    selectionCurrency:currencies.length===1?currencies[0]:null,
    offerCount:selectedOfferCount,
    weightedCoverage:scoreMarketCoverage(coverageIngredients,[first.name,second.merchant.name])
  };
}

$("#search-meal-offers").addEventListener("click",async()=>{
  const button=$("#search-meal-offers"),message=$("#meal-offer-message"),results=$("#meal-offer-results");
  if(!currentShoppingIngredients.length){
    message.textContent="Bitte zuerst eine Einkaufsliste aus ausgewählten Gerichten erstellen.";
    return;
  }
  if(!supabaseClient){
    message.textContent="Die Verbindung zum Angebotsdienst ist nicht verfügbar. Bitte Seite neu laden.";
    return;
  }
  button.disabled=true;message.textContent="Angebote werden bei den angebundenen Märkten gesucht …";results.innerHTML="";
  let offerStage="Suche vorbereiten";
  try{
    const zipInput=$("#offer-search-zip")?.value.trim()||"16816";
    if(!/^\d{5}$/.test(zipInput)){message.textContent="Bitte eine gültige fünfstellige Postleitzahl eingeben.";button.disabled=false;return;}
    offerStage="Angebotsdienst aufrufen";
    const searchQueries=[...new Set(currentShoppingIngredients.map(value=>String(value||"").trim()).filter(Boolean))];
    const searchKey=offerIngredientSetKey(searchQueries);
    const reusableSnapshot=lastWeeklyOfferSnapshot&&lastWeeklyOfferSnapshot.zip===zipInput&&lastWeeklyOfferSnapshot.planKey===currentShoppingPlanKey&&(Date.now()-lastWeeklyOfferSnapshot.createdAt)<30*60*1000;
    const sources=reusableSnapshot?[]:await fetchOfferSourcesInBatches(zipInput,searchQueries,8);
    offerStage="Angebotsdaten aufbereiten";
    const offerDateResult=reusableSnapshot?(lastWeeklyOfferSnapshot.dateStats||{expiredCount:0,upcomingCount:(lastWeeklyOfferSnapshot.candidates||[]).filter(x=>x.status==="upcoming").length,unclearCount:(lastWeeklyOfferSnapshot.candidates||[]).filter(x=>x.status==="unclear").length}):enrichAndFilterOfferCandidates(sources);
    const candidates=reusableSnapshot?lastWeeklyOfferSnapshot.candidates:offerDateResult.candidates.map(candidate=>({...candidate,sourceName:canonicalFoodMerchant(candidate.publisherName||candidate.sourceName||"")||candidate.publisherName||candidate.sourceName||candidate.sourceId,sourceReachable:candidate.sourceReachable})).filter(candidate=>candidate.sourceName);
    offerStage="Zutaten den Angeboten zuordnen";
    const rawMatches=findOfferMatches(currentShoppingIngredients,candidates);
    const matches=deduplicateOfferMatches(rawMatches);
    currentSearchMatches=matches;
    const savedKeys=new Set(savedOffers.map(offer=>offer.key||[offer.store,offer.product,offer.price,offer.currency||"EUR",offer.size||""].map(normalizeOfferKey).join("|")));
    offerStage="Marktübersicht aufbauen";
    const merchants=buildMerchantOfferSummary(matches,currentShoppingIngredientRecords);
    if(!matches.length){
      results.innerHTML='<p class="notice">Bei den aktuell geprüften Angebotsquellen wurde kein eindeutiger Treffer für eure Zutaten gefunden. Das bedeutet nicht, dass die Produkte nicht im Markt erhältlich sind.</p>';
    }else{
      const best=merchants[0];
      const topIngredientCount=best.ingredientCount;
      const leaders=merchants.filter(merchant=>Math.abs(merchant.weightedCoverage-best.weightedCoverage)<0.000001);
      const summaryText=leaders.length>1
        ?'Gemeinsam größte Zutatenabdeckung: '+leaders.map(merchant=>merchant.name).join(' und ')+' erreichen jeweils '+Math.round(best.weightedCoverage*100)+' % gewichtete Abdeckung. '+best.name+' wird bei gleicher Abdeckung '+(best.selectionTotal!==null?'wegen der günstigsten berechenbaren Auswahl':'wegen der höheren Angebotszahl')+' hervorgehoben.'
        :'Hier gibt es die größte Abdeckung eurer Einkaufsliste: '+best.ingredientCount+' von '+currentShoppingIngredients.length+' Zutaten mit '+best.offers.length+' unterschiedlichen Angebotsvorschlägen.';
      const pair=buildTwoMerchantRecommendation(merchants,currentShoppingIngredientRecords);
      const oneMarketDetail=best.selectionTotal!==null?best.selectionTotal.toLocaleString("de-DE",{style:"currency",currency:best.selectionCurrency||"EUR"}):"nicht vollständig berechenbar";
      const savedRecommendation=reusableSnapshot?lastWeeklyOfferSnapshot.recommendation:null;
      const savedMarkets=Array.isArray(savedRecommendation?.markets)?savedRecommendation.markets:[];
      const useSavedRecommendation=savedMarkets.length>0;
      const pairName=useSavedRecommendation?savedMarkets.join(" + "):pair&&pair.secondMarket?pair.firstMarket.name+" + "+pair.secondMarket.name:pair?pair.firstMarket.name+" + kein weiterer Markt gefunden":"Kein zweiter Markt verfügbar";
      const pairDetail=pair&&pair.selectionTotal!==null?pair.selectionTotal.toLocaleString("de-DE",{style:"currency",currency:pair.selectionCurrency||"EUR"}):"nicht vollständig berechenbar";
      const pairExplanation=useSavedRecommendation
        ?"Übernommen aus der Wochenempfehlung auf Basis derselben Angebotsprüfung"
        :pair&&pair.secondMarket
          ?(pair.additionalIngredientCount>0?escapeHtml(pair.firstMarket.name)+": "+pair.firstMarket.ingredientCount+" Zutaten · "+escapeHtml(pair.secondMarket.name)+" ergänzt "+pair.additionalIngredientCount+" weitere":" "+escapeHtml(pair.firstMarket.name)+" deckt "+pair.firstMarket.ingredientCount+" Zutaten ab · "+escapeHtml(pair.secondMarket.name)+" bietet keine zusätzlichen Zutaten")
          :escapeHtml(best.name)+" deckt "+best.ingredientCount+" Zutaten ab · Für einen zweiten Markt wurden keine Angebote gefunden";
      const recommendationNote="Beim Zwei-Märkte-Vergleich werden Zutaten nicht doppelt gezählt. Markt 2 wird auch dann angezeigt, wenn er keine zusätzlichen Zutaten beiträgt. Preise sind Vergleichswerte; Packungsgrößen und benötigte Mengen werden nicht berücksichtigt.";
      const shoppingDayPlan=buildShoppingDayPlan(matches,currentShoppingIngredientRecords);
      renderShoppingMarketPlan(pair,currentShoppingIngredientRecords,shoppingDayPlan);
      const sameBestDays=shoppingDayPlan.days.length>1&&shoppingDayPlan.reason.startsWith("Mehrere Tage");
      const sortedShoppingDays=[...shoppingDayPlan.days].sort((a,b)=>new Date(a.day.date)-new Date(b.day.date));
      const shoppingDayDates=sameBestDays?(()=>{
        const first=sortedShoppingDays[0],last=sortedShoppingDays[sortedShoppingDays.length-1];
        const stamp=item=>new Date(item.day.date).getTime();
        const consecutive=sortedShoppingDays.every((item,index)=>index===0||Math.round((stamp(item)-stamp(sortedShoppingDays[index-1]))/86400000)===1);
        const shortDate=item=>String(new Date(item.day.date).getDate()).padStart(2,"0")+"."+String(new Date(item.day.date).getMonth()+1).padStart(2,"0")+".";
        const shortDay=item=>String(item.day.name||"").slice(0,2)+".";
        if(consecutive)return shortDay(first)+" "+shortDate(first)+" – "+shortDay(last)+" "+formatOfferDate(last.day.date);
        return sortedShoppingDays.map(item=>shortDay(item)+" "+formatOfferDate(item.day.date)).join(", ");
      })():shoppingDayPlan.days.map((item,index)=>(shoppingDayPlan.days.length===2?'Einkauf '+(index+1)+': ':'')+escapeHtml(item.day.name)+', '+formatOfferDate(item.day.date)).join(" · ");
      const shoppingDayPrimary=sameBestDays?shoppingDayDates:shoppingDayPlan.days.map(item=>escapeHtml(item.day.name)+", "+formatOfferDate(item.day.date)).join(" · ");
      const shoppingDayMeta=shoppingDayPlan.days.length?Math.round(shoppingDayPlan.days[0].score*100)+" % Angebotsabdeckung"+(shoppingDayPlan.days[0].markets.length?' · '+escapeHtml(shoppingDayPlan.days[0].markets.slice(0,2).join(' + ')):''):"";
      const shoppingDayNote=sameBestDays?"Alle genannten Tage liefern dasselbe Ergebnis.":shoppingDayPlan.reason;
      const shoppingDayMarkup='<section class="week-market-recommendation shopping-day-recommendation"><strong>Empfohlene Einkaufstage</strong><p class="shopping-day-dates">'+(shoppingDayPlan.days.length?shoppingDayPrimary:escapeHtml(shoppingDayPlan.reason))+'</p>'+(shoppingDayPlan.days.length?'<div class="shopping-day-meta">'+shoppingDayMeta+'</div>':'')+'<small>'+escapeHtml(shoppingDayNote)+(shoppingDayPlan.unclearCount?' · '+shoppingDayPlan.unclearCount+' Angebote ohne Datumsangabe nicht berücksichtigt.':'')+'</small></section>';
      const summary=shoppingDayMarkup+'<section class="merchant-recommendation-wrap"><p class="merchant-kicker">EINKAUFSEMPFEHLUNG · PLZ '+escapeHtml(zipInput)+'</p><div class="merchant-recommendations-grid"><article class="merchant-recommendation merchant-recommendation-card"><span class="merchant-choice-label">Ein Markt</span><h3>'+escapeHtml(best.name)+'</h3><strong class="merchant-coverage">'+Math.round(best.weightedCoverage*100)+' % gewichtete Abdeckung</strong><p>'+best.ingredientCount+' von '+currentShoppingIngredients.length+' Zutaten · '+best.offers.length+' Angebote · Günstigste Auswahl: '+escapeHtml(oneMarketDetail)+'</p></article><article class="merchant-recommendation merchant-recommendation-card merchant-recommendation-pair"><span class="merchant-choice-label">Zwei Märkte</span><h3>'+escapeHtml(pairName)+'</h3><strong class="merchant-coverage">'+Math.round((useSavedRecommendation?savedRecommendation.score/100:(pair?.weightedCoverage??best.weightedCoverage))*100)+' % gewichtete Abdeckung</strong><p>'+(pair?pair.ingredientCount:best.ingredientCount)+' von '+currentShoppingIngredients.length+' Zutaten · '+pairExplanation+' · Günstigste Auswahl: '+escapeHtml(pairDetail)+'</p></article></div><small>'+recommendationNote+'</small></section>';
      const merchantCards=merchants.map((merchant,index)=>{
        const ingredientSections=merchant.ingredientGroups.map(group=>{
          const items=group.offers.map(item=>{
            const hasPrice=item.price!==null&&item.price!==undefined&&String(item.price).trim()!==""&&Number.isFinite(Number(item.price))&&Number(item.price)>=0;
            const priceLabel=hasPrice?Number(item.price).toLocaleString("de-DE",{style:"currency",currency:item.currency||"EUR"}):"Preis prüfen";
            const cardPriceLabel=item.cardPrice!==undefined&&item.cardRequired?Number(item.cardPrice).toLocaleString("de-DE",{style:"currency",currency:item.currency||"EUR"}):"";
            const sourceLink=getOfferSourceLink(item);
            const sourceLinkMarkup=sourceLink?'<a class="offer-source-link" href="'+escapeHtml(sourceLink)+'" target="_blank" rel="noopener noreferrer">'+getOfferSourceLinkLabel(item)+'</a>':"";
            const cardPriceMarkup=cardPriceLabel?'<small class="offer-card-price">'+cardPriceLabel+' mit Kaufland Card XTRA erforderlich</small>':"";
            const saveIndex=currentSearchMatches.indexOf(item);
            const offerKey=[item.sourceName,item.productName,item.price,item.currency||"EUR",item.size||item.unit||""].map(normalizeOfferKey).join("|");
            const alreadySaved=savedKeys.has(offerKey);
            return '<article class="offer-item offer-detail-row"><div class="offer-detail-main"><strong>'+escapeHtml(item.productName)+'</strong><span>'+(item.regionality==="not_confirmed_for_neuruppin"?"regional nicht bestätigt":"regionale Verfügbarkeit bitte prüfen")+' · '+escapeHtml(item.offerValidity?.label||"Zeitraum nicht eindeutig")+(sourceLinkMarkup?' · '+sourceLinkMarkup:'')+'</span></div><span class="offer-price-stack"><strong class="offer-price">'+priceLabel+'</strong>'+cardPriceMarkup+'</span><button type="button" class="offer-save-button'+(alreadySaved?" is-saved":"")+'" data-save-offer-index="'+saveIndex+'" '+(alreadySaved?"disabled":"")+'>'+(alreadySaved?"Vorgemerkt ✓":"Vormerken")+'</button></article>';
          }).join("");
          return '<section class="ingredient-offer-group"><h4>'+escapeHtml(group.name)+' <span>'+group.offers.length+' '+(group.offers.length===1?'Angebot':'Angebote zur Auswahl')+'</span></h4>'+items+'</section>';
        }).join("");
        const selectionLabel=merchant.selectionTotal!==null?merchant.selectionTotal.toLocaleString("de-DE",{style:"currency",currency:merchant.selectionCurrency||"EUR"}):"nicht vollständig berechenbar";
        const selectionDetail="Günstigste Auswahl: "+selectionLabel+(merchant.pricedIngredientCount<merchant.ingredientCount?" ("+merchant.pricedIngredientCount+" von "+merchant.ingredientCount+" Zutaten mit Preis)":"");
        return '<details class="merchant-group"><summary><span class="merchant-summary-main"><strong>'+escapeHtml(merchant.name)+'</strong><small>'+Math.round(merchant.weightedCoverage*100)+' % gewichtete Abdeckung · '+merchant.ingredientCount+' von '+currentShoppingIngredients.length+' Zutaten · '+merchant.offers.length+' Angebote</small><small class="merchant-selection">'+escapeHtml(selectionDetail)+'</small></span><span class="merchant-group-action">Details ansehen</span></summary><div class="merchant-offers">'+ingredientSections+'</div></details>';
      }).join("");
      results.innerHTML=summary+'<div class="merchant-results-heading"><h3>Händlervergleich</h3><span>'+matches.length+' eindeutige Angebote</span></div>'+merchantCards;
    }
    const unreachable=sources.filter(source=>!source.reachable).length;
    message.textContent=matches.length+" eindeutige Angebotsvorschläge für PLZ "+zipInput+" gefunden · "+sources.length+" Quellen geprüft"+(unreachable?" · "+unreachable+" Quellen nicht erreichbar":"")+".";
    const sourceDiagnostics=sources.map(source=>{
      const sourceCandidates=source.candidates||[];
      const count=Number(source.candidateCount??sourceCandidates.length)||0;
      const sourceMatches=findOfferMatches(currentShoppingIngredients,sourceCandidates);
      const names=sourceCandidates.map(candidate=>escapeHtml(candidate.productName||"Unbenannt"));
      const matchedNames=sourceMatches.map(candidate=>escapeHtml(candidate.productName||"Unbenannt")+" (passt zu: "+escapeHtml((candidate.matchedIngredients||[]).join(", "))+")");
      const dateDiag=source.dateDiagnostics||{};
      const dateExamples=[...(dateDiag.pageDateExamples||[]),...(dateDiag.candidateDateExamples||[]),...(dateDiag.candidateFieldExamples||[])].filter(Boolean).slice(0,10);
      const dateReport='<p><strong>Datumsprüfung:</strong> '+(dateDiag.candidatesWithDateFields||0)+' mit Datumsfeldern · '+(dateDiag.candidatesWithValidityText||0)+' mit Gültigkeitstext · '+(dateDiag.candidatesWithDateInContext||0)+' mit Datum im Produkttext · '+(dateDiag.pageTextDateMentions||0)+' Datumsfunde im Seitentext.</p>'+(dateExamples.length?'<small><strong>Beispiele:</strong> '+dateExamples.map(escapeHtml).join(' · ')+'</small>':'<small>Keine Datumsbeispiele an diese Quelle übermittelt.</small>');
      return '<details class="source-diagnostic"><summary><strong>'+escapeHtml(source.name||source.id||"Quelle")+'</strong> · '+(source.reachable?"Erreichbar":"Nicht erreichbar")+' · '+count+' Produkte · '+sourceMatches.length+' Zutaten-Treffer</summary>'+dateReport+(matchedNames.length?'<p><strong>Erkannte Treffer:</strong> '+matchedNames.join(" · ")+'</p>':'<p><strong>Erkannte Treffer:</strong> keine</p>')+(names.length?'<small><strong>Alle gelieferten Produktnamen:</strong> '+names.join(" · ")+'</small>':'<small>Keine Produktkandidaten geliefert</small>')+'</details>';
    }).join("");
    results.insertAdjacentHTML("afterbegin",'<p class="notice">Zeitraum-Prüfung: '+offerDateResult.expiredCount+' abgelaufene Angebote ausgeblendet. '+offerDateResult.upcomingCount+' noch nicht gültige Angebote werden für spätere Einkaufstage berücksichtigt. Bei '+offerDateResult.unclearCount+' Angeboten ließ sich der Zeitraum nicht sicher erkennen; sie sind entsprechend gekennzeichnet und werden geringer gewichtet.</p>');
    results.insertAdjacentHTML("beforeend",'<details class="offer-diagnostics"><summary>Technische Quellenprüfung anzeigen</summary><p class="notice">Hier siehst du, welche Produktnamen die Angebotsquellen tatsächlich geliefert haben. Die Anzeige dient der Fehlersuche.</p>'+sourceDiagnostics+'</details>');
  }catch(error){
    console.error("Angebotssuche fehlgeschlagen in Phase '"+offerStage+"':",error);
    message.textContent="Angebotssuche fehlgeschlagen ("+offerStage+"): "+(error?.message||"Unbekannter Fehler");
  }finally{button.disabled=false;}
});

// Angebotsverwaltung: gefundene Angebote mit einem Klick vormerken.
const OFFER_STORAGE_KEY="familien-essensplaner-offers-v1";
function readOffers(){
  try{return JSON.parse(localStorage.getItem(OFFER_STORAGE_KEY)||"[]");}
  catch(error){return [];}
}
let savedOffers=readOffers();
let currentSearchMatches=[];
function formatOfferPrice(item){
  const price=Number(item.price);
  if(!Number.isFinite(price))return "Preis prüfen";
  const currency=String(item.currency||"EUR").toUpperCase();
  try{return price.toLocaleString("de-DE",{style:"currency",currency});}
  catch(error){return price.toLocaleString("de-DE",{minimumFractionDigits:2,maximumFractionDigits:2})+" "+currency;}
}
function getOfferSourceLink(item){
  const candidates=[item?.offerUrl,item?.brochureUrl,item?.sourceUrl];
  for(const candidate of candidates){
    if(typeof candidate!=="string"||!candidate.trim())continue;
    try{const url=new URL(candidate);if(url.protocol==="https:"||url.protocol==="http:")return url.toString();}catch(error){}
  }
  return "";
}
function getOfferSourceLinkLabel(item){
  const link=getOfferSourceLink(item);
  if(!link)return "";
  if(item?.offerUrl&&link===item.offerUrl)return "Angebot öffnen ↗";
  if(item?.brochureUrl&&link===item.brochureUrl)return "Prospekt öffnen ↗";
  try{
    const host=new URL(link).hostname.toLowerCase();
    if(host==="kaufda.de"||host.endsWith(".kaufda.de"))return item?.brochureUrl&&link===item.brochureUrl?"KaufDA-Prospektseite öffnen ↗":"KaufDA-Angebot öffnen ↗";
    if(host==="meinprospekt.de"||host.endsWith(".meinprospekt.de"))return "Prospekt öffnen ↗";
    if(host==="aktionspreis.de"||host.endsWith(".aktionspreis.de"))return "Angebotsseite öffnen ↗";
  }catch(error){}
  return "Händlerseite öffnen ↗";
}
function renderOffers(){
  const list=$("#offer-list");
  if(!list)return;
  $("#offer-count").textContent=savedOffers.length+" "+(savedOffers.length===1?"Angebot":"Angebote");
  const tabCount=$("#saved-offer-tab-count");
  if(tabCount)tabCount.textContent=String(savedOffers.length);
  if(!savedOffers.length){
    list.innerHTML='<p class="notice">Noch keine Angebote vorgemerkt. Wechsle zu „Alle Produkte“ und suche passende Angebote. Mit „Vormerken“ erscheinen sie hier.</p>';
    return;
  }
  list.innerHTML=savedOffers.slice().sort((a,b)=>(a.store||"").localeCompare(b.store||"","de")||(a.product||"").localeCompare(b.product||"","de")).map(item=>
    '<article class="offer-item"><div><strong>'+escapeHtml(item.product)+'</strong><span>'+escapeHtml(item.store||"Markt nicht angegeben")+(item.size?" · "+escapeHtml(item.size):"")+(item.until?" · gültig bis "+escapeHtml(new Date(item.until+"T12:00:00").toLocaleDateString("de-DE")):"")+(item.matchedIngredients?.length?" · passt zu: "+escapeHtml(item.matchedIngredients.join(", ")):"")+'</span>'+(getOfferSourceLink(item)?'<a class="offer-source-link" href="'+escapeHtml(getOfferSourceLink(item))+'" target="_blank" rel="noopener noreferrer">'+getOfferSourceLinkLabel(item)+'</a>':"")+'</div><span class="offer-price-stack"><strong class="offer-price">'+formatOfferPrice(item)+'</strong>'+(item.cardPrice!==undefined&&item.cardRequired?'<small class="offer-card-price">'+formatOfferPrice({price:item.cardPrice,currency:item.currency})+' mit Kaufland Card XTRA erforderlich</small>':'')+'</span><button type="button" class="offer-delete" data-offer-id="'+item.id+'" aria-label="Angebot entfernen">×</button></article>'
  ).join("");
}
function saveFoundOffer(item){
  const key=[item.sourceName,item.productName,item.price,item.currency||"EUR",item.size||item.unit||""].map(normalizeOfferKey).join("|");
  if(savedOffers.some(offer=>offer.key===key))return false;
  savedOffers.push({id:String(Date.now())+"-"+Math.random().toString(36).slice(2,7),key,store:item.sourceName||"Markt nicht angegeben",product:item.productName||"Unbekanntes Produkt",price:item.price,cardPrice:item.cardPrice,cardRequired:Boolean(item.cardRequired),currency:item.currency||"EUR",size:item.size||item.unit||"",until:offerDateStorageValue(item.offerValidity?.until)||offerDateStorageValue(item.validUntil)||offerDateStorageValue(item.validityEnd)||offerDateStorageValue(item.until),sourceUrl:item.sourceUrl||"",offerUrl:item.offerUrl||"",brochureUrl:item.brochureUrl||"",matchedIngredients:item.matchedIngredients||[],regionality:item.regionality||""});
  try{localStorage.setItem(OFFER_STORAGE_KEY,JSON.stringify(savedOffers));}
  catch(error){savedOffers.pop();return false;}
  renderOffers();
  return true;
}
function setShoppingView(view){
  const saved=view==="saved";
  $("#shopping-all-view").hidden=saved;
  $("#shopping-saved-view").hidden=!saved;
  document.querySelectorAll("[data-shopping-view]").forEach(button=>{
    const active=button.dataset.shoppingView===(saved?"saved":"all");
    button.classList.toggle("active",active);
    button.setAttribute("aria-pressed",String(active));
  });
  if(saved)renderOffers();
}
$("#shopping-section .shopping-view-tabs").addEventListener("click",event=>{
  const button=event.target.closest("[data-shopping-view]");
  if(button)setShoppingView(button.dataset.shoppingView);
});
$("#show-offers").addEventListener("click",()=>{
  setQuickNavActive("offers");
  renderShoppingList();
  $("#shopping-section").scrollIntoView({behavior:"smooth",block:"start"});
});
$("#offer-list").addEventListener("click",event=>{
  const button=event.target.closest("[data-offer-id]");
  if(!button)return;
  savedOffers=savedOffers.filter(item=>item.id!==button.dataset.offerId);
  localStorage.setItem(OFFER_STORAGE_KEY,JSON.stringify(savedOffers));
  renderOffers();
});
$("#meal-offer-results").addEventListener("click",event=>{
  const button=event.target.closest("[data-save-offer-index]");
  if(!button)return;
  const item=currentSearchMatches[Number(button.dataset.saveOfferIndex)];
  if(!item)return;
  const added=saveFoundOffer(item);
  button.textContent=added?"Vorgemerkt ✓":"Bereits vorgemerkt ✓";
  button.disabled=true;
  button.classList.add("is-saved");
});
renderOffers();
$("#open-login").addEventListener("click",()=>{setAuthMode("login");authPanel.hidden=false;$("#auth-dialog-title").textContent="Anmelden";$("#auth-dialog-copy").textContent="Melde dich an, um euren gemeinsamen Essensplaner zu nutzen.";});
$("#open-signup").addEventListener("click",()=>{setAuthMode("signup");authPanel.hidden=false;$("#auth-dialog-title").textContent="Konto erstellen";$("#auth-dialog-copy").textContent=pendingFamilyInvite?"Erstelle dein Konto, um der eingeladenen Familie beizutreten.":"Erstelle dein Konto und starte euren gemeinsamen Essensplaner.";});
$("#show-family").addEventListener("click",async()=>{
  if(!currentFamilyId){setAuthMode("login");authPanel.hidden=false;$("#auth-dialog-title").textContent=pendingFamilyInvite?"Du wurdest eingeladen":"Familienkonto";$("#auth-dialog-copy").textContent=pendingFamilyInvite?"Melde dich an oder erstelle ein Konto, um der Familie beizutreten.":"Bitte melde dich an, um eure Familiengruppe zu öffnen.";return;}
  setQuickNavActive("family");
  $("#family-section").hidden=false;await loadFamilyInfo();$("#family-section").scrollIntoView({behavior:"smooth",block:"start"});
});
$("#create-family-invite").addEventListener("click",async()=>{
  const button=$("#create-family-invite");button.disabled=true;showFamilyMessage("Einladungslink wird erstellt …");
  const {data,error}=await supabaseClient.rpc("create_family_invitation");
  button.disabled=false;
  if(error){showFamilyMessage("Einladung konnte nicht erstellt werden: "+error.message);return;}
  const row=Array.isArray(data)?data[0]:data;
  if(!row?.invitation_token){showFamilyMessage("Es wurde kein Einladungslink zurückgegeben.");return;}
  const link=new URL(window.location.href);link.searchParams.set("familyInvite",row.invitation_token);
  $("#family-invite-link").value=link.toString();$("#family-invite-link-wrap").hidden=false;
  showFamilyMessage("Einladungslink erstellt. Er ist sieben Tage gültig und kann einmal verwendet werden.");
});
$("#copy-family-invite").addEventListener("click",async()=>{
  const field=$("#family-invite-link");
  try{await navigator.clipboard.writeText(field.value);showFamilyMessage("Einladungslink wurde kopiert.");}
  catch(error){field.focus();field.select();showFamilyMessage("Bitte den markierten Einladungslink kopieren.");}
});
authForm.addEventListener("submit",event=>{event.preventDefault();if(authMode==="signup")$("#signup-button").click();else $("#login-button").click();});
$("#close-auth").addEventListener("click",()=>{authPanel.hidden=true;});
authPanel.addEventListener("click",event=>{if(event.target===authPanel)authPanel.hidden=true;});
if(window.supabase&&cfg?.supabaseUrl&&cfg?.supabaseKey){
  supabaseClient=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey);
  supabaseClient.auth.getSession().then(async({data,error})=>{if(error)showMessage(error.message);setSession(data?.session);if(data?.session?.user)await loadOrCreateFamily(data.session.user);else if(pendingFamilyInvite){setAuthMode("login");authPanel.hidden=false;$("#auth-dialog-title").textContent="Du wurdest eingeladen";$("#auth-dialog-copy").textContent="Melde dich an oder erstelle ein Konto, um der Familie beizutreten.";showMessage("Familieneinladung erkannt. Bitte anmelden oder ein Konto erstellen.");}});
  supabaseClient.auth.onAuthStateChange(async(event,session)=>{setSession(session);if(session?.user&&event!=="INITIAL_SESSION")await loadOrCreateFamily(session.user);});
  $("#signup-button").addEventListener("click",async event=>{
    event.preventDefault();if(authMode!=="signup")return;const email=$("#auth-email").value.trim(),password=$("#auth-password").value;
    if(!email||password.length<6){showMessage("Bitte E-Mail und ein Passwort mit mindestens 6 Zeichen eingeben.");return;}
    const {data,error}=await supabaseClient.auth.signUp({email,password,options:{emailRedirectTo:window.location.origin+window.location.pathname+(pendingFamilyInvite?"?familyInvite="+encodeURIComponent(pendingFamilyInvite):"")}});
    showMessage(error?error.message:(data.session?"Konto erstellt und angemeldet.":"Konto erstellt. Bitte bestätige deine E-Mail-Adresse über den zugesandten Link."));
  });
  $("#login-button").addEventListener("click",async()=>{authMode="login";const email=$("#auth-email").value.trim(),password=$("#auth-password").value;if(!email||password.length<6){showMessage("Bitte E-Mail und Passwort eingeben.");return;}const {error}=await supabaseClient.auth.signInWithPassword({email,password});showMessage(error?error.message:"Anmeldung erfolgreich.");});
  $("#logout-button").addEventListener("click",async()=>{const {error}=await supabaseClient.auth.signOut();showMessage(error?error.message:"Du wurdest abgemeldet.");});
}else{statusEl.textContent="Verbindung nicht verfügbar";showMessage("Die Supabase-Bibliothek konnte nicht geladen werden. Bitte Seite neu laden.");}
$("#dish-search").addEventListener("input",()=>renderDishes(visibleDishes));
$("#dish-carousel-prev").addEventListener("click",()=>{dishGrid.scrollBy({left:-dishGrid.clientWidth,behavior:"smooth"});});
$("#dish-carousel-next").addEventListener("click",()=>{dishGrid.scrollBy({left:dishGrid.clientWidth,behavior:"smooth"});});
dishGrid.addEventListener("scroll",()=>{const max=dishGrid.scrollWidth-dishGrid.clientWidth;$("#dish-carousel-prev").disabled=dishGrid.scrollLeft<=4;$("#dish-carousel-next").disabled=dishGrid.scrollLeft>=max-4;},{passive:true});
$("#dish-category-filter").addEventListener("change",()=>renderDishes(visibleDishes));
$("#dish-time-filter").addEventListener("change",()=>renderDishes(visibleDishes));
$("#dish-preparation-filter").addEventListener("change",()=>renderDishes(visibleDishes));
$("#dish-view-filter").addEventListener("change",()=>renderDishes(visibleDishes));
$("#quick-nav-toggle").addEventListener("click",()=>$("#quick-nav").classList.toggle("collapsed"));
$("#quick-nav-links").addEventListener("click",event=>{
  const button=event.target.closest("[data-nav-action]");if(!button)return;
  setQuickNavActive(button.dataset.navAction);
  const action=button.dataset.navAction;
  if(action==="home"){setQuickNavActive("home");$("#home-section").scrollIntoView({behavior:"smooth",block:"start"});}
  if(action==="week")$("#show-week-plan").click();
  if(action==="shopping")$("#create-shopping-list").click();
  if(action==="offers")$("#show-offers").click();
  if(action==="dishes")$("#show-dishes").click();
});
if("serviceWorker"in navigator&&location.protocol.startsWith("http"))window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(error=>console.warn("Offline-Funktion konnte nicht aktiviert werden:",error)));

// Begrüßungsbild: wechselt automatisch zu jeder vollen Stunde.
// Die Auswahl richtet sich nach der lokalen Stunde und bleibt dadurch für alle
// Besucher während derselben Stunde stabil.
const welcomePhotos=[
  {src:"https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=1100&q=85",alt:"Frisch zubereitete Pasta mit Tomaten und Kräutern"},
  {src:"https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1100&q=85",alt:"Bunte Schüssel mit frischen Zutaten"},
  {src:"https://images.unsplash.com/photo-1498837167922-ddd27525d352?auto=format&fit=crop&w=1100&q=85",alt:"Frische Zutaten und Gemüse für die Familienküche"},
  {src:"https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?auto=format&fit=crop&w=1100&q=85",alt:"Frischer Salat mit buntem Gemüse"},
  {src:"https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1100&q=85",alt:"Gesunde Gemüse-Bowl mit frischen Zutaten"}
];
const welcomePhoto=document.querySelector(".welcome-photo");
if(welcomePhoto){
  let welcomePhotoTimer;
  const updateWelcomePhoto=()=>{
    const hour=Math.floor(Date.now()/3600000);
    const photo=welcomePhotos[((hour%welcomePhotos.length)+welcomePhotos.length)%welcomePhotos.length];
    if(welcomePhoto.dataset.photoHour!==String(hour)){
      welcomePhoto.src=photo.src;
      welcomePhoto.alt=photo.alt;
      welcomePhoto.dataset.photoHour=String(hour);
    }
    clearTimeout(welcomePhotoTimer);
    const untilNextHour=3600000-(Date.now()%3600000)+100;
    welcomePhotoTimer=setTimeout(updateWelcomePhoto,untilNextHour);
  };
  updateWelcomePhoto();
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)updateWelcomePhoto();});
  window.addEventListener("focus",updateWelcomePhoto);
}

// Alpha 0.4.2: retailer date diagnostics enabled.
