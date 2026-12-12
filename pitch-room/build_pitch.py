"""Build public/pitch.html, the TWB presenter room, from content.py.

    npm run pitch:build                      # page only
    npm run pitch:build -- --downloads DIR   # also write the script and Q&A files for Drive

The page is self-contained: slide previews are embedded, and every file it links (demo, decks, PDF,
scripts, Q&A, transcript, subtitles) is a Google Drive link from drive.json. Nothing else is served
from Vercel. Adapted from the Kairos presenter-room builder (website/scripts/build-pitch.py).
"""
from pathlib import Path
import argparse
import base64
import html
import importlib.util
import json
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUTPUT = ROOT / 'public' / 'pitch.html'
e = html.escape
sys.path.insert(0, str(HERE))
from demo_transcripts import transcript_items  # noqa: E402


def load_content():
    spec = importlib.util.spec_from_file_location('content', HERE / 'content.py')
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def mmss(s):
    s = int(round(s))
    return f'{s // 60}:{s % 60:02}'


def timed_slides(content, presenter):
    elapsed, slides = 0, []
    for i, source in enumerate(content.slides_for_presenter(presenter), 1):
        slide = dict(source, n=i, start=elapsed, end=elapsed + source['seconds'])
        slide['words'] = sum(len(p.split()) for p in source['paragraphs'])
        slides.append(slide)
        elapsed = slide['end']
    return slides


def drive_links(content):
    view = 'https://drive.google.com/file/d/{}/view'
    return {name: view.format(fid) for name, fid in content.DRIVE['files'].items() if fid}


def script_markdown(content, slides, presenter):
    who = content.PRESENTERS[presenter]['name']
    words = sum(s['words'] for s in slides)
    out = ['# ' + content.PAGE['script_title'], content.TEAM, f'Lead presenter: {who}.',
           f'{len(slides)} slides, {words} live words. Six minutes including the demo: plan about '
           f'{content.WORDS_PER_MINUTE:.0f} words a minute for the live parts.', content.PAGE['script_intro']]
    for s in slides:
        out += [f'## Slide {s["n"]}: {s["title"]}', f'{who} · {mmss(s["start"])} to {mmss(s["end"])}']
        out += s['paragraphs']
        if s.get('recorded_transcript'):
            out += ['### Recorded demo transcription']
            out += [f'*[{t}]*' if kind == 'pause' else t for kind, t in transcript_items(s)]
        out += [f'Delivery: {s["cue"]}']
    out += ['## Short explanation'] + content.SHORT_PITCH
    return '\n\n'.join(out) + '\n'


def qa_markdown(content):
    out = ['# ' + content.PAGE['qa_title'], '', content.TEAM, '', content.PAGE['qa_intro']]
    for category, rows in content.GROUPS:
        out += ['', f'## {category}', '']
        for q in rows:
            out += [f'### {q["display_number"]}. {"★ " if q["priority"] else ""}{q["question"]}', '', q['answer'], '']
            if q.get('sources'):
                out += ['Sources: ' + ' · '.join(f'[{t}]({u})' for t, u in q['sources']), '']
    return '\n'.join(out) + '\n'


def files_dialog(content, links, presenter):
    def item(name, label, note, kind=''):
        url = links.get(name)
        if not url:
            return ''
        extra = ' data-file-script' if kind == 'script' else ''
        sub = (f'<span data-file-script-name>For {e(content.PRESENTERS[presenter]["name"])}</span>'
               if kind == 'script' else f'<span>{e(note)}</span>')
        return (f'<a class="presentation-file" href="{e(url)}" target="_blank" rel="noopener"{extra}>'
                f'<strong>{e(label)}</strong>{sub}</a>')
    rows = [
        item('Kairos-TWB-Demo.mp4', 'Demo video', 'The 3:16 recording of the working prototype'),
        item('Kairos-TWB-Deck-with-Demo.pptx', 'PowerPoint with the demo', 'Present from this: slide 5 plays the recording'),
        item('Kairos-TWB-Deck.pptx', 'PowerPoint', f'The same {len(content.SLIDES)} slides without the video'),
        item('Kairos-TWB-Deck.pdf', 'Pitch deck PDF', 'A static copy of the slides'),
        f'<a class="presentation-file" href="#" target="_blank" rel="noopener" data-file-script hidden><strong>Pitch script</strong><span data-file-script-name>For {e(content.PRESENTERS[presenter]["name"])}</span></a>',
        item('Kairos-TWB-QA.md', 'Questions and answers', f'All {len(content.QUESTIONS)} rehearsal questions'),
        item('Kairos-TWB-Demo-transcript.txt', 'Demo transcript', 'Every recorded word, with the section cards'),
        item('Kairos-TWB-Demo.en.srt', 'Demo subtitles (SRT)', 'Timed to the 3:16 recording'),
        item('Kairos-TWB-Demo.en.vtt', 'Demo subtitles (VTT)', 'Timed to the 3:16 recording'),
    ]
    folder = content.DRIVE['folder']
    tray = '<nav class="file-shortcuts" aria-label="Presentation files">'
    if links.get('Kairos-TWB-Demo.mp4'):
        tray += f'<a class="file-shortcut" href="{e(links["Kairos-TWB-Demo.mp4"])}" target="_blank" rel="noopener">Demo video</a>'
    if links.get('Kairos-TWB-Deck-with-Demo.pptx'):
        tray += f'<a class="file-shortcut" href="{e(links["Kairos-TWB-Deck-with-Demo.pptx"])}" target="_blank" rel="noopener">Pitch deck</a>'
    tray += ('<button type="button" class="file-shortcut files-open" id="open-presentation-files" aria-haspopup="dialog" '
             'aria-controls="presentation-files-dialog">All files</button></nav>')
    dialog = ('<dialog class="files-dialog" id="presentation-files-dialog" aria-labelledby="presentation-files-title">'
              '<div class="files-heading"><div><p class="files-kicker">TWB AI Hackathon 2026 · Google Drive</p>'
              '<h2 id="presentation-files-title">Demo, deck and scripts</h2></div>'
              '<button class="files-close" type="button" aria-label="Close presentation files" autofocus>×</button></div>'
              '<div class="files-list">' + ''.join(rows) + '</div>'
              f'<div class="files-footer"><a href="{e(folder)}" target="_blank" rel="noopener">Open the Drive folder</a></div></dialog>')
    return tray, dialog


def build(content, downloads=None):
    links = drive_links(content)
    page = content.PAGE
    scripts = {}
    for key in content.PRESENTERS:
        variant = timed_slides(content, key)
        scripts[key] = {'slides': variant, 'words': sum(s['words'] for s in variant)}
    presenter = content.DEFAULT_PRESENTER
    slides = scripts[presenter]['slides']
    words = scripts[presenter]['words']
    elapsed = slides[-1]['end']
    assert abs(elapsed - content.ALLOWANCE_SECONDS) < 0.5, elapsed
    demo = next(s for s in slides if s.get('is_demo'))
    demo_url = links.get('Kairos-TWB-Demo.mp4')
    demo_id = content.DRIVE['files'].get('Kairos-TWB-Demo.mp4')
    script_urls = {key: links.get(f'Kairos-TWB-Pitch-Script-{p["name"]}.md') for key, p in content.PRESENTERS.items()}

    script_blocks, images, jump = [], [], []
    for s in slides:
        hidden = '' if s['n'] == 1 else ' hidden'
        next_name = slides[s['n']]['title'] if s['n'] < len(slides) else 'Pause, then take questions.'
        transcript = ''
        if s.get('recorded_transcript'):
            transcript = ('<section class="recorded-transcript" aria-label="Recorded demo transcription">'
                          '<h3>Recorded demo transcription</h3><div class="say">'
                          + ''.join(f'<p class="transcript-pause">{e(t)}</p>' if kind == 'pause' else f'<p>{e(t)}</p>'
                                    for kind, t in transcript_items(s)) + '</div></section>')
        demo_link = (f'<p class="demo-drive-link"><a class="button" href="{e(demo_url)}" target="_blank" rel="noopener">'
                     f'Open the demo on Google Drive · {mmss(demo["video_seconds"])}</a></p>' if s.get('is_demo') and demo_url else '')
        script_blocks.append(
            f'<article class="scriptblock" data-slide="{s["n"]}"{hidden}>'
            f'<div class="scripthead"><span class="slideindex">{s["n"]:02} / {len(slides):02}</span>'
            f'<span class="subtle">{mmss(s["start"])} to {mmss(s["end"])}</span>'
            f'<span class="speaker">{e(s["speaker"])}</span></div>'
            f'<div class="scriptbody"><h2>{e(s["title"])}</h2><div class="say">'
            + ''.join(f'<p>{e(p)}</p>' for p in s['paragraphs'])
            + f'</div>{transcript}{demo_link}<div class="cue"><strong>DELIVERY NOTE</strong><span class="delivery-note">{e(s["cue"])}</span></div></div>'
            + f'<div class="scriptfoot"><span class="spoken-words">{s["words"]} spoken words</span>'
            + f'<span><strong>{"Next: " if s["n"] < len(slides) else ""}</strong>{e(next_name)}</span></div></article>')
        if s.get('is_demo'):
            if demo_id:
                images.append(f'<div class="slidemedia demo-slide" data-slide="{s["n"]}"{hidden}>'
                              f'<iframe class="slideimage demo-frame" src="https://drive.google.com/file/d/{e(demo_id)}/preview" '
                              'allow="autoplay; fullscreen" allowfullscreen loading="lazy" title="Kairos demo recording"></iframe></div>')
            else:
                images.append(f'<div class="slideimage slidemedia demo-placeholder demo-slide" data-slide="{s["n"]}"{hidden}>'
                              f'<div><h2>Demo</h2><p>The {mmss(demo["video_seconds"])} recording plays here once it is on Drive.</p></div></div>')
        elif s.get('local_only'):
            # The QR slide (demo logins) stays in the decks only; it is not published on the website.
            images.append(f'<div class="slideimage slidemedia demo-placeholder" data-slide="{s["n"]}"{hidden}>'
                          f'<div><h2>QR code</h2><p>Slide {s["n"]}: the QR code and the demo logins. '
                          'It is in the PowerPoint and the PDF, not on this page.</p></div></div>')
        else:
            data = base64.b64encode((HERE / 'slides' / f'slide{s["n"]:02}.jpg').read_bytes()).decode()
            images.append(f'<img class="slideimage slidemedia" data-slide="{s["n"]}" width="1440" height="810" '
                          f'src="data:image/jpeg;base64,{data}" alt="Slide {s["n"]}: {e(s["title"])}"{hidden}>')
        jump.append(f'<button type="button" aria-current="{str(s["n"] == 1).lower()}" '
                    f'aria-label="Go to slide {s["n"]}: {e(s["title"])}"><span>{s["n"]:02} · {mmss(s["start"])}</span>{e(s["title"])}</button>')

    question_cards = []
    for q in content.QUESTIONS:
        priority = '<span class="prioritylabel">Rehearse first</span>' if q['priority'] else ''
        refs = ' · '.join(f'<a href="{e(u)}" target="_blank" rel="noopener">{e(t)}</a>' for t, u in q.get('sources', []))
        refs = f'<p class="qanswer subtle">Sources: {refs}</p>' if refs else ''
        question_cards.append(
            f'<article class="qcard" data-id="{q["id"]}"><details><summary>'
            f'<span class="qheading">{e(q["question"])}<span class="qmeta">{priority}{q["display_number"]} · {e(q["category"])}</span></span></summary>'
            f'<p class="qanswer">{e(q["answer"])}</p>{refs}</details>'
            f'<button type="button" class="star" aria-pressed="false" aria-label="Star: {e(q["question"])}">☆</button></article>')
    options = ''.join(f'<option value="{e(name)}">{e(name)} · {len(rows)}</option>' for name, rows in content.GROUPS)
    question_count = len(content.QUESTIONS)
    priority_count = sum(q['priority'] for q in content.QUESTIONS)
    check_html = ''.join(f'<label><input type="checkbox" data-check="c{i}"><span>{e(t)}</span></label>'
                         for i, t in enumerate(page['checklist'], 1))
    criteria = ''.join(f'<div class="criterion"><strong>{e(a)}</strong><span>{e(b)}</span></div>' for a, b in page['criteria'])
    ev = content.EVENT
    event_card = (f'<section class="prepbox"><p class="kicker">{e(ev["focus"])}</p><h2>{e(ev["name"])}</h2><ul>'
                  + ''.join(f'<li>{e(x)}</li>' for x in ev['schedule']) + f'</ul><p>{e(ev["assess"])}</p>'
                  f'<p class="say">{e(ev["spoken"])}</p><p>{e(ev["follow_up"])}</p></section>')

    page_data = {'meta': content.META, 'slides': slides, 'scripts': scripts, 'presenters': content.PRESENTERS,
                 'defaultPresenter': presenter, 'questions': content.QUESTIONS, 'deckBase': '',
                 'demoSlide': demo['n'], 'demoVideoSeconds': demo['video_seconds'], 'demoUrl': demo_url or '',
                 'storagePrefix': 'kairos-twb-room-v2', 'canonicalPath': '/pitch.html', 'scriptUrls': script_urls}
    if not demo_id:
        page_data['demoPlaceholder'] = True
    data = json.dumps(page_data, ensure_ascii=False).replace('<', '\\u003c')
    presenter_options = ''.join(f'<option value="{k}"{" selected" if k == presenter else ""}>{e(p["name"])}</option>'
                                for k, p in content.PRESENTERS.items())
    css = (HERE / 'pitch.css').read_text() + '''
.recorded-transcript{margin-top:28px;padding-top:20px;border-top:1px solid #bcc7b9}.recorded-transcript h3{font-size:1rem;color:#205635;margin:0 0 16px}.recorded-transcript .say p:last-child{margin-bottom:0}
.recorded-transcript .say .transcript-pause{font-family:inherit;font-size:1rem;line-height:1.6;padding:14px 16px;background:#edf3e8;border-left:3px solid #205635;border-radius:4px;color:#205635}
.demo-placeholder{aspect-ratio:16/9;display:grid;place-items:center;background:#f3f1e5;text-align:center;color:#205635}.demo-placeholder h2{font-size:clamp(36px,6vw,88px);margin:0}.demo-placeholder p{font-size:clamp(14px,2vw,22px);margin:18px 24px 0}
.demo-frame{display:block;width:100%;aspect-ratio:16/9;border:0;background:#000}
.presentation-file[hidden],.presenter-script[hidden]{display:none!important}
'''
    js = (HERE / 'pitch.js').read_text()
    tray, dialog = files_dialog(content, links, presenter)
    folder = content.DRIVE['folder']
    downloads_bar = f'<a href="{e(folder)}" target="_blank" rel="noopener">Drive folder ↗</a>'
    if links.get('Kairos-TWB-Deck.pdf'):
        downloads_bar = f'<a href="{e(links["Kairos-TWB-Deck.pdf"])}" target="_blank" rel="noopener">Deck PDF ↗</a> ' + downloads_bar
    if links.get('Kairos-TWB-Deck-with-Demo.pptx'):
        downloads_bar = f'<a class="pptx-link" href="{e(links["Kairos-TWB-Deck-with-Demo.pptx"])}" target="_blank" rel="noopener">PowerPoint ↗</a> ' + downloads_bar
    demo_files = ' '.join(f'<a class="button" href="{e(links[n])}" target="_blank" rel="noopener">{label}</a>'
                          for n, label in [('Kairos-TWB-Demo-transcript.txt', 'Transcript ↗'),
                                           ('Kairos-TWB-Demo.en.srt', 'Subtitles SRT ↗'), ('Kairos-TWB-Demo.en.vtt', 'Subtitles VTT ↗')]
                          if links.get(n))
    demo_panel = ('<div class="intro"><div><p class="kicker">Slide 5 · play at normal speed</p><h1>Watch the payment become a receipt.</h1>'
                  f'<p>The {mmss(demo["video_seconds"])} recording: the APWEN finale demo with the anonymous donation, four 3-second section cards.</p></div></div>'
                  + (f'<p><a class="button primary" href="{e(demo_url)}" target="_blank" rel="noopener">Open on Google Drive</a> {demo_files}</p>' if demo_url
                     else f'<p><a class="button" href="{e(folder)}" target="_blank" rel="noopener">Open the Drive folder</a></p>')
                  + '<div class="demo-tab-stage" id="demo-tab-stage"></div>')
    qa_download = (f'<a class="button" href="{e(links["Kairos-TWB-QA.md"])}" target="_blank" rel="noopener">Q&A on Drive ↗</a>'
                   if links.get('Kairos-TWB-QA.md') else '')
    script_link = (f'<a class="presenter-script" href="{e(script_urls[presenter])}" target="_blank" rel="noopener">'
                   f'Download {e(content.PRESENTERS[presenter]["name"])}’s script ↓</a> · ' if script_urls.get(presenter) else '')
    short = ''.join(f'<p>{e(p)}</p>' for p in content.SHORT_PITCH)
    names = ' or '.join(p['name'] for p in content.PRESENTERS.values())
    header = '<br>'.join(e(line) for line in page['header'].split('\n'))

    document = f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(content.META["title"])}</title><meta name="description" content="{e(page["description"])}"><link rel="canonical" href="/pitch.html">
<meta name="robots" content="noindex"><meta name="color-scheme" content="light"><meta name="kairos-pitch-version" content="{e(content.META["version"])}">
<style>{css}</style></head><body><a class="skip" href="#main">Skip to presentation</a>
<header class="top"><div class="shell"><div class="brandrow"><a href="#main" class="brand">KAIROS</a>
<div class="event">{header}</div><div class="people">{e(content.TEAM)}</div></div>
<div class="navrow"><nav class="tabs" role="tablist" aria-label="Presenter tools">
<button type="button" class="tab" role="tab" id="tab-pitch" aria-controls="panel-pitch" aria-selected="true">Pitch & script</button>
<button type="button" class="tab" role="tab" id="tab-demo" aria-controls="panel-demo" aria-selected="false" tabindex="-1">Demo</button>
<button type="button" class="tab" role="tab" id="tab-questions" aria-controls="panel-questions" aria-selected="false" tabindex="-1">Q&A <span class="counter">{question_count}</span></button>
<button type="button" class="tab" role="tab" id="tab-prep" aria-controls="panel-prep" aria-selected="false" tabindex="-1">Prep</button></nav>
<div class="downloads">{downloads_bar}</div></div>{tray}</div></header>
<main class="shell" id="main">
<section class="panel" id="panel-pitch" role="tabpanel" aria-labelledby="tab-pitch">
<div class="intro"><div><p class="kicker">{e(page["hero_kicker"])}</p><h1>{e(page["hero_title"])}</h1>
<p>{len(slides)} slides · <span id="spoken-total">{words}</span> presenter words · six minutes with the {mmss(demo["video_seconds"])} demo · <span id="presenter-summary">{e(content.PRESENTERS[presenter]["name"])} presenting</span></p></div><span class="statusbadge">{e(page["hero_status"])}</span></div>
<div class="presenterbar"><div class="presenterfield"><label for="presenter">Lead presenter</label><select id="presenter" aria-describedby="presenter-help">{presenter_options}</select></div>
<p id="presenter-help">Either person can present the whole deck. Your choice is saved in this browser.</p></div>
<div class="stage"><div class="scriptpaper" id="script-paper">{''.join(script_blocks)}</div>
<aside class="deck" id="deck-view" aria-label="Deck and rehearsal controls"><div class="shotwrap">{''.join(images)}</div>
<div class="decktools"><span class="subtle" id="current-label" aria-live="polite">Slide 1 of {len(slides)}</span><div>
<button class="button" type="button" id="deck-mode" aria-pressed="false">Deck only</button>
<button class="button" type="button" id="fullscreen">Fullscreen</button></div></div>
<div class="clockbox"><div class="clockrow"><div><div class="clock" id="clock" role="timer" aria-label="Elapsed presentation time">0:00</div><div class="clocklabel">planning time {mmss(elapsed)}</div></div>
<div class="controls"><button class="button arrow" id="prev" type="button" aria-label="Previous slide">←</button>
<button class="button arrow" id="next" type="button" aria-label="Next slide">→</button><button class="button primary" id="clock-toggle" type="button">Start</button>
<button class="button" id="clock-reset" type="button">Reset</button></div></div><div class="progress"><i id="meterfill"></i></div>
<div class="clockstatus" id="clock-status" role="status">Ready. Start the clock when you begin speaking.</div></div>
<div class="jump">{''.join(jump)}</div><div class="modes"><button type="button" class="button on" id="one-slide" aria-pressed="true">One slide</button>
<button type="button" class="button" id="read-through" aria-pressed="false">Read through</button><span class="subtle" style="margin:auto 0 auto auto">← → slides · / search</span></div>
<p class="timingnote">{e(page["timing_note"])}</p>
</aside></div><nav class="mobile-pager" aria-label="Slide navigation">
<button class="button arrow" id="mobile-prev" type="button" aria-label="Previous slide">←</button>
<div><span id="mobile-position" role="status" aria-live="polite" aria-atomic="true">Slide 1 of {len(slides)}</span><span class="swipe-hint">Swipe left or right</span></div>
<button class="button arrow" id="mobile-next" type="button" aria-label="Next slide">→</button>
</nav><details class="shortpitch"><summary>Short on time? The short explanation.</summary>{short}</details>
<p class="sourceline">{script_link}<a href="{e(folder)}" target="_blank" rel="noopener">All files on Google Drive ↗</a></p></section>
<section class="panel" id="panel-demo" role="tabpanel" aria-labelledby="tab-demo" hidden>{demo_panel}</section>
<section class="panel" id="panel-questions" role="tabpanel" aria-labelledby="tab-questions" hidden><div class="intro"><div><p class="kicker">Direct answers. Then the supporting detail.</p>
<h1>Ready for the follow-up.</h1><p>{e(page["qa_page_intro"])}</p></div>{qa_download}</div>
<div class="questiontools"><label for="search" class="searchlabel">Search questions and answers</label><div class="searchrow"><div class="searchwrap"><input id="search" type="search" placeholder="Try: AI, escrow, dignity, simulated…" autocomplete="off"><button type="button" id="clear-search" class="clearsearch" aria-label="Clear search" hidden>×</button></div><button class="button" type="button" id="expand-answers">Expand answers</button></div>
<div class="filterrow"><select id="category" aria-label="Question topic"><option value="">All topics</option>{options}</select>
<button type="button" class="chip" id="priority-filter" aria-pressed="false">Rehearse first · {priority_count}</button><button type="button" class="chip" id="star-filter" aria-pressed="false">My stars · <span id="star-count">0</span></button>
<button type="button" class="chip" id="clear-filters">Clear filters</button><span class="qcount" id="question-count" role="status">{question_count} of {question_count} questions</span></div></div>
<div class="questionlist">{''.join(question_cards)}</div><p class="empty" id="empty" hidden>No questions match. Try fewer words or clear the filters.</p>
<p class="sourceline">Stars stay in this browser. Answers keep working code apart from launch plans; they do not claim signed partners or live donations.</p></section>
<section class="panel" id="panel-prep" role="tabpanel" aria-labelledby="tab-prep" hidden><div class="intro"><div><p class="kicker">{e(page["prep_kicker"])}</p><h1>{e(page["prep_title"])}</h1><p>{e(page["prep_intro"])}</p></div><button type="button" class="button" id="print">Print preparation pack</button></div>
<div class="prepgrid">{event_card}<section class="prepbox"><h2>Before going on stage</h2><div class="checklist">{check_html}</div></section></div>
<div class="prepgrid"><section class="prepbox"><h2>Where the pitch meets the judging</h2>{criteria}
<div class="notice">The plan fits six minutes: the {mmss(demo["video_seconds"])} demo plays in full and the {words} live words share the remaining {mmss(elapsed - demo["video_seconds"])}, about {content.WORDS_PER_MINUTE:.0f} words a minute.</div><button type="button" class="button primary" data-priority-link>Practise the priority questions</button></section>
<section class="prepbox"><h2>Keep these distinctions clear</h2><ul><li><strong>Working:</strong> the AI interview, budgets, escrow accounting, donor shares, notifications, receipts and the public ledger.</li><li><strong>Simulated:</strong> bank transfer, Remita settlement and NIN lookup.</li><li><strong>Not built:</strong> CAC verification, and the private-request, matching and welfare-approval layer from Challenge 08.</li><li><strong>Not signed:</strong> a licensed custody and payments partner.</li><li><strong>{e(page["focus_label"])}</strong> {e(page["focus_note"])}</li></ul></section>
<section class="prepbox"><h2>Delivery</h2><ul><li>Tell the school-fees story plainly. Let the doubt land before the 63%.</li><li>Explain the budget, the provider payment and the receipt before any integration.</li><li>During the demo, stay quiet: the recording speaks.</li><li>Choose {e(names)} as lead. The opening and team line follow that choice.</li><li>Answer the question first. Add one piece of evidence, then stop.</li></ul></section></div>
<p class="sourceline">{e(page["source_note"])}</p></section>
</main>{dialog}<footer class="footer"><div class="shell"><span>KAIROS · TRANSPARENT GIVING FOR NIGERIA</span><span>{e(page["footer"])}</span></div></footer>
<script type="application/json" id="pitch-data">{data}</script><script>{js}</script></body></html>'''
    OUTPUT.write_text(document)
    if downloads:
        downloads.mkdir(parents=True, exist_ok=True)
        for key, script in scripts.items():
            name = content.PRESENTERS[key]['name']
            (downloads / f'Kairos-TWB-Pitch-Script-{name}.md').write_text(script_markdown(content, script['slides'], key))
        (downloads / 'Kairos-TWB-QA.md').write_text(qa_markdown(content))
    missing = [n for n, fid in content.DRIVE['files'].items() if not fid]
    print(f'Built {OUTPUT.relative_to(ROOT)}: {len(slides)} slides, {words} live words, {mmss(elapsed)} plan '
          f'({content.WORDS_PER_MINUTE:.0f} wpm live), {question_count} questions ({priority_count} priority), '
          f'{len(OUTPUT.read_bytes()) // 1024} KB. Drive links missing: {len(missing)}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--downloads', type=Path, help='also write the script and Q&A Markdown files here (for Drive)')
    args = parser.parse_args()
    build(load_content(), args.downloads)
