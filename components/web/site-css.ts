import { WebColors as c } from "@/constants/colors";

const FAINT = "#9AA09C";

/**
 * Styles for the website's own pages. White space does the separating: no boxes, no heavy rules.
 * Black is for text and the current choice; green ("rr-pdf") is only for links that open a paper.
 * Everything here is prefixed "rr-" and is only used by components/web.
 */
export const SITE_CSS = `
.rr-page{width:100%;max-width:1040px;margin:0 auto;padding:56px 20px 0;flex-grow:1;box-sizing:border-box;color:${c.text};font:400 16px/1.55 Inter_400Regular,system-ui,sans-serif}
.rr-page *,.rr-bar *,.rr-foot *{box-sizing:border-box}
.rr-page h1,.rr-page h2,.rr-page h3,.rr-page p{margin:0}
.rr-page h1{font:400 44px/1.08 Inter_600SemiBold,system-ui,sans-serif;letter-spacing:-.03em;text-wrap:balance;max-width:820px}
.rr-page h2{font:400 21px/1.3 Inter_600SemiBold,system-ui,sans-serif;letter-spacing:-.012em}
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
.rr-search{display:flex;align-items:center;height:58px;border-radius:12px;background:${c.cardLight};transition:box-shadow .15s}
.rr-search input{flex:1;min-width:0;height:100%;padding:0 20px;border:0;outline:0;background:none;color:${c.text};font:400 18px Inter_400Regular,system-ui,sans-serif}
.rr-search input::placeholder{color:${c.textMuted};opacity:1}
.rr-search input:focus-visible{outline:0}
.rr-search:focus-within{box-shadow:inset 0 0 0 2px ${c.text}}
.rr-search button{height:100%;padding:0 20px;border:0;background:none;color:${c.textSecondary};font:400 15px Inter_500Medium,system-ui,sans-serif;cursor:pointer}
.rr-pick{display:grid;grid-template-columns:104px minmax(0,1fr);align-items:center;gap:6px 0;margin-top:36px}
.rr-pick>span{color:${c.textMuted}}
.rr-seg{display:flex;flex-wrap:wrap;gap:4px;margin-left:-14px}
.rr-seg button{min-width:46px;height:44px;padding:0 14px;border:0;border-radius:10px;background:none;color:${c.textMuted};font:400 17px Inter_500Medium,system-ui,sans-serif;font-variant-numeric:tabular-nums;cursor:pointer;transition:background .15s,color .15s}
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
.rr-dates>div>:first-child{font:400 21px/1.3 Inter_600SemiBold,system-ui,sans-serif;letter-spacing:-.015em}
.rr-subject{display:grid;grid-template-columns:minmax(0,1fr) 250px;gap:0 88px;align-items:start}
.rr-side{margin-top:64px}
.rr-side ul{list-style:none;margin:12px 0 0;padding:0}
.rr-side li{padding:8px 0}
.rr-side li a{font-family:Inter_500Medium,system-ui,sans-serif}
.rr-side li span{display:block;font-size:15px;color:${c.textMuted}}
.rr-unit{display:grid;grid-template-columns:44px minmax(0,1fr);padding:20px 0;border-top:1px solid ${c.cardBorder}}
.rr-head+.rr-unit{border-top:0;padding-top:8px}
.rr-unit>span{font:400 17px/1.4 Inter_500Medium,system-ui,sans-serif;color:${FAINT}}
.rr-unit p{margin:6px 0 10px;color:${c.textSecondary};max-width:600px}
.rr-cols{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:32px 48px;margin-top:10px}
.rr-cols h3{color:${c.textMuted};font-family:Inter_400Regular,system-ui,sans-serif;font-size:16px}
.rr-cols ul{list-style:none;margin:6px 0 0;padding:0}
.rr-cols li{padding:6px 0;line-height:1.4}
.rr-cols li span{display:block;font-size:14px;color:${c.textMuted}}
.rr-matrix{margin-top:36px;table-layout:fixed}
.rr-page .rr-matrix td,.rr-page .rr-matrix th{padding:2px;border:0;text-align:center;height:52px;vertical-align:middle;color:${c.textMuted};font-size:15px}
.rr-page .rr-matrix th:first-child{text-align:left}
.rr-matrix td a{display:flex;align-items:center;justify-content:center;height:48px;border-radius:10px;background:${c.cardLight};color:${c.text};font:400 17px Inter_600SemiBold,system-ui,sans-serif}
.rr-matrix td a:hover{background:${c.text};color:#fff;text-decoration:none}
.rr-exam{max-width:760px;margin-top:40px;padding:44px 48px;border:1px solid ${c.cardBorder};border-radius:4px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 12px 32px rgba(0,0,0,.05)}
.rr-exam header{text-align:center;padding-bottom:24px;color:${c.textSecondary}}
.rr-exam header h2{color:${c.text};margin:4px 0}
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
.rr-meter{height:8px;border-radius:4px;background:${c.text}}
.rr-next{display:flex;flex-wrap:wrap;justify-content:space-between;gap:20px 32px;margin-top:64px}
.rr-next a{display:block;font-family:Inter_500Medium,system-ui,sans-serif}
.rr-next span{color:${c.textMuted}}
.rr-next span a{color:${c.text}}
.rr-next span+span{text-align:right}
.rr-bar{position:relative;z-index:50;background:#fff;color:${c.textSecondary};font:400 16px/1.4 Inter_500Medium,system-ui,sans-serif}
.rr-bar>div{display:flex;align-items:center;gap:28px;width:100%;max-width:1040px;height:72px;margin:0 auto;padding:0 20px}
.rr-bar a,.rr-bar button{color:inherit;font:inherit;text-decoration:none;background:none;border:0;padding:0;cursor:pointer;transition:color .15s}
.rr-bar a:hover,.rr-bar button:hover,.rr-bar [aria-current=page],.rr-bar [aria-expanded=true]{color:${c.text}}
.rr-bar .rr-brand{color:${c.text};font:400 18px Inter_600SemiBold,system-ui,sans-serif;letter-spacing:-.015em;margin-right:auto;white-space:nowrap}
.rr-bar .rr-menu{display:block;position:absolute;top:72px;left:0;right:0;max-width:none;height:auto;max-height:calc(100vh - 72px);overflow:auto;padding:0;background:#fff;box-shadow:0 24px 40px -16px rgba(0,0,0,.16)}
.rr-menu>div{width:100%;max-width:1040px;margin:0 auto;padding:4px 20px 28px}
.rr-bar .rr-menu a{display:block;padding:11px 0;color:${c.text}}
.rr-menu ul{list-style:none;margin:0;padding:0;columns:2 280px;column-gap:48px}
.rr-menu li{break-inside:avoid}
.rr-bar .rr-menu li a{display:flex;color:${c.textSecondary}}
.rr-bar .rr-menu li a:hover{color:${c.text}}
.rr-menu a b{flex:none;width:64px;color:${c.text};font-family:Inter_600SemiBold,system-ui,sans-serif;font-weight:400}
.rr-foot{margin-top:96px;padding:0 20px 40px;color:${c.textMuted};font:400 15px/1.6 Inter_400Regular,system-ui,sans-serif}
.rr-foot.rr-inset{padding-left:0;padding-right:0}
.rr-foot>div{width:100%;max-width:1000px;margin:0 auto}
.rr-foot p{margin:14px 0 0}
.rr-foot nav{display:flex;flex-wrap:wrap;gap:0 22px}
.rr-foot a{line-height:36px}
.rr-foot a:hover{color:${c.text}}
@media(max-width:760px){
.rr-page{padding:28px 20px 0}
.rr-page h1{font-size:34px}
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
.rr-page .rr-subjects td+td+td{padding-top:0}
.rr-links{gap:0 20px}
.rr-links>*{line-height:36px}
.rr-dates{grid-template-columns:repeat(2,minmax(0,1fr));gap:20px 16px}
.rr-dates>div>:first-child{font-size:20px}
.rr-unit{grid-template-columns:32px minmax(0,1fr)}
.rr-exam{padding:28px 20px}
.rr-page .rr-matrix td,.rr-page .rr-matrix th{font-size:13px;padding:1px;height:46px}
.rr-matrix td a{height:44px;border-radius:8px;font-size:16px}
}
@media print{.rr-bar,.rr-foot,.rr-noprint{display:none!important}.rr-exam{border:0;box-shadow:none;padding:0}}
@media(prefers-reduced-motion:reduce){.rr-page *,.rr-bar *{transition:none!important}}
`;
