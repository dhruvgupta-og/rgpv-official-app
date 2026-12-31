import { WebColors as c } from "@/constants/colors";

/**
 * Styles for the website's own pages: white page, ruled tables, underlined links.
 * Everything here is prefixed "rr-" and is only used by components/web.
 */
export const SITE_CSS = `
.rr-page{width:100%;max-width:1120px;margin:0 auto;padding:28px 20px 0;flex-grow:1;box-sizing:border-box;color:${c.text};font:400 16px/1.5 Inter_400Regular,Arial,sans-serif}
.rr-page *,.rr-bar *,.rr-foot *{box-sizing:border-box}
.rr-page h1,.rr-page h2,.rr-page h3,.rr-page p{margin:0}
.rr-page h1{font:400 34px/1.15 Inter_700Bold,Arial,sans-serif;letter-spacing:-.015em;text-wrap:balance}
.rr-page h2{font:400 21px/1.3 Inter_700Bold,Arial,sans-serif}
.rr-page h3{font:400 16px/1.4 Inter_700Bold,Arial,sans-serif}
.rr-page b,.rr-page strong{font-family:Inter_600SemiBold,Arial,sans-serif;font-weight:400}
.rr-crumbs{margin-bottom:14px;font:400 14px/1.5 Inter_400Regular,Arial,sans-serif;color:${c.textMuted}}
.rr-page a,.rr-crumbs a{color:${c.primary};text-decoration:underline;text-decoration-thickness:1px;text-decoration-color:#8FB3A7;text-underline-offset:4px;cursor:pointer}
.rr-page a:hover{text-decoration-thickness:2px;text-decoration-color:currentColor}
.rr-page :focus-visible,.rr-bar :focus-visible,.rr-foot :focus-visible{outline:3px solid ${c.warning};outline-offset:2px}
.rr-muted{color:${c.textMuted}}
.rr-sub{margin-top:6px!important;color:${c.textSecondary};max-width:680px}
.rr-head{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:space-between;gap:4px 20px;margin-top:44px;padding-bottom:8px;border-bottom:2px solid ${c.text}}
.rr-search{display:flex;align-items:center;height:48px;border:2px solid ${c.text};background:#fff}
.rr-search input{flex:1;min-width:0;height:100%;padding:0 14px;border:0;outline:0;background:none;color:${c.text};font:400 17px Inter_400Regular,Arial,sans-serif}
.rr-search input:focus-visible{outline:0}
.rr-search:focus-within{outline:3px solid ${c.warning};outline-offset:1px}
.rr-search button{height:100%;padding:0 14px;border:0;background:none;color:${c.primary};font:400 15px Inter_500Medium,Arial,sans-serif;text-decoration:underline;cursor:pointer}
.rr-pick{display:grid;grid-template-columns:96px minmax(0,1fr);align-items:center;gap:10px 0;margin-top:26px}
.rr-seg{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));border:1px solid ${c.textMuted};border-width:1px 0 0 1px}
.rr-seg button{height:44px;padding:0 6px;border:1px solid ${c.textMuted};border-width:0 1px 1px 0;background:#fff;color:${c.text};font:400 16px Inter_500Medium,Arial,sans-serif;cursor:pointer}
.rr-seg button:hover{background:${c.cardLight}}
.rr-seg button[aria-pressed=true]{background:${c.primary};color:#fff;font-family:Inter_700Bold,Arial,sans-serif}
.rr-seg.rr-auto{display:flex;flex-wrap:wrap;border:0;padding:1px 0 0 1px}
.rr-seg.rr-auto button{margin:-1px 0 0 -1px;padding:0 16px;min-width:48px;height:45px;border-width:1px}
.rr-page table{width:100%;border-collapse:collapse}
.rr-page th{padding:9px 16px 9px 0;text-align:left;vertical-align:bottom;font:400 14px/1.3 Inter_400Regular,Arial,sans-serif;color:${c.textMuted};border-bottom:1px solid ${c.textMuted}}
.rr-page td{padding:13px 16px 13px 0;vertical-align:top;border-bottom:1px solid ${c.cardBorder}}
.rr-page th:last-child,.rr-page td:last-child{padding-right:0}
@media(hover:hover) and (min-width:761px){.rr-page tbody tr:hover td{background:${c.backgroundLight}}}
.rr-code{white-space:nowrap;font-variant-numeric:tabular-nums}
.rr-name a{color:${c.text};font-family:Inter_600SemiBold,Arial,sans-serif;font-size:17px;text-decoration-color:#B4BDB9}
.rr-links{display:flex;flex-wrap:wrap;gap:3px 18px}
.rr-links>*{white-space:nowrap}
.rr-where{display:block;font-size:14px;color:${c.textMuted}}
.rr-last{display:flex;align-items:baseline;gap:16px;margin-top:22px!important}
.rr-textbtn{padding:0;border:0;background:none;color:${c.primary};font:inherit;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.rr-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 56px}
.rr-num{text-align:right!important;white-space:nowrap;font-variant-numeric:tabular-nums}
.rr-subject{display:grid;grid-template-columns:minmax(0,1fr) 270px;gap:0 64px;align-items:start}
.rr-side{margin-top:44px}
.rr-side h2{padding-bottom:8px;border-bottom:2px solid ${c.text}}
.rr-side ul{list-style:none;margin:0;padding:0}
.rr-side li{padding:11px 0;border-bottom:1px solid ${c.cardBorder}}
.rr-side li span{display:block;font-size:14px;color:${c.textMuted}}
.rr-unit{display:grid;grid-template-columns:76px minmax(0,1fr);padding:18px 0;border-bottom:1px solid ${c.cardBorder}}
.rr-unit p{margin:4px 0 6px;color:${c.textSecondary};max-width:640px}
.rr-cols{columns:3 260px;column-gap:48px;margin-top:16px}
.rr-cols section{break-inside:avoid;padding-bottom:22px}
.rr-cols ul{list-style:none;margin:4px 0 0;padding:0}
.rr-cols li{display:grid;grid-template-columns:74px minmax(0,1fr);padding:4px 0;line-height:1.4}
.rr-matrix td,.rr-matrix th{padding:0!important;text-align:center;height:46px;vertical-align:middle}
.rr-matrix tbody th{border-bottom-color:${c.cardBorder};font-size:16px}
.rr-matrix th:first-child{text-align:left;color:${c.text}}
.rr-matrix td a{display:flex;align-items:center;justify-content:center;height:46px;font-family:Inter_600SemiBold,Arial,sans-serif}
.rr-matrix td a:hover{background:${c.primary};color:#fff}
.rr-exam{max-width:800px;margin-top:28px;padding:32px 36px 28px;border:1px solid ${c.text}}
.rr-exam header{text-align:center;padding-bottom:18px;border-bottom:1px solid ${c.text}}
.rr-exam section{padding-top:20px}
.rr-q{display:grid;grid-template-columns:28px minmax(0,1fr);padding:6px 0}
.rr-or{text-align:center}
.rr-notes{max-width:720px}
.rr-notes h3{margin-top:26px}
.rr-notes ul{margin:8px 0 0;padding-left:20px}
.rr-notes li{padding:3px 0}
.rr-notes dl{margin:8px 0 0}
.rr-notes dt{font-family:Inter_600SemiBold,Arial,sans-serif;margin-top:10px}
.rr-notes dd{margin:0;color:${c.textSecondary}}
.rr-next{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 32px;margin-top:36px;padding-top:14px;border-top:1px solid ${c.textMuted}}
.rr-bar{position:relative;z-index:50;background:${c.primaryDark};color:#fff;font:400 16px/1.4 Inter_500Medium,Arial,sans-serif}
.rr-bar>div{display:flex;align-items:center;gap:28px;width:100%;max-width:1120px;height:56px;margin:0 auto;padding:0 20px}
.rr-bar a,.rr-bar button{color:#fff;font:inherit;text-decoration:none;background:none;border:0;padding:0;cursor:pointer}
.rr-bar a:hover,.rr-bar button:hover{text-decoration:underline;text-underline-offset:5px}
.rr-bar [aria-current=page],.rr-bar [aria-expanded=true]{text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:6px}
.rr-bar .rr-brand{font:400 19px Inter_700Bold,Arial,sans-serif;margin-right:auto;white-space:nowrap}
.rr-bar .rr-brand:hover{text-decoration:none}
.rr-bar .rr-menu{display:block;position:absolute;top:56px;left:0;right:0;max-width:none;height:auto;max-height:calc(100vh - 56px);overflow:auto;padding:0;background:#fff;color:${c.text};border-bottom:2px solid ${c.text}}
.rr-menu>div{width:100%;max-width:1120px;margin:0 auto;padding:12px 20px 20px}
.rr-bar .rr-menu a{display:block;padding:10px 0;color:${c.text};border-bottom:1px solid ${c.cardBorder}}
.rr-menu ul{list-style:none;margin:0;padding:0;columns:2 280px;column-gap:48px}
.rr-menu li{break-inside:avoid}
.rr-bar .rr-menu li a{display:flex}
.rr-menu a b{flex:none;width:64px;font-family:Inter_700Bold,Arial,sans-serif;font-weight:400}
.rr-foot{margin-top:72px;padding:22px 20px 30px;border-top:1px solid ${c.textMuted};color:${c.textSecondary};font:400 15px/1.6 Inter_400Regular,Arial,sans-serif}
.rr-foot>div{width:100%;max-width:1080px;margin:0 auto}
.rr-foot p{margin:0 0 6px}
.rr-foot nav{display:flex;flex-wrap:wrap;gap:2px 22px;margin-bottom:12px}
.rr-foot a{color:${c.text};line-height:36px;text-decoration-color:#B4BDB9;text-underline-offset:4px}
@media(max-width:760px){
.rr-page{padding-top:20px}
.rr-page h1{font-size:28px}
.rr-pick{grid-template-columns:minmax(0,1fr);gap:4px;margin-top:18px}
.rr-pick .rr-seg{margin-bottom:10px}
.rr-pick .rr-branches{grid-template-columns:repeat(4,minmax(0,1fr))}
.rr-two,.rr-subject{grid-template-columns:minmax(0,1fr)}
.rr-head{margin-top:36px}
.rr-side{margin-top:36px}
.rr-subjects,.rr-subjects tbody,.rr-subjects tr,.rr-subjects td{display:block}
.rr-subjects thead{display:none}
.rr-subjects tr{padding:14px 0 10px;border-bottom:1px solid ${c.cardBorder}}
.rr-subjects td{padding:0;border:0}
.rr-subjects .rr-code{font-size:14px;color:${c.textMuted}}
.rr-subjects td.rr-links-cell{padding-top:4px}
.rr-links{gap:0 20px}
.rr-links>*{line-height:34px}
.rr-unit{grid-template-columns:minmax(0,1fr)}
.rr-exam{padding:20px 16px}
}
@media print{.rr-bar,.rr-foot,.rr-noprint{display:none!important}}
`;
