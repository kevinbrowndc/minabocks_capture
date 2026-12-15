"""Render the shared site shell and region content as initial HTML. No deploy-time build required."""
from pathlib import Path
import html
import json
import re

ROOT = Path(__file__).resolve().parents[1]
PARTS = Path(__file__).resolve().parent / "_minabocks"
BASE = "https://minabocks.com"
ORG = BASE + "/#organization"
IMAGE = BASE + "/assets/minabocks-home-card-landscape.jpg"
CALL = "/?intent=call#contact"
SERVICES = [
    ("Web Design", "/web-design-owensboro-ky/"),
    ("Custom Web Apps", "/custom-software-web-apps-kentucky/"),
    ("Mobile App Development", "/mobile-app-development-western-kentucky/"),
    ("AI Automation", "/ai-automation-business-kentucky/"),
]
REGIONS = json.loads((PARTS / "regions.json").read_text())
HEADER = (PARTS / "site-header.html").read_text().strip()
FOOTER = (PARTS / "site-footer.html").read_text().strip()
PUBLIC = {
    "index.html": "/",
    "about/index.html": "/about/",
    "projects/index.html": "/projects/",
    **{path.strip("/") + "/index.html": path for _, path in SERVICES},
    "sample-proposal/index.html": "/sample-proposal/",
    "sample-dashboard/index.html": "/sample-dashboard/",
    "404.html": None,
    "success.html": None,
}
e = html.escape

def marker(name, source):
    return f"<!-- mb:{name}:start -->\n{source}\n<!-- mb:{name}:end -->"

def current(header, path):
    if not path:
        return header
    nav_start = header.index("<nav ")
    return header[:nav_start] + header[nav_start:].replace(f'href="{path}"', f'href="{path}" aria-current="page"', 1)

def render_shell(source, path):
    for name, template in (("header", current(HEADER, path)), ("footer", FOOTER)):
        new = marker(name, template)
        source, count = re.subn(rf"<!-- mb:{name}:start -->[\s\S]*?<!-- mb:{name}:end -->",
                                lambda _: new, source, count=1)
        assert count == 1, (path, name)
    return source

def crumb(label=None):
    middle = '<li aria-current="page">Locations</li>' if label is None else '<li><a href="/locations/">Locations</a></li>'
    final = "" if label is None else f'<li aria-current="page">{e(label)}</li>'
    return f'<nav class="crumb regional-crumb" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li>{middle}{final}</ol></nav>'

def cta():
    return f'<a class="btn" href="{CALL}">Request a Free Call</a>'

def section(title, items, variant=""):
    cards = "\n".join(f'<article class="card"><h3>{e(h)}</h3><p>{e(p)}</p></article>' for h,p in items)
    return f'<section class="section wrap"><h2>{e(title)}</h2><div class="grid regional-grid {variant}">{cards}</div></section>'

def schema(region, url):
    areas = []
    for city, county, state in region["places"]:
        state_obj = {"@type":"State", "name":state}
        county_obj = {"@type":"AdministrativeArea", "name":county, "containedInPlace":state_obj}
        for place in ({"@type":"City", "name":city, "containedInPlace":county_obj}, county_obj, state_obj):
            if place not in areas:
                areas.append(place)
    crumbs = [("Home", BASE+"/"), ("Locations", BASE+"/locations/"), (region["label"], url)]
    return {"@context":"https://schema.org", "@graph":[
        {"@type":"Service", "@id":url+"#service", "name":region["h1"], "url":url,
         "serviceType":["Web design","Custom web application development","Mobile app development","AI automation"],
         "provider":{"@id":ORG}, "areaServed":areas},
        {"@type":"Organization","@id":ORG,"name":"Minabocks","url":BASE+"/","telephone":"+12023170875",
         "address":{"@type":"PostalAddress","addressLocality":"Owensboro","addressRegion":"KY","addressCountry":"US"}},
        {"@type":"BreadcrumbList","@id":url+"#breadcrumb","itemListElement":[
            {"@type":"ListItem","position":i,"name":name,"item":item} for i,(name,item) in enumerate(crumbs,1)]},
        {"@type":"FAQPage","@id":url+"#faq","url":url,"breadcrumb":{"@id":url+"#breadcrumb"},
         "mainEntity":[{"@type":"Question","name":q,"acceptedAnswer":{"@type":"Answer","text":a}}
                       for q,a in region["faq"]]}
    ]}

def document(path, title, desc, inside, structured=None):
    url = BASE + path
    tags = [
        ("property","og:type","website"),("property","og:site_name","Minabocks"),
        ("property","og:locale","en_US"),("property","og:url",url),
        ("property","og:title",title),("property","og:description",desc),
        ("property","og:image",IMAGE),("property","og:image:width","1200"),
        ("property","og:image:height","630"),("property","og:image:alt","Minabocks web development and software studio"),
        ("name","twitter:card","summary_large_image"),("name","twitter:title",title),
        ("name","twitter:description",desc),("name","twitter:image",IMAGE),
        ("name","twitter:image:alt","Minabocks web development and software studio"),
    ]
    metadata = "\n".join(f'<meta {kind}="{key}" content="{e(value)}">' for kind,key,value in tags)
    ld = (f'<script type="application/ld+json">\n{json.dumps(structured,indent=2,ensure_ascii=False).replace("<",chr(92)+"u003c")}\n</script>'
          if structured else "")
    raw = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48">
{metadata}
<link rel="stylesheet" href="/assets/service-pages.css">
<link rel="stylesheet" href="/assets/regional-pages.css">
<link rel="stylesheet" href="/assets/site-shell.css">
<script src="/assets/site-shell.js" defer></script>
<script src="/analytics.js" defer></script>
{ld}
</head>
<body class="regional-page">
<a href="#main" class="skip">Skip to main content</a>
{marker("header",HEADER)}
<main id="main">
{inside}
</main>
{marker("footer",FOOTER)}
</body>
</html>
'''
    return render_shell(raw, path)

def regional_page(region):
    label, place = region["label"], region["short"]
    path = f'/locations/{region["slug"]}/'
    hero = f'''<section class="hero regional-hero" aria-labelledby="regional-title">
<div class="wrap">{crumb(label)}
<p class="eyebrow">{e(region["tag"])}</p>
<h1 id="regional-title">{e(region["h1"])}</h1>
<p class="intro">{e(region["intro"])}</p>{cta()}
<p class="route-note">{e(region["route"])}</p>
</div></section>'''
    cards = "\n".join(f'<article class="card"><h3><a href="{href}">{e(title)}</a></h3><p>{e(copy)}</p></article>'
                       for (title,href),copy in zip(SERVICES,region["cards"]))
    proof = ('<p class="proof"><a href="https://acousticbeacon.com/">Acoustic Beacon website</a> · '
             '<a href="https://play.google.com/store/apps/details?id=com.acousticbeacon.consumer">Acoustic Beacon on Google Play</a> · '
             '<a href="/sample-dashboard/">Operations dashboard demo</a></p>'
             if region["slug"] == "bowling-green-ky" else "")
    badge = ('<p class="proof"><a href="https://play.google.com/store/apps/dev?id=7832661300227108130">'
             '<img src="/assets/google-play-icon.svg" width="19" height="19" alt="" style="vertical-align:middle;margin-right:.4rem">'
             'Our apps on Google Play</a></p>')
    services_section = f'<section class="section wrap"><h2>Engineering Services Available in {e(place)}</h2><div class="grid regional-grid four">{cards}</div>{proof}{badge}</section>'
    faq = "\n".join(f'<details><summary>{e(q)}</summary><p>{e(a)}</p></details>' for q,a in region["faq"])
    content = "\n".join([
        hero, section(region["focus"],region["scenarios"]), services_section,
        section(region["partner"],region["points"]),
        f'<section class="section wrap" id="faq"><h2>Frequently asked questions</h2><div class="regional-faq">{faq}</div></section>',
        f'<section class="wrap section regional-cta"><div class="feature"><h2>What would you like to fix first?</h2><p>{e(region["start"])}</p>{cta()}</div></section>'
    ])
    assert 55 <= len(region["title"]) <= 60 and 145 <= len(region["description"]) <= 155
    return path,document(path,region["title"],region["description"],content,schema(region,BASE+path))

def hub():
    lead = "Minabocks is based in Owensboro, Kentucky. Compare where we work and which projects make the most sense to start in each region."
    summaries = [
        "Cross-river lead routing, quote intake, and faster business websites.",
        "Manufacturer RFQs, dispatch, inventory, and integrations.",
        "Offline field inspections, customer portals, and website redesigns."
    ]
    cards = "".join(f'<article class="card"><h2><a href="/locations/{r["slug"]}/">{e(r["label"])}</a></h2><p>{e(s)}</p></article>'
                    for r,s in zip(REGIONS,summaries))
    content = f'''<section class="section wrap">{crumb()}<p class="eyebrow">Our service areas</p>
<h1>Web development across Western Kentucky and the Tri-State</h1>
<p class="intro">{e(lead)}</p><p>In Owensboro? <a href="/">Start with our Owensboro studio</a>.</p></section>
<section class="section wrap" aria-label="Regional service areas"><div class="grid regional-grid">{cards}</div>{cta()}</section>'''
    return "/locations/",document("/locations/","Western Kentucky & Tri-State Service Areas | Minabocks",lead,content)

def main():
    for filename,path in PUBLIC.items():
        target=ROOT/filename
        target.write_text(render_shell(target.read_text(),path))
    for path,page in [hub(), *[regional_page(r) for r in REGIONS]]:
        target = ROOT/path.strip("/")/"index.html"
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_text(page)

if __name__ == "__main__":
    main()
