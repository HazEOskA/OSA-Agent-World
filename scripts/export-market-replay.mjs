import {readFile,writeFile} from "node:fs/promises";
const root=new URL("../apps/world/public/market-replay/",import.meta.url);
const [html,engine,ui,snapshot]=await Promise.all(["index.html","engine.mjs","ui.mjs","snapshot.json"].map(p=>readFile(new URL(p,root),"utf8")));
const js = "globalThis.OSA_OFFLINE_SNAPSHOT = "+JSON.stringify(JSON.parse(snapshot))+";\n"+
  engine.replace(/^export /gm,"")+ui.replace(/^import [^\n]*\n/,"");
const slot='<script type="module" src="./ui.mjs"></script>';
if (!html.includes(slot)) throw new Error("Nie znaleziono miejsca na moduł");
await writeFile(process.argv[2]??"OSA-Market-Replay.html",html.replace(slot,()=>'<script type="module">\n'+js.replaceAll("</script","<\\/script")+'\n</script>'));
