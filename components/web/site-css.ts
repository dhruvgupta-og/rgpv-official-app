import { WebColors as c } from "@/constants/colors";

const FAINT = "#7C868E";
const DISPLAY = "Michroma_400Regular,Inter_600SemiBold,system-ui,sans-serif";
/** The dark lower part of the home page and the footer. */
const band = { ink: "#F1F3F5", muted: "#AEB7BE", line: "#3A4249", link: "#A9BBFF" };

/**
 * Styles for the website's own pages: silver background, wide Michroma headings, and the dial on the home page.
 * Black is for text and the current choice; blue ("rr-pdf") is for links that open a paper and the chosen semester.
 * Everything here is prefixed "rr-" and is only used by components/web.
 */
export const SITE_CSS = `
.rr-page{width:100%;max-width:1240px;margin:0 auto;padding:56px 20px 0;flex-grow:1;box-sizing:border-box;color:${c.text};font:400 16px/1.55 Inter_400Regular,system-ui,sans-serif}
.rr-page *,.rr-bar *,.rr-foot *{box-sizing:border-box}
.rr-page h1,.rr-page h2,.rr-page h3,.rr-page p{margin:0}
.rr-page h1{font:400 38px/1.28 ${DISPLAY};letter-spacing:-.02em;text-wrap:balance;max-width:820px;overflow-wrap:break-word}
.rr-page h2{font:400 20px/1.35 ${DISPLAY}}
.rr-page h3{font:400 17px/1.4 Inter_600SemiBold,system-ui,sans-serif;letter-spacing:-.005em}
.rr-page b,.rr-page strong{font-family:Inter_500Medium,system-ui,sans-serif;font-weight:400}
.rr-page a,.rr-crumbs a,.rr-foot a{color:inherit;text-decoration:none;cursor:pointer}
.rr-page a:hover,.rr-crumbs a:hover,.rr-foot a:hover{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.rr-page a.rr-pdf{color:${c.accent}}
.rr-page a.rr-inline{text-decoration:underline;text-decoration-thickness:1px;text-decoration-color:${FAINT};text-underline-offset:4px}
.rr-page :focus-visible,.rr-bar :focus-visible,.rr-foot :focus-visible,.rr-crumbs :focus-visible{outline:2px solid ${c.accent};outline-offset:3px;border-radius:4px}
.rr-crumbs{display:flex;flex-wrap:wrap;margin-bottom:22px;font:400 15px/1.5 Inter_400Regular,system-ui,sans-serif;color:${c.textMuted}}
.rr-crumbs a,.rr-crumbs span{white-space:nowrap}
.rr-crumbs i{font-style:normal;margin:0 8px;color:${FAINT}}
.rr-muted{color:${c.textMuted}}
.rr-sub{margin-top:14px!important;color:${c.textSecondary};font-size:18px;line-height:1.5;max-width:620px;text-wrap:pretty}
.rr-note{margin-top:14px!important;color:${c.textSecondary};max-width:680px}
.rr-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 20px;margin-top:64px;padding-bottom:10px}
.rr-head>:not(h2){font-size:15px;color:${c.textMuted}}
.rr-search{display:flex;align-items:center;height:54px;border-bottom:2px solid ${c.text}}
.rr-search input{flex:1;min-width:0;height:100%;padding:0 2px;border:0;outline:0;background:none;color:${c.text};font:400 18px Inter_400Regular,system-ui,sans-serif}
.rr-search input::placeholder{color:${c.textMuted};opacity:1}
.rr-search input:focus-visible{outline:0}
.rr-search:focus-within{border-bottom-color:${c.accent};box-shadow:0 1px 0 ${c.accent}}
.rr-search button{height:100%;padding:0 20px;border:0;background:none;color:${c.textSecondary};font:400 15px Inter_500Medium,system-ui,sans-serif;cursor:pointer}
.rr-pick{display:grid;grid-template-columns:104px minmax(0,1fr);align-items:center;gap:6px 0;margin-top:36px}
.rr-pick>span{color:${c.textMuted}}
.rr-seg{display:flex;flex-wrap:wrap;gap:4px;margin-left:-14px}
.rr-seg button{min-width:46px;height:44px;padding:0 14px;border:0;border-radius:22px;background:none;color:${c.textMuted};font:400 17px Inter_500Medium,system-ui,sans-serif;font-variant-numeric:tabular-nums;cursor:pointer;transition:background .15s,color .15s}
.rr-seg button:hover{color:${c.text};background:${c.cardLight}}
.rr-seg button[aria-pressed=true]{color:#fff;background:${c.text}}
.rr-pick .rr-seg{margin-left:0}
.rr-auto{margin:0}
.rr-page table{width:100%;border-collapse:collapse}
.rr-page td,.rr-page th{padding:15px 20px 15px 0;text-align:left;vertical-align:baseline;border-top:1px solid ${c.cardBorder};font-weight:400}
.rr-page tr:first-child>td{border-top-color:transparent}
.rr-page td:last-child{padding-right:0}
.rr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
.rr-subjects{table-layout:fixed}
.rr-subjects td{padding-top:20px;padding-bottom:20px}
.rr-subjects tr:first-child>td{border-top-color:${c.cardBorder}}
.rr-page .rr-subjects td:last-child{width:304px}
.rr-name{width:31%}
.rr-name a{font:400 18px/1.35 Inter_600SemiBold,system-ui,sans-serif;letter-spacing:-.01em}
.rr-links{display:flex;flex-wrap:wrap;gap:4px 16px}
.rr-links>*{white-space:nowrap}
.rr-quiet{color:${c.textMuted}}
.rr-quiet a:hover{color:${c.text}}
.rr-where{display:block;margin-top:2px;font-size:15px;color:${c.textMuted}}
.rr-last{margin-top:28px!important;color:${c.textMuted}}
.rr-last button{margin-left:14px}
.rr-textbtn{padding:0;border:0;background:none;color:${c.textMuted};font:inherit;cursor:pointer}
.rr-textbtn:hover{color:${c.text};text-decoration:underline;text-underline-offset:4px}
.rr-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 72px}
.rr-num{text-align:right!important;white-space:nowrap;font-variant-numeric:tabular-nums}
.rr-dates{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:26px 24px;margin-top:8px}
.rr-dates>div>:first-child{font:400 18px/1.4 ${DISPLAY}}
.rr-subject{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:0 88px;align-items:start}
.rr-side{margin-top:64px}
.rr-side ul{list-style:none;margin:12px 0 0;padding:0}
.rr-side li{padding:8px 0}
.rr-side li a{font-family:Inter_500Medium,system-ui,sans-serif}
.rr-side li span{display:block;font-size:15px;color:${c.textMuted}}
.rr-unit{display:grid;grid-template-columns:44px minmax(0,1fr);padding:20px 0;border-top:1px solid ${c.cardBorder}}
.rr-head+.rr-unit{border-top:0;padding-top:8px}
.rr-unit>span{font:400 18px/1.35 ${DISPLAY}}
.rr-unit p{margin:6px 0 10px;color:${c.textSecondary};max-width:600px}
.rr-cols{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:32px 48px;margin-top:10px}
.rr-cols h3{color:${c.textMuted};font-family:Inter_400Regular,system-ui,sans-serif;font-size:16px}
.rr-cols ul{list-style:none;margin:6px 0 0;padding:0}
.rr-cols li{padding:6px 0;line-height:1.4}
.rr-cols li span{display:block;font-size:14px;color:${c.textMuted}}
.rr-matrix{margin-top:36px;table-layout:fixed}
.rr-page .rr-matrix td,.rr-page .rr-matrix th{padding:2px;border:0;text-align:center;height:52px;vertical-align:middle;color:${c.textMuted};font-size:15px}
.rr-page .rr-matrix th:first-child{text-align:left}
.rr-matrix td a{display:flex;align-items:center;justify-content:center;height:48px;border-radius:24px;background:${c.cardLight};color:${c.text};font:400 16px ${DISPLAY}}
.rr-matrix td a:hover{background:${c.text};color:#fff;text-decoration:none}
.rr-exam{max-width:760px;margin-top:40px;padding:44px 48px;background:#fff;border-radius:4px}
.rr-exam header{text-align:center;padding-bottom:24px;color:${c.textSecondary}}
.rr-exam header h2{font:400 21px/1.3 Inter_600SemiBold,system-ui,sans-serif;color:${c.text};margin:4px 0}
.rr-exam section{padding-top:24px}
.rr-q{display:grid;grid-template-columns:30px minmax(0,1fr);padding:7px 0}
.rr-or{text-align:center;color:${c.textMuted}}
.rr-notes{max-width:680px;font-size:17px;line-height:1.65}
.rr-notes h3{margin-top:32px;font-size:19px}
.rr-notes ul{margin:10px 0 0;padding-left:20px}
.rr-notes li{padding:3px 0}
.rr-notes li::marker{color:${FAINT}}
.rr-notes dl{margin:6px 0 0}
.rr-notes dt{font-family:Inter_500Medium,system-ui,sans-serif;margin-top:12px}
.rr-notes dd{margin:0;color:${c.textSecondary}}
.rr-meter{height:8px;border-radius:4px;background:${c.accent}}
.rr-next{display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px 32px;margin-top:64px}
.rr-next a{display:block;font-family:Inter_500Medium,system-ui,sans-serif}
.rr-next span{color:${c.textMuted}}
.rr-next span a{color:${c.text}}
.rr-next span+span{text-align:right}
.rr-bar{position:relative;z-index:50;background:${c.background};color:${c.textSecondary};font:400 16px/1.4 Inter_500Medium,system-ui,sans-serif}
.rr-bar>div{display:flex;align-items:center;gap:28px;width:100%;max-width:1240px;height:72px;margin:0 auto;padding:0 20px}
.rr-bar a,.rr-bar button{color:inherit;font:inherit;text-decoration:none;background:none;border:0;padding:0;cursor:pointer;transition:color .15s}
.rr-bar a:hover,.rr-bar button:hover,.rr-bar [aria-current=page],.rr-bar [aria-expanded=true]{color:${c.text}}
.rr-bar .rr-brand{display:flex;align-items:center;gap:12px;color:${c.text};font:400 15px ${DISPLAY};margin-right:auto;white-space:nowrap}
.rr-bar .rr-menu{display:block;position:absolute;top:72px;left:0;right:0;max-width:none;height:auto;max-height:calc(100vh - 72px);overflow:auto;padding:0;background:${c.cardLight};box-shadow:0 24px 40px -16px rgba(0,0,0,.16)}
.rr-menu>div{width:100%;max-width:1240px;margin:0 auto;padding:4px 20px 28px}
.rr-bar .rr-menu a{display:block;padding:11px 0;color:${c.text}}
.rr-menu ul{list-style:none;margin:0;padding:0;columns:2 280px;column-gap:48px}
.rr-menu li{break-inside:avoid}
.rr-bar .rr-menu li a{display:flex;color:${c.textSecondary}}
.rr-bar .rr-menu li a:hover{color:${c.text}}
.rr-menu a b{flex:none;width:64px;color:${c.text};font-family:Inter_600SemiBold,system-ui,sans-serif;font-weight:400}
.rr-foot{margin-top:96px;padding:48px 20px 40px;background:${c.text};color:${band.muted};font:400 15px/1.6 Inter_400Regular,system-ui,sans-serif}
.rr-foot.rr-inset{margin-top:auto;padding-left:0;padding-right:0;box-shadow:0 0 0 100vmax ${c.text};clip-path:inset(0 -100vmax)}
.rr-foot>div{width:100%;max-width:1200px;margin:0 auto}
.rr-foot p{margin:14px 0 0}
.rr-foot nav{display:flex;flex-wrap:wrap;gap:0 22px}
.rr-foot a{line-height:36px}
.rr-foot a:hover{color:${band.ink}}
.rr-hero{display:grid;grid-template-columns:minmax(0,570px) minmax(0,1fr);grid-template-rows:auto 1fr;column-gap:72px;align-items:start}
.rr-hero>*{grid-column:2;min-width:0}
.rr-hero h1{padding-top:12px}
.rr-hero>.rr-dial{grid-column:1;grid-row:1/3}
.rr-dial{position:sticky;top:16px;width:100%;aspect-ratio:1;container-type:inline-size;cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.rr-dial:has(.rr-held),.rr-dial:has(.rr-held) button{cursor:grabbing}
.rr-dial svg,.rr-ring{position:absolute;inset:0;width:100%;height:100%}
.rr-dial path,.rr-mark path{stroke:${c.text};stroke-width:2;fill:none}
.rr-rim{fill:none;stroke:${c.text};stroke-width:3}
.rr-face{fill:${c.cardLight}}
.rr-hubdisc{fill:${c.text}}
.rr-ring{pointer-events:none;transition:transform .7s cubic-bezier(.3,.9,.25,1)}
.rr-ring button{position:absolute;display:flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:50%;background:none;color:${c.text};font-family:${DISPLAY};pointer-events:auto;cursor:pointer;transform:translate(-50%,-50%) rotate(var(--turn));transition:transform .7s cubic-bezier(.3,.9,.25,1),background .2s,color .2s}
.rr-ring.rr-held,.rr-ring.rr-held button{transition:background .2s,color .2s}
.rr-ring button:hover{text-decoration:underline;text-underline-offset:4px}
.rr-ring-branch button{width:max(54px,14cqw);height:max(54px,14cqw);font-size:max(12px,3.2cqw)}
.rr-ring-sem button{width:max(44px,9.7cqw);height:max(44px,9.7cqw);font-size:max(14px,3.4cqw)}
.rr-ring-branch button[aria-pressed=true]{background:${c.text};color:#fff}
.rr-ring-sem button[aria-pressed=true]{background:${c.accent};color:#fff}
.rr-hub{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);color:#fff;text-align:center;font:400 max(14px,4cqw)/1.3 ${DISPLAY};pointer-events:none}
.rr-arrow{position:absolute;left:100%;top:50%;width:5cqw;height:6.6cqw;transform:translate(-45%,-50%);background:${c.text};clip-path:polygon(0 50%,100% 0,100% 100%)}
.rr-hero .rr-subjects tr{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr);gap:0 20px;padding:13px 0 7px;border-top:1px solid ${c.cardBorder}}
.rr-page .rr-hero .rr-subjects td,.rr-page .rr-hero .rr-subjects td:last-child{width:auto;padding:0;border:0}
.rr-hero .rr-subjects td:last-child{grid-column:1/-1}
.rr-hero .rr-links>*{line-height:32px}
.rr-hero .rr-subjects td:nth-child(2) .rr-links{justify-content:flex-end}
.rr-top{display:flex;align-items:center;justify-content:space-between;gap:32px}
.rr-top>div{min-width:0}
.rr-mark{flex:none;width:180px;height:180px}
.rr-mark path,.rr-mark .rr-rim{stroke-width:5}
.rr-mark text{fill:#fff;font:400 72px ${DISPLAY};text-anchor:middle}
.rr-band{margin:72px calc(50% - 50vw) 0;padding:16px 20px 64px;background:${c.text};color:${band.ink}}
.rr-band .rr-two{max-width:1200px;margin:0 auto}
.rr-page .rr-band td{border-top-color:${band.line}}
.rr-page .rr-band a.rr-pdf{color:${band.link}}
.rr-band .rr-where,.rr-band .rr-muted{color:${band.muted}}
.rr-page:has(.rr-band)+.rr-foot{margin-top:0;padding-top:0}
.rr-foot :focus-visible,.rr-band :focus-visible{outline-color:${band.link}!important}
@media(max-width:1060px){
.rr-hero{grid-template-columns:minmax(0,1fr);grid-template-rows:none}
.rr-hero>*,.rr-hero>.rr-dial{grid-column:1;grid-row:auto}
.rr-dial{position:relative;top:0;max-width:570px;margin:20px auto 8px;width:calc(100% - 8px)}
}
@media(max-width:760px){
.rr-page{padding:28px 20px 0}
.rr-page h1{font-size:26px}
.rr-page h2{font-size:18px}
.rr-mark{display:none}
.rr-sub{font-size:17px}
.rr-crumbs{margin-bottom:16px}
.rr-bar>div{height:60px}
.rr-bar .rr-menu{top:60px;max-height:calc(100vh - 60px)}
.rr-foot{margin-top:72px}
.rr-pick{grid-template-columns:minmax(0,1fr);gap:4px;margin-top:24px}
.rr-pick .rr-seg{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));margin-bottom:12px}
.rr-pick .rr-seg.rr-nine{grid-template-columns:repeat(9,minmax(0,1fr))}
.rr-pick .rr-seg.rr-branches{grid-template-columns:repeat(4,minmax(0,1fr))}
.rr-pick .rr-seg button{min-width:0;padding:0;background:${c.cardLight}}
.rr-pick .rr-seg button[aria-pressed=true]{background:${c.text}}
.rr-two,.rr-subject{grid-template-columns:minmax(0,1fr)}
.rr-head,.rr-side{margin-top:48px}
.rr-subjects,.rr-subjects tbody,.rr-subjects tr,.rr-subjects td{display:block;width:auto}
.rr-subjects tr{padding:18px 0 12px;border-top:1px solid ${c.cardBorder}}
.rr-page .rr-subjects td,.rr-page .rr-subjects td:last-child{width:auto;padding:0;border:0}
.rr-page .rr-subjects td+td{padding-top:6px}
.rr-hero .rr-subjects tr{grid-template-columns:minmax(0,1fr);padding:16px 0 8px}
.rr-hero .rr-subjects td:nth-child(2) .rr-links{justify-content:flex-start}
.rr-page .rr-subjects td+td+td{padding-top:0}
.rr-links{gap:0 20px}
.rr-links>*{line-height:36px}
.rr-dates{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 16px}
.rr-dates>div>:first-child{font-size:16px}
.rr-unit{grid-template-columns:32px minmax(0,1fr)}
.rr-exam{padding:28px 20px}
.rr-page .rr-matrix td,.rr-page .rr-matrix th{font-size:13px;padding:1px;height:46px}
.rr-matrix td a{height:44px;font-size:14px}
}
@media print{.rr-bar,.rr-foot,.rr-noprint{display:none!important}.rr-exam{border:0;box-shadow:none;padding:0}}
@media(prefers-reduced-motion:reduce){.rr-page *,.rr-bar *{transition:none!important}}
`;
